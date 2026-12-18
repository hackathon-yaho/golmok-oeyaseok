"""실행 환경마다 달라지는 값. 서비스의 규칙 값은 `rules.py`에 있다."""

from pathlib import Path

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[1]
REPO_DIR = BACKEND_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", extra="ignore")

    database_path: Path = BACKEND_DIR / "var" / "demos.db"
    data_dir: Path = REPO_DIR / "data"
    frontend_dist: Path = REPO_DIR / "frontend" / "dist"
    cookie_secure: bool = False
    seoul_api_key: SecretStr = SecretStr("")
    # 메일. 하나라도 비어 있으면 메일을 보내지 않는다.
    gmail_client_id: str = ""
    gmail_client_secret: SecretStr = SecretStr("")
    gmail_refresh_token: SecretStr = SecretStr("")
    mail_from: str = ""


settings = Settings()
