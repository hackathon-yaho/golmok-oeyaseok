from collections.abc import Callable, Iterator
from datetime import datetime

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from helpers import TEST_DATA_DIR

from app.config import Settings
from app.handoff import load_handoff
from app.main import create_app
from app.models import Scene
from app.services.clock import scene_time


@pytest.fixture
def app(tmp_path) -> FastAPI:
    return create_app(
        # .env를 읽지 않는다. 읽으면 테스트가 진짜 메일을 보내고 바깥 API를 부른다.
        Settings(
            _env_file=None,
            database_path=tmp_path / "test.db",
            data_dir=TEST_DATA_DIR,
            frontend_dist=tmp_path / "no-dist",
        )
    )


@pytest.fixture(scope="session")
def scene_times() -> dict[str, datetime]:
    game = load_handoff(TEST_DATA_DIR).games.replay_game
    return {scene.value: scene_time(scene, game) for scene in Scene}


@pytest.fixture
def new_visitor(app) -> Iterator[Callable[[], TestClient]]:
    """부를 때마다 쿠키를 따로 가진 방문자를 만든다. 서버와 데이터베이스는 함께 쓴다."""
    with TestClient(app):
        yield lambda: TestClient(app)


@pytest.fixture
def client(new_visitor) -> TestClient:
    """시연을 이미 연 방문자."""
    visitor = new_visitor()
    visitor.get("/api/demo")
    return visitor
