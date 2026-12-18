from collections.abc import Iterator
from pathlib import Path
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import Engine, event
from sqlalchemy.pool import NullPool
from sqlmodel import Session, SQLModel, create_engine

from app import models  # noqa: F401  표를 등록한다


def make_engine(path: Path) -> Engine:
    path.parent.mkdir(parents=True, exist_ok=True)
    # 연결 수에 상한을 두지 않는다. 기본값(15개)이면 동시에 온 요청들이 연결을 기다리느라
    # 서버의 스레드를 모두 차지해 멈춘다. SQLite는 파일을 여는 것이라 연결이 가볍다.
    engine = create_engine(
        f"sqlite:///{path}",
        connect_args={"check_same_thread": False},
        poolclass=NullPool,
        hide_parameters=True,  # 오류 기록에 시연 ID와 메일 주소가 찍히지 않게 한다
    )

    @event.listens_for(engine, "connect")
    def set_pragmas(connection, _record) -> None:
        # 여러 방문자가 동시에 읽고 쓰므로, 읽기가 쓰기를 막지 않게 하고 잠기면 기다린다.
        cursor = connection.cursor()
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA busy_timeout=5000")
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    SQLModel.metadata.create_all(engine)
    return engine


def get_session(request: Request) -> Iterator[Session]:
    with Session(request.app.state.engine) as session:
        yield session


SessionDep = Annotated[Session, Depends(get_session)]
