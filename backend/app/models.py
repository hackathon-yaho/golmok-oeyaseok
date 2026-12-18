"""SQLite에 저장하는 것. 방문자가 만든 기록만 둔다. 경기와 가게는 `data/`에서 읽는다."""

from enum import StrEnum

from sqlmodel import Field, SQLModel


class Scene(StrEnum):
    """재생 경기의 시간 순서에 놓인 다섯 시점."""

    WEEK_BEFORE = "week_before"
    DAY_BEFORE = "day_before"
    ENTRY = "entry"
    IN_GAME = "in_game"
    NEXT_DAY = "next_day"


class Demo(SQLModel, table=True):
    """방문자(브라우저) 한 명이 따로 갖는 시연."""

    id: str = Field(primary_key=True)
    scene: Scene = Scene.WEEK_BEFORE
    state: str  # `services/records.py`의 DemoState를 담은 JSON
    used_at: float = Field(index=True)  # 서버의 시각. 오래된 시연을 지우는 데만 쓴다
