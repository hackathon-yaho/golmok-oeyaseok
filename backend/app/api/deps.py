import re
import uuid
from datetime import datetime, timedelta
from typing import Annotated

from fastapi import Cookie, Depends, HTTPException, Request, Response

from app import rules
from app.config import settings
from app.handoff import GameData
from app.services.mail import Mailer
from app.visitor import Visitor

DEMO_COOKIE = "golmok_demo"
DEVICE_COOKIE = "golmok_device"

DemoCookie = Annotated[str | None, Cookie(alias=DEMO_COOKIE)]
DeviceCookie = Annotated[str | None, Cookie(alias=DEVICE_COOKIE)]


def get_game_data(request: Request) -> GameData:
    return request.app.state.data.games


GameDataDep = Annotated[GameData, Depends(get_game_data)]


def get_mailer(request: Request) -> Mailer:
    return request.app.state.mailer


MailerDep = Annotated[Mailer, Depends(get_mailer)]


def is_id(value: str | None) -> bool:
    """서버가 만든 모양의 ID인지. 아무 문자열이나 저장하지 않게 한다."""
    return value is not None and re.fullmatch(r"[0-9a-f]{32}", value) is not None


def set_id_cookie(response: Response, name: str, value: str, kept: timedelta) -> None:
    response.set_cookie(
        name,
        value,
        max_age=int(kept.total_seconds()),
        httponly=True,
        samesite="lax",
        secure=settings.cookie_secure,
    )


def open_visitor(
    request: Request,
    response: Response,
    demo_id: DemoCookie = None,
    device_id: DeviceCookie = None,
) -> Visitor:
    """첫 요청에서 시연과 기기의 ID를 만들고 쿠키로 알려 준다. `GET /api/demo`에서만 쓴다."""
    if not is_id(device_id):
        device_id = uuid.uuid4().hex
        set_id_cookie(response, DEVICE_COOKIE, device_id, rules.DEVICE_KEPT)
    if not is_id(demo_id):
        demo_id = uuid.uuid4().hex
    set_id_cookie(response, DEMO_COOKIE, demo_id, rules.DEMO_KEPT)
    return Visitor(request.app.state, demo_id, device_id)


def get_visitor(
    request: Request, demo_id: DemoCookie = None, device_id: DeviceCookie = None
) -> Visitor:
    """쿠키를 가진 방문자. 없어도 만들지 않는다. 동시에 온 요청이 시연을 여럿 만들지 않게 한다."""
    if not (is_id(demo_id) and is_id(device_id)):
        raise HTTPException(status_code=401, detail="시연이 없습니다. 첫 화면을 다시 열어 주세요.")
    return Visitor(request.app.state, demo_id, device_id)


VisitorDep = Annotated[Visitor, Depends(get_visitor)]


def get_now(visitor: VisitorDep) -> datetime:
    return visitor.read().now


NowDep = Annotated[datetime, Depends(get_now)]
