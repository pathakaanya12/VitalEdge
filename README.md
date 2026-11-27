<h1 align="center">VitalEdge</h1>

<p align="center">
  <strong>Local face analytics &amp; age-invariant identity verification</strong><br />
  Biological age · dermal biomarkers · ArcFace matching · private FastAPI stack
</p>

<p align="center">
  <a href="https://github.com/pathakaanya12/VitalEdge"><img src="https://img.shields.io/badge/repo-VitalEdge-111111?style=flat-square" alt="Repo" /></a>
  <img src="https://img.shields.io/badge/frontend-Vite%20%2B%20React-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Frontend" />
  <img src="https://img.shields.io/badge/backend-FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white" alt="Backend" />
  <img src="https://img.shields.io/badge/ML-InsightFace%20·%20MediaPipe%20·%20OpenCV-E65100?style=flat-square" alt="ML" />
  <img src="https://img.shields.io/badge/runtime-ONNX%20%2B%20SQLite-455A64?style=flat-square" alt="Runtime" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2ea44f?style=flat-square" alt="MIT License" /></a>
</p>

---

## Overview

VitalEdge is a **local-first** clinical face studio. Upload a frontal portrait, get calibrated biological age and biomarker scores, then enroll and verify the same person across age gaps — without sending faces to a cloud SaaS.

| Capability | What you get |
|---|---|
| **Bio-age diagnostic** | InsightFace age + Age Acceleration Score vs chronological age |
| **Facial biomarkers** | Wrinkles, texture, symmetry, proportions via MediaPipe + OpenCV |
| **Age-invariant recognition** | ArcFace 512D embeddings with cosine match |
| **Session archive** | SQLite history of analyses and enrollments |
| **Optional progression** | Offline OpenCV morph (+ optional local SD / OpenVINO) |
| **Auth** | Local JWT gate for studio tools |

---

## Screenshots

![VitalEdge landing](docs/screenshots/landing.jpg)

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/studio-diagnostic.jpg" alt="Bio-age diagnostic" />
      <p align="center"><sub>Bio-age diagnostic</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/studio-recognition.png" alt="ArcFace verify" />
      <p align="center"><sub>ArcFace verify</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/studio-enroll.png" alt="Enroll profile" />
      <p align="center"><sub>Enroll profile</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/studio-directory.png" alt="Enrolled directory" />
      <p align="center"><sub>Enrolled directory</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/studio-archive.png" alt="Session archive" />
      <p align="center"><sub>Session archive</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/studio-progression.png" alt="Age progression" />
      <p align="center"><sub>Age progression</sub></p>
    </td>
  </tr>
</table>

---

## Quick start

**Requirements:** [Python 3.11](https://www.python.org/downloads/) · [Node.js](https://nodejs.org/) · Windows (batch scripts included)

```bat
:: 1) Python env + deps
setup_cpu.bat

:: 2) Prefetch InsightFace buffalo_l
.venv\Scripts\python download_model.py

:: 3) Frontend deps
cd frontend && npm install && cd ..

:: 4) Optional config
copy .env.example .env

:: 5) Run both services
run_all.bat
```

| Service | URL |
|---|---|
| App | http://localhost:5173 |
| API docs | http://127.0.0.1:8000/docs |

**Default studio login** (seeded on backend start)

```
Username: admin
Password: vitaledge
```

> Prefer two terminals? Start the API with uvicorn and the UI with `npm run dev` — see [Run (manual)](#run-manual).

---

## Architecture

VitalEdge is a **local-first**, two-process stack: a Vite React client talks to a FastAPI service over JWT-protected REST. All inference and storage stay on the host machine — no cloud face APIs required.

### High-level system

```mermaid
flowchart TB
  subgraph Client["Client · localhost:5173"]
    Landing[Landing page<br/>condensation wipe hero]
    Studio[Studio shell<br/>JWT-gated tools]
    Landing -->|Open Studio / login| Studio
  end

  subgraph API["API · localhost:8000"]
    Auth[Auth routes<br/>login / register / me]
    Routes[Protected routes<br/>analyze · history · recognition · progression]
    Auth --> JWT[JWT access token]
    JWT --> Routes
  end

  subgraph Core["ML + data on device"]
    MP[MediaPipe FaceMesh<br/>468 landmarks]
    CV[OpenCV biomarkers<br/>wrinkles · texture · symmetry]
    IF[InsightFace buffalo_l<br/>genderage + ArcFace 512D]
    ONNX[ONNX Runtime]
    DB[(SQLite<br/>users · analyses · enrolled_faces)]
    FS[Local uploads<br/>data/uploads]
  end

  User([User]) --> Landing
  Studio -->|HTTPS-local REST<br/>Authorization Bearer JWT| Auth
  Studio --> Routes
  Routes --> MP
  Routes --> CV
  Routes --> IF
  IF --> ONNX
  Routes --> DB
  Routes --> FS
```

### Layer responsibilities

| Layer | Role |
|---|---|
| **Frontend (`frontend/`)** | Marketing landing + studio UI (bio-age diagnostic, ArcFace enroll/verify, session archive, optional progression). Stores JWT in the browser and calls `/api/*`. |
| **API (`backend/main.py`)** | FastAPI app: CORS for Vite, auth dependency on sensitive routes, multipart image upload handling. |
| **Auth** | Local users in SQLite; password hashing; JWT issued on login. Seeded default: `admin` / `vitaledge`. |
| **ML core (`backend/core/`)** | Face detect → landmarks → biomarkers → bio-age → acceleration; ArcFace enroll/verify; optional OpenCV (or local SD / OpenVINO) progression. |
| **Persistence** | SQLite for users, analysis sessions, enrolled embeddings; portrait bytes / progression frames under `data/uploads/`. |

### Request path (studio)

```mermaid
sequenceDiagram
  actor U as User
  participant FE as Vite React
  participant API as FastAPI
  participant ML as ML core
  participant DB as SQLite

  U->>FE: Open Studio
  FE->>API: POST /api/auth/login
  API->>DB: verify user
  API-->>FE: JWT
  U->>FE: upload portrait + chrono age
  FE->>API: POST /api/analyze (Bearer JWT)
  API->>ML: detect → landmarks → biomarkers → bio-age
  ML-->>API: report + acceleration
  API->>DB: store analysis session
  API->>API: write upload files
  API-->>FE: JSON report
  FE-->>U: diagnostic UI
```

### Biological age pipeline

```mermaid
flowchart TD
  A[Portrait + chronological age] --> B[MediaPipe FaceMesh · 468]
  B --> C[OpenCV biomarkers<br/>wrinkles · texture · symmetry · proportions]
  C --> D[InsightFace buffalo_l genderage]
  D --> E[Acceleration = bio age − chrono age]
  E --> F{Status thresholds}
  F -->|greater than +5 yrs| G[Accelerated]
  F -->|−5 … +5 yrs| H[Normal]
  F -->|less than −5 yrs| I[Decelerated]
  G --> J[Studio report + tips]
  H --> J
  I --> J
  J --> K[(SQLite analyses + uploads)]
```

### Age-invariant recognition

```mermaid
flowchart TD
  subgraph Enroll["Enroll profile"]
    E1[Portrait + name + age] --> E2[Face detect]
    E2 --> E3[ArcFace 512D embedding]
    E3 --> E4[(SQLite enrolled_faces)]
  end

  subgraph Verify["Verify identity"]
    V1[Query portrait] --> V2[Face detect]
    V2 --> V3[ArcFace 512D embedding]
    V3 --> V4[Cosine similarity vs directory]
    V4 --> V5{Above threshold?<br/>default 0.50}
    V5 -->|Yes| V6[Match + confidence + identity card]
    V5 -->|No| V7[No match]
  end

  E4 -.-> V4
```

### Optional age progression

```mermaid
flowchart LR
  S[Calibrated bio-age session] --> P[Progression engine]
  P --> OCV[Default: OpenCV morph<br/>+5 / +10 / +20 / +30]
  P --> OPT[Optional: local SD / OpenVINO]
  OCV --> OUT[Preview frames in studio]
  OPT --> OUT
```

### Trust boundary

- Portraits, embeddings, and SQLite stay on the machine that runs the backend.
- Studio tools require a valid JWT; public landing does not call protected ML routes.
- `.env`, `.venv/`, `models/`, `data/`, and `node_modules/` are gitignored and never required in the remote repo.

---

## Project layout

```
VitalEdge/
├── backend/              # FastAPI · ML core · JWT · SQLite
├── frontend/             # Vite React landing + studio
├── docs/screenshots/     # README screenshots
├── models/               # Optional weights (gitignored)
├── data/                 # DB + uploads (gitignored)
├── .env.example
├── requirements-cpu.txt
├── requirements-dev.txt
├── download_model.py
├── setup_cpu.bat         # Recommended CPU setup
├── setup_dev.bat         # Heavier GPU / dev stack
├── run_backend.bat
├── run_frontend.bat
└── run_all.bat
```

---

## Run (manual)

**Backend**

```bat
.venv\Scripts\python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

**Frontend**

```bat
cd frontend
npm run dev
```

Use `setup_dev.bat` instead of `setup_cpu.bat` if you want the GPU/dev Python stack.

---

## Stack

| Layer | Tech |
|---|---|
| Face detection | MediaPipe FaceMesh (468 landmarks) |
| Biomarkers | OpenCV (wrinkles, texture, symmetry, proportions) |
| Biological age | InsightFace `buffalo_l` genderage |
| Recognition | ArcFace 512D + cosine similarity |
| Progression | OpenCV morph (+ optional local SD / OpenVINO) |
| API | FastAPI + ONNX Runtime |
| UI | Vite + React |
| Data | SQLite (SQLAlchemy) |
| Auth | Local JWT |

### Age acceleration thresholds

| Score | Status |
|---|---|
| `> +5` years | Accelerated |
| `−5` … `+5` | Normal |
| `< −5` years | Decelerated |

---

## API

Base path: `/api`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | — | Health + model status |
| `POST` | `/auth/login` | — | JWT login |
| `POST` | `/auth/register` | — | Create user (first → admin) |
| `GET` | `/auth/me` | ✓ | Current user |
| `POST` | `/analyze` | ✓ | Bio-age analysis |
| `GET` | `/history` | ✓ | Past analyses |
| `GET` | `/progression/{session_id}` | ✓ | Progression images |
| `POST` | `/recognition/enroll` | ✓ | Enroll identity |
| `POST` | `/recognition/verify` | ✓ | Verify identity |
| `GET` | `/recognition/enrolled` | ✓ | List enrolled faces |

Interactive docs: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)

---

## License

[MIT](LICENSE) © 2026 Aanya Pathak
