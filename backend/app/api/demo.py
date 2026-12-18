from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.api.deps import DemoDep, GameDataDep, get_or_create_demo
from app.db import SessionDep
from app.handoff import GameData
from app.models import Demo, Scene
from app.services.clock import scene_time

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


def to_out(demo: Demo, data: GameData) -> DemoOut:
    game = data.replay_game
    return DemoOut(
        scene=demo.scene,
        now=scene_time(demo.scene, game),
        replay_game=ReplayGameOut(id=game.id, home=game.home, away=game.away),
    )


@router.get("")
def read_demo(demo: Annotated[Demo, Depends(get_or_create_demo)], data: GameDataDep) -> DemoOut:
    return to_out(demo, data)


@router.put("/scene")
def move_scene(body: SceneIn, demo: DemoDep, session: SessionDep, data: GameDataDep) -> DemoOut:
    demo.scene = body.scene
    session.add(demo)
    session.commit()
    return to_out(demo, data)


@router.post("/reset")
def reset_demo(demo: DemoDep, session: SessionDep, data: GameDataDep) -> DemoOut:
    """시작 상태로 되돌린다. 시연에 딸린 기록이 생기면 여기에서 함께 지운다."""
    demo.scene = Scene.WEEK_BEFORE
    session.add(demo)
    session.commit()
    return to_out(demo, data)
