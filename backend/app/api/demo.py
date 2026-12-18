from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends
from pydantic import BaseModel

from app.api.deps import MailerDep, VisitorDep, open_visitor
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
def move_scene(
    body: SceneIn, visitor: VisitorDep, mailer: MailerDep, tasks: BackgroundTasks
) -> DemoOut:
    with visitor.write() as visit:
        visit.scene = body.scene
        outgoing = mailer.pick(visit, list(visit.state.mails))
        out = to_out(visit)
    tasks.add_task(mailer.deliver, visitor, outgoing)
    return out


@router.post("/reset")
def reset_demo(visitor: VisitorDep) -> DemoOut:
    """시작 상태로 되돌린다. 방문자가 만든 기록이 모두 지워지고 기기 ID는 남는다."""
    with visitor.write() as visit:
        kept_count = visit.state.mail_count  # 메일 수는 초기화해도 이어 센다
        visit.scene = Scene.WEEK_BEFORE
        visit.state = visitor.first_state()
        visit.state.mail_count = kept_count
        return to_out(visit)
