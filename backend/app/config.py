"""실행 환경마다 달라지는 값. 서비스의 규칙 값은 `rules.py`에 있다."""

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[1]
REPO_DIR = BACKEND_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", extra="ignore")

    database_path: Path = BACKEND_DIR / "var" / "golmok.db"
    games_path: Path = REPO_DIR / "data" / "games.json"
    frontend_dist: Path = REPO_DIR / "frontend" / "dist"
    cookie_secure: bool = False


settings = Settings()
