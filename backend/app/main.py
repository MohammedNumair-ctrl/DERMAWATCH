from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.core.database import Base, SessionLocal, engine
from app.routers import (
    ai_review,
    audit,
    auth,
    dashboard,
    followups,
    grafts,
    images,
    notifications,
    observations,
    patients,
    reports,
    users,
)
from app.services.seed import seed_demo_data


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_demo_data(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="DERMAWATCH — Smart Skin Graft Monitoring Platform",
    description=(
        "Clinical monitoring and decision-support API for post-operative skin graft recovery. "
        "Not an autonomous diagnostic system."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.exception_handler(Exception)
async def safe_internal_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected server error occurred. Please try again or contact support."},
    )


@app.get("/api/health", tags=["System"])
def health_check():
    return {
        "status": "ok",
        "service": "dermawatch-api",
        "ai_mode": "external_model" if settings.AI_MODEL_ENDPOINT.strip() else "demo_simulation",
    }


app.include_router(auth.router)
app.include_router(users.router)
app.include_router(patients.router)
app.include_router(grafts.router)
app.include_router(images.router)
app.include_router(observations.router)
app.include_router(ai_review.router)
app.include_router(followups.router)
app.include_router(notifications.router)
app.include_router(reports.router)
app.include_router(dashboard.router)
app.include_router(audit.router)
