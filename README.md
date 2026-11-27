<h1 align="center">VitalEdge</h1>

<p align="center">
  <strong>Local face analytics &amp; age-invariant identity verification</strong><br />
  Biological age, dermal biomarkers, ArcFace matching, private FastAPI stack
</p>

<p align="center">
  <a href="https://github.com/pathakaanya12/VitalEdge"><img src="https://img.shields.io/badge/repo-VitalEdge-111111?style=flat-square" alt="Repo" /></a>
  <a href="https://vitejs.dev/"><img src="https://img.shields.io/badge/frontend-Vite%20%2B%20React-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Frontend" /></a>
  <a href="https://fastapi.tiangolo.com/"><img src="https://img.shields.io/badge/backend-FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white" alt="Backend" /></a>
  <a href="https://insightface.ai/"><img src="https://img.shields.io/badge/ML-InsightFace%20%2B%20MediaPipe%20%2B%20OpenCV-E65100?style=flat-square" alt="ML" /></a>
  <a href="https://onnxruntime.ai/"><img src="https://img.shields.io/badge/runtime-ONNX%20%2B%20SQLite-455A64?style=flat-square" alt="Runtime" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2ea44f?style=flat-square" alt="MIT License" /></a>
</p>

<p align="center">
  <a href="#overview"><img src="https://img.shields.io/badge/Overview-111111?style=for-the-badge" alt="Overview" /></a>
  <a href="#screenshots"><img src="https://img.shields.io/badge/Screenshots-212121?style=for-the-badge" alt="Screenshots" /></a>
  <a href="#quick-start"><img src="https://img.shields.io/badge/Quick%20start-111111?style=for-the-badge" alt="Quick start" /></a>
  <a href="#studio-modules"><img src="https://img.shields.io/badge/Studio-212121?style=for-the-badge" alt="Studio" /></a>
  <a href="#architecture"><img src="https://img.shields.io/badge/Architecture-111111?style=for-the-badge" alt="Architecture" /></a>
  <a href="#nvidia-gpu--stable-diffusion"><img src="https://img.shields.io/badge/GPU%20%2F%20SD-212121?style=for-the-badge" alt="GPU / SD" /></a>
  <a href="#api"><img src="https://img.shields.io/badge/API-111111?style=for-the-badge" alt="API" /></a>
  <a href="#configuration"><img src="https://img.shields.io/badge/Config-212121?style=for-the-badge" alt="Config" /></a>
  <a href="#license"><img src="https://img.shields.io/badge/License-2ea44f?style=for-the-badge" alt="License" /></a>
</p>


## Overview

VitalEdge is a **local-first** clinical face studio. Upload a frontal portrait, get calibrated biological age and biomarker scores, then enroll and verify the same person across age gaps, without sending faces to a cloud SaaS.

It is designed for demos, research prototypes, and on-device experimentation: Vite React UI + FastAPI + ONNX Runtime + SQLite, all running on `localhost`.

| Capability | What you get |
|---|---|
| **Bio-age diagnostic** | InsightFace age + Age Acceleration Score vs chronological age |
| **Facial biomarkers** | Wrinkles, texture, symmetry, proportions via MediaPipe + OpenCV |
| **Age-invariant recognition** | ArcFace 512D embeddings with cosine match |
| **Session archive** | SQLite history of analyses and enrollments |
| **Optional progression** | OpenCV morph by default; optional **local Stable Diffusion** (best on NVIDIA CUDA GPU) or OpenVINO CPU SD |
| **Auth** | Local JWT gate for studio tools |

### Why local-first

- Portraits and embeddings never leave your machine by default.
- No third-party face SaaS account required for the core pipeline.
- Works offline after models are downloaded once (`download_model.py`).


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


## Quick start

**Requirements**

| Tool | Notes |
|---|---|
| [Python 3.11](https://www.python.org/downloads/) | Backend + ML |
| [Node.js](https://nodejs.org/) (LTS) | Frontend Vite app |
| Windows | `*.bat` helpers included (Linux/macOS: same Python/Node commands) |
| Git | To clone the repository |

### Clone

```bash
git clone https://github.com/pathakaanya12/VitalEdge.git
cd VitalEdge
```

### One-shot setup (Windows)

```bat
:: 1) Python env + CPU deps
setup_cpu.bat

:: 2) Prefetch InsightFace buffalo_l (~ into ~/.insightface/models/)
.venv\Scripts\python download_model.py

:: 3) Frontend deps
cd frontend
npm install
cd ..

:: 4) Optional local config
copy .env.example .env

:: 5) Start API + UI
run_all.bat
```

| Service | URL |
|---|---|
| App | http://localhost:5173 |
| Interactive API docs | http://127.0.0.1:8000/docs |
| Health | http://127.0.0.1:8000/api/health |

> Prefer two terminals? See [Run (manual)](#run-manual).

### First studio session

1. Open http://localhost:5173  
2. Click **Open Studio** and sign in with a local account  
3. Run **Bio-Age Diagnostic**, or enroll / verify under **Face Recognition**  
4. Review past runs in **Session Archive**


## Studio modules

| Module | What it does |
|---|---|
| **Bio-Age Diagnostic** | Drop a frontal portrait, set chronological age, run MediaPipe + InsightFace + biomarker matrix. Output: bio age, acceleration status, tips. |
| **ArcFace Verify** | Upload a probe photo and match against the local enrolled directory with a cosine threshold (default `0.50`). |
| **Enroll Profile** | Register name + age + portrait as a permanent 512D embedding in SQLite. |
| **Enrolled Directory** | Browse enrolled identities stored on-device. |
| **Session Archive** | List past bio-age analyses with timestamps and acceleration labels. |
| **Age Progression** | After a calibrated session, preview aging at +5 / +10 / +20 / +30 years. OpenCV is the offline default; pick **Local Stable Diffusion** for photoreal GPU synthesis (~6-12s on NVIDIA RTX). |

Landing also includes an interactive **condensation wipe** hero. Drag to clear fog over the brand visual.


## Architecture

VitalEdge is a **local-first**, two-process stack: a Vite React client talks to a FastAPI service over JWT-protected REST. All inference and storage stay on the host machine. No cloud face APIs are required for the core path.

### High-level system

```mermaid
flowchart TB
  subgraph Client["Client on localhost:5173"]
    Landing[Landing page<br/>condensation wipe hero]
    Studio[Studio shell<br/>JWT-gated tools]
    Landing -->|Open Studio / login| Studio
  end

  subgraph API["API on localhost:8000"]
    Auth[Auth routes<br/>login / register / me]
    Routes[Protected routes<br/>analyze, history, recognition, progression]
    Auth --> JWT[JWT access token]
    JWT --> Routes
  end

  subgraph Core["ML + data on device"]
    MP[MediaPipe FaceMesh<br/>468 landmarks]
    CV[OpenCV biomarkers<br/>wrinkles, texture, symmetry]
    IF[InsightFace buffalo_l<br/>genderage + ArcFace 512D]
    ONNX[ONNX Runtime]
    DB[(SQLite<br/>users, analyses, enrolled_faces)]
    FS[Local uploads<br/>data/uploads]
  end

  User([User]) --> Landing
  Studio -->|REST /api<br/>Authorization Bearer JWT| Auth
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
| **Frontend (`frontend/`)** | Marketing landing + studio UI. Stores JWT in the browser and calls `/api/*`. |
| **API (`backend/main.py`)** | FastAPI: CORS for Vite, auth dependency on sensitive routes, multipart uploads. |
| **Auth** | Local users in SQLite; hashed passwords; JWT on login. |
| **ML core (`backend/core/`)** | Detect → landmarks → biomarkers → bio-age → acceleration; ArcFace enroll/verify; optional progression engines. |
| **Persistence** | SQLite for users, analyses, embeddings; files under `data/uploads/`. |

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
  A[Portrait + chronological age] --> B[MediaPipe FaceMesh 468]
  B --> C[OpenCV biomarkers<br/>wrinkles, texture, symmetry, proportions]
  C --> D[InsightFace buffalo_l genderage]
  D --> E[Acceleration = bio age - chrono age]
  E --> F{Status thresholds}
  F -->|greater than +5 yrs| G[Accelerated]
  F -->|between -5 and +5 yrs| H[Normal]
  F -->|less than -5 yrs| I[Decelerated]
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
  P --> LSD[Local Stable Diffusion<br/>NVIDIA CUDA GPU]
  P --> OV[OpenVINO SD<br/>CPU offline]
  P --> CLOUD[Optional cloud helpers<br/>HF / others]
  OCV --> OUT[Preview frames in studio]
  LSD --> OUT
  OV --> OUT
  CLOUD --> OUT
```

### Trust boundary

- Portraits, embeddings, and SQLite stay on the machine that runs the backend.
- Studio tools require a valid JWT; the public landing does not call protected ML routes.
- `.env`, `.venv/`, `models/`, `data/`, and `node_modules/` are gitignored.


## Project layout

```
VitalEdge/
├── backend/
│   ├── api/                 # FastAPI routes, auth, schemas
│   ├── core/                # Face detect, biomarkers, age, ArcFace, progression
│   ├── database/            # SQLAlchemy models + DB helpers
│   ├── utils/               # Config, image helpers
│   └── main.py              # App entry
├── frontend/
│   ├── src/landing/         # Marketing pages + condensation glass
│   ├── src/components/      # Studio views (analyze, recognition, history, etc.)
│   ├── src/api/             # Auth + REST client
│   └── public/samples/      # Optional demo assets
├── docs/screenshots/        # README gallery
├── models/                  # Optional local weights (gitignored)
├── data/                    # SQLite DB + uploads (gitignored)
├── .env.example
├── requirements-cpu.txt
├── requirements-dev.txt
├── download_model.py
├── setup_cpu.bat            # Recommended CPU setup
├── setup_dev.bat            # Heavier GPU / dev stack
├── run_backend.bat
├── run_frontend.bat
├── run_all.bat
└── LICENSE                  # MIT
```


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


## Stack

| Layer | Tech |
|---|---|
| Face detection | [MediaPipe](https://developers.google.com/mediapipe) FaceMesh (468 landmarks) |
| Biomarkers | [OpenCV](https://opencv.org/) (wrinkles, texture, symmetry, proportions) |
| Biological age | [InsightFace](https://insightface.ai/) `buffalo_l` genderage |
| Recognition | ArcFace 512D + cosine similarity |
| Progression | OpenCV morph, optional local Stable Diffusion, OpenVINO SD |
| API | [FastAPI](https://fastapi.tiangolo.com/) + [ONNX Runtime](https://onnxruntime.ai/) |
| UI | [Vite](https://vitejs.dev/) + React |
| Data | SQLite (SQLAlchemy) |
| Auth | Local JWT |
| GPU (optional) | NVIDIA CUDA + PyTorch for local SD aging |

### NVIDIA GPU & Stable Diffusion

Core bio-age + ArcFace already run well on **CPU via ONNX Runtime**. Age-progression quality jumps when you enable **local Stable Diffusion** on an **NVIDIA CUDA GPU**.

| Engine | Hardware | Notes |
|---|---|---|
| **OpenCV morph** | Any CPU | Always available; fast, offline, landmark-guided. Default. |
| **Local Stable Diffusion** (`local_sd`) | **NVIDIA GPU + CUDA** | Photoreal img2img aging. Needs PyTorch CUDA + `diffusers`. Tuned for cards like **RTX 4060 8GB** and up; expect roughly **6-12 seconds** for a 4-stage (+5/+10/+20/+30) run on RTX. |
| **OpenVINO SD** | CPU | Offline diffusion without a discrete GPU; slower than CUDA SD. |
| **Cloud helpers** | Network | Optional HF / other APIs if keys are set in `.env`. |

**Recommended GPU path**

1. Install drivers + a CUDA-capable [PyTorch](https://pytorch.org/) build (see `setup_dev.bat` / `requirements-dev.txt`).
2. Ensure `torch.cuda.is_available()` is true (backend logs NVIDIA GPU Detected on startup).
3. In Studio → **Age Progression**, choose **Local Stable Diffusion**.
4. If CUDA / SD deps are missing, VitalEdge **falls back to OpenCV** automatically.

> Local SD **requires an NVIDIA GPU**. Without CUDA it will not load and the studio keeps using OpenCV so the rest of the app still works.

### Age acceleration thresholds

| Score | Status |
|---|---|
| `> +5` years | Accelerated |
| `-5` to `+5` | Normal |
| `< -5` years | Decelerated |


## API

Base path: `/api`  
Interactive docs (when backend is running): [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | No | Health + model status |
| `POST` | `/auth/login` | No | JWT login |
| `POST` | `/auth/register` | No | Create user (first user can become admin) |
| `GET` | `/auth/me` | ✓ | Current user |
| `POST` | `/analyze` | ✓ | Bio-age analysis (multipart image + chronological age) |
| `GET` | `/history` | ✓ | Past analyses |
| `GET` | `/image/{session_id}` | ✓ | Stored session image |
| `GET` | `/progression/{session_id}` | ✓ | Progression image metadata |
| `GET` | `/progression/image/{session_id}/{years}` | ✓ | Progression frame |
| `POST` | `/recognition/enroll` | ✓ | Enroll identity |
| `POST` | `/recognition/verify` | ✓ | Verify identity |
| `GET` | `/recognition/enrolled` | ✓ | List enrolled faces |


## Configuration

Copy `.env.example` → `.env` at the repo root.

| Variable | Purpose |
|---|---|
| `BACKEND_URL` | Frontend/API base (default `http://127.0.0.1:8000`) |
| `DATABASE_URL` | SQLite URL (default `sqlite:///./data/aegis.db`) |
| `UPLOAD_DIR` | Portrait / progression storage (default `data/uploads`) |
| `MAX_IMAGE_SIZE_MB` | Upload size cap |
| `AEGIS_JWT_SECRET` | Override JWT signing secret for local auth |
| `HF_API_TOKEN` / `BFL_API_KEY` etc. | Optional cloud helpers for experimental progression paths |

Core bio-age + ArcFace work **without** those optional API keys.


## Troubleshooting

| Symptom | Likely fix |
|---|---|
| `ERR_CONNECTION_REFUSED` on `:5173` or `:8000` | Start services with `run_all.bat` (or both manual commands). |
| Sign-in fails | Confirm backend is up; register/login against local SQLite users. |
| Models missing / InsightFace errors | Run `.venv\Scripts\python download_model.py`. |
| Empty archive / directory | Expected on a fresh DB; run analyze / enroll first. |
| Local SD unavailable / falls back to OpenCV | Need NVIDIA GPU + CUDA PyTorch + `diffusers`; use `setup_dev.bat` / CUDA torch wheel. |
| Frontend deps | `cd frontend && npm install` (or `pnpm` if you use the lockfile workflow). |


## Privacy notes

- Default path keeps faces and embeddings on-device.
- Do not commit `.env`, databases, or upload folders.
- Change JWT secret and local passwords before any shared/networked deployment.


## License

This project is licensed under the [MIT License](LICENSE).

```
MIT License

Copyright (c) 2026 Aanya Pathak

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
