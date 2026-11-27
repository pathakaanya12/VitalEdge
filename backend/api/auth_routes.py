"""
Aegis AI — Auth endpoints: login / register / me
"""
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from backend.api.auth import (
    create_access_token,
    decode_token,
    get_current_user,
    hash_password,
    verify_password,
)
from backend.api.schemas import (
    LoginRequest,
    RegisterRequest,
    TokenResponse,
    UserPublic,
)
from backend.database.db import get_db
from backend.database.models import User

router = APIRouter(prefix="/auth", tags=["Auth"])
optional_bearer = HTTPBearer(auto_error=False)


@router.post("/login", response_model=TokenResponse)
def login(body: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == body.username.strip()).first()
    if user is None or not user.is_active or not verify_password(body.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
        )
    token = create_access_token(user_id=user.id, username=user.username, role=user.role)
    return TokenResponse(
        access_token=token,
        user=UserPublic(id=user.id, username=user.username, role=user.role),
    )


@router.post("/register", response_model=TokenResponse)
def register_user(
    body: RegisterRequest,
    db: Session = Depends(get_db),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(optional_bearer),
):
    """
    Bootstrap: open when zero users exist (first account becomes admin).
    Otherwise requires an admin Bearer token.
    """
    username = body.username.strip()
    if len(username) < 3:
        raise HTTPException(status_code=400, detail="Username must be at least 3 characters.")
    if body.role not in ("admin", "operator"):
        raise HTTPException(status_code=400, detail="Role must be admin or operator.")

    existing_count = db.query(User).count()
    if existing_count > 0:
        if credentials is None or not credentials.credentials:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Admin authentication required to create accounts.",
            )
        payload = decode_token(credentials.credentials)
        actor = db.query(User).filter(User.id == int(payload.get("sub", 0))).first()
        if actor is None or actor.role != "admin" or not actor.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Admin role required to create accounts.",
            )
        role = body.role
    else:
        role = "admin"

    if db.query(User).filter(User.username == username).first():
        raise HTTPException(status_code=400, detail="Username already taken.")

    user = User(
        username=username,
        password_hash=hash_password(body.password),
        role=role,
        is_active=1,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user_id=user.id, username=user.username, role=user.role)
    return TokenResponse(
        access_token=token,
        user=UserPublic(id=user.id, username=user.username, role=user.role),
    )


@router.get("/me", response_model=UserPublic)
def me(user: User = Depends(get_current_user)):
    return UserPublic(id=user.id, username=user.username, role=user.role)
