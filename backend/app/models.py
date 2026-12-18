"""SQLite에 저장하는 것. 방문자가 만든 기록만 둔다. 경기와 예보는 `data/games.json`에서 읽는다."""

from enum import StrEnum

from sqlmodel import Field, SQLModel


class Scene(StrEnum):
    """재생 경기의 시간 순서에 놓인 다섯 시점."""

    WEEK_BEFORE = "week_before"
    DAY_BEFORE = "day_before"
    ENTRY = "entry"
    EIGHTH_INNING = "eighth_inning"
    NEXT_DAY = "next_day"


class Demo(SQLModel, table=True):
    """방문자(브라우저) 한 명이 따로 갖는 시연."""

    id: str = Field(primary_key=True)
    scene: Scene = Scene.WEEK_BEFORE
