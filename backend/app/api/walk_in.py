from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Request
from pydantic import BaseModel, Field

from app import rules
from app.api.deps import VisitorDep
from app.api.schemas import GameRefOut, RangeOut, ShopOut
from app.services import walk_in
from app.services.records import Assignment, AssignmentStatus, assignment_status
from app.services.walk_in import WalkInStatus
from app.visitor import Visit

router = APIRouter(tags=["walk-in"])


class WalkInIn(BaseModel):
    game_id: str
    party_size: Annotated[int, Field(ge=rules.WALK_IN_PARTY_MIN, le=rules.WALK_IN_PARTY_MAX)]


class AssignmentOut(BaseModel):
    id: str
    code: str
    status: AssignmentStatus
    game: GameRefOut
    shop: ShopOut
    party_size: int
    hold_until: datetime


class WalkInOut(BaseModel):
    game: GameRefOut
    status: WalkInStatus
    party_size: RangeOut
    assignments: list[AssignmentOut]


class CongestionOut(BaseModel):
    place: str
    level: str


class CongestionListOut(BaseModel):
    game_day: list[CongestionOut]
    live: list[CongestionOut]


def to_out(visit: Visit, record: Assignment) -> AssignmentOut:
    status = assignment_status(record, visit.now)
    assert status is not None  # 이 기기가 받은 배정은 지금 장면에서 이미 생긴 것만 낸다
    return AssignmentOut(
        id=record.id,
        code=record.code,
        status=status,
        game=GameRefOut.model_validate(visit.game),
        shop=ShopOut.model_validate(visit.shop(record.shop_id)),
        party_size=record.party_size,
        hold_until=record.hold_until,
    )


@router.get("/walk-in")
def read_walk_in(visitor: VisitorDep) -> WalkInOut:
    visit = visitor.read()
    return WalkInOut(
        game=GameRefOut.model_validate(visit.game),
        status=walk_in.walk_in_status(visit),
        party_size=RangeOut(min=rules.WALK_IN_PARTY_MIN, max=rules.WALK_IN_PARTY_MAX),
        assignments=[to_out(visit, item) for item in walk_in.my_assignments(visit)],
    )


@router.post("/walk-in")
def take_seat(body: WalkInIn, visitor: VisitorDep) -> AssignmentOut:
    with visitor.write() as visit:
        game = visit.find_game(body.game_id)
        return to_out(visit, walk_in.assign(visit, game, body.party_size))


@router.get("/congestion")
def read_congestion(visitor: VisitorDep, request: Request) -> CongestionListOut:
    visit = visitor.read()
    game_day = [
        CongestionOut(place=place, level=level)
        for place, level in walk_in.game_day_congestion(visit)
    ]
    live = [CongestionOut(place=p, level=lv) for p, lv in request.app.state.live.levels()]
    return CongestionListOut(game_day=game_day, live=live)
