from collections.abc import Callable, Iterator

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


@pytest.fixture
def app(tmp_path) -> FastAPI:
    return create_app(
        Settings(database_path=tmp_path / "test.db", frontend_dist=tmp_path / "no-dist")
    )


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
