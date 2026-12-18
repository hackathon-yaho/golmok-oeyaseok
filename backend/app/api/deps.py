import uuid
from datetime import datetime
from typing import Annotated

from fastapi import Cookie, Depends, HTTPException, Request, Response

from app.config import settings
from app.db import SessionDep
from app.handoff import GameData
from app.models import Demo
from app.services.clock import scene_time

DEMO_COOKIE = "golmok_demo"

DemoCookie = Annotated[str | None, Cookie(alias=DEMO_COOKIE)]


def get_game_data(request: Request) -> GameData:
    return request.app.state.game_data


GameDataDep = Annotated[GameData, Depends(get_game_data)]


def get_or_create_demo(session: SessionDep, response: Response, demo_id: DemoCookie = None) -> Demo:
    """첫 요청에서 시연을 만들고 쿠키로 알려 준다. 시연 상태(`GET /api/demo`)에서만 쓴다."""
    demo = session.get(Demo, demo_id) if demo_id else None
    if demo is None:
        demo = Demo(id=uuid.uuid4().hex)
        session.add(demo)
        session.commit()
        session.refresh(demo)
        response.set_cookie(
            DEMO_COOKIE, demo.id, httponly=True, samesite="lax", secure=settings.cookie_secure
        )
    return demo


def get_demo(session: SessionDep, demo_id: DemoCookie = None) -> Demo:
    """이미 있는 시연. 없어도 만들지 않는다. 동시에 온 요청이 시연을 여럿 만들지 않게 한다."""
    demo = session.get(Demo, demo_id) if demo_id else None
    if demo is None:
        raise HTTPException(status_code=401, detail="시연이 없습니다. 첫 화면을 다시 열어 주세요.")
    return demo


DemoDep = Annotated[Demo, Depends(get_demo)]


def get_now(demo: DemoDep, data: GameDataDep) -> datetime:
    return scene_time(demo.scene, data.replay_game)


NowDep = Annotated[datetime, Depends(get_now)]
