from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.api.deps import VisitorDep, open_visitor
from app.models import Scene
from app.visitor import Visit, Visitor

router = APIRouter(prefix="/demo", tags=["demo"])


class ReplayGameOut(BaseModel):
    id: str
    home: str
    away: str


class DemoOut(BaseModel):
    scene: Scene
    now: datetime
    replay_game: ReplayGameOut


class SceneIn(BaseModel):
    scene: Scene


def to_out(visit: Visit) -> DemoOut:
    game = visit.data.games.replay_game
    return DemoOut(
        scene=visit.scene,
        now=visit.now,
        replay_game=ReplayGameOut(id=game.id, home=game.home, away=game.away),
    )


@router.get("")
def read_demo(visitor: Annotated[Visitor, Depends(open_visitor)]) -> DemoOut:
    with visitor.write() as visit:  # 마지막으로 온 때를 새로 적는다
        return to_out(visit)


@router.put("/scene")
def move_scene(body: SceneIn, visitor: VisitorDep) -> DemoOut:
    with visitor.write() as visit:
        visit.scene = body.scene
        return to_out(visit)


@router.post("/reset")
def reset_demo(visitor: VisitorDep) -> DemoOut:
    """시작 상태로 되돌린다. 방문자가 만든 기록이 모두 지워지고 기기 ID는 남는다."""
    with visitor.write() as visit:
        visit.scene = Scene.WEEK_BEFORE
        visit.state = visitor.first_state()
        return to_out(visit)
