from fastapi import APIRouter
from pydantic import BaseModel
from sqlmodel import text

from app.api.deps import GameDataDep
from app.db import SessionDep

router = APIRouter(tags=["health"])


class HealthOut(BaseModel):
    database: bool
    data_source: str
    game_count: int


@router.get("/health")
def read_health(session: SessionDep, data: GameDataDep) -> HealthOut:
    return HealthOut(
        database=session.connection().execute(text("SELECT 1")).scalar_one() == 1,
        data_source=data.source,
        game_count=len(data.games),
    )
