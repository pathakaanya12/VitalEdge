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

```mermaid
flowchart LR
  User([User]) --> FE[Vite React<br/>:5173]
  FE -->|JWT + REST /api| BE[FastAPI<br/>:8000]
  BE --> DB[(SQLite)]
  BE --> ML[InsightFace / MediaPipe / OpenCV<br/>ONNX Runtime]
```

### Biological age pipeline

```mermaid
flowchart TD
  A[Portrait + chronological age] --> B[MediaPipe FaceMesh · 468]
  B --> C[OpenCV biomarkers]
  C --> D[InsightFace buffalo_l]
  D --> E[Acceleration = bio − chrono]
  E --> F{Status}
  F -->|greater than +5| G[Accelerated]
  F -->|−5 … +5| H[Normal]
  F -->|less than −5| I[Decelerated]
  G --> J[Report + tips + history]
  H --> J
  I --> J
```

### Age-invariant recognition

```mermaid
flowchart TD
  subgraph Enroll
    E1[Historical photo + name] --> E2[Detect]
    E2 --> E3[ArcFace 512D]
    E3 --> E4[(SQLite)]
  end
  subgraph Verify
    V1[Probe photo] --> V2[Detect]
    V2 --> V3[ArcFace 512D]
    V3 --> V4[Cosine vs enrolled]
    V4 --> V5{Match?}
    V5 -->|Yes| V6[Identity + confidence]
    V5 -->|No| V7[No match]
  end
  E4 -.-> V4
```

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
