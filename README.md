# DERMAWATCH — Smart Skin Graft Monitoring Platform

Clinical monitoring and decision-support platform for post-operative skin graft recovery. Built with React, TypeScript, Tailwind CSS, Recharts, Framer Motion, Python FastAPI, SQLAlchemy, and SQLite (PostgreSQL-ready).

> **Clinical & Regulatory Disclaimer:** DERMAWATCH is a clinical monitoring and decision-support software demonstration using synthetic patient records and clearly labelled schematic imagery. It is **not** an autonomous diagnostic device. Real patient deployment requires clinical validation, institutional security assessment, patient consent workflows, and applicable regulatory review.

## Demo Login Credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| Administrator | `admin@dermawatch.org` | `DermaAdmin!2026` |
| Doctor / Clinician | `dr.patel@dermawatch.org` | `Clinician!2026` |
| Doctor / Clinician | `dr.chen@dermawatch.org` | `Clinician!2026` |
| Monitoring Staff | `nurse.adams@dermawatch.org` | `StaffMonitor!2026` |

## Running Locally

### 1. Backend (FastAPI)

```bash
cd backend
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

### 2. Frontend (React + Vite)

```bash
cd frontend
npm run dev
```

*(If port `8000` is already in use on your machine, start uvicorn on another port such as `8010` and start Vite with `VITE_API_PROXY=http://127.0.0.1:8010 npm run dev`.)*

## Tests & Production Build

```bash
# Backend integration tests
PYTHONPATH=backend backend/.venv/bin/pytest -v backend/tests/test_api.py

# Frontend TypeScript check & production build
npm --prefix frontend run build
```
