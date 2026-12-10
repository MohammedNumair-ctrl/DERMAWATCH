from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    DERMAWATCH_ENV: str = "development"
    DATABASE_URL: str = f"sqlite:///{BASE_DIR / 'dermawatch.db'}"
    SECRET_KEY: str = "dev-only-change-in-production-dermawatch-secret-key"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480

    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    UPLOAD_DIR: str = str(BASE_DIR / "storage" / "uploads")
    REPORT_DIR: str = str(BASE_DIR / "storage" / "reports")
    MAX_UPLOAD_SIZE_MB: int = 10

    # Optional external AI model endpoint (blank => transparent demo simulation mode)
    AI_MODEL_ENDPOINT: str = ""
    AI_MODEL_NAME: str = ""

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def max_upload_size_bytes(self) -> int:
        return self.MAX_UPLOAD_SIZE_MB * 1024 * 1024


settings = Settings()

# Ensure storage directories exist
Path(settings.UPLOAD_DIR).mkdir(parents=True, exist_ok=True)
Path(settings.REPORT_DIR).mkdir(parents=True, exist_ok=True)
