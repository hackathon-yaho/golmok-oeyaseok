from fastapi import APIRouter, Request
from pydantic import BaseModel

from app.api.deps import VisitorDep
from app.services import congestion

router = APIRouter(tags=["congestion"])


class CongestionOut(BaseModel):
    place: str
    level: str


class CongestionListOut(BaseModel):
    game_day: list[CongestionOut]
    live: list[CongestionOut]


@router.get("/congestion")
def read_congestion(visitor: VisitorDep, request: Request) -> CongestionListOut:
    visit = visitor.read()
    game_day = [
        CongestionOut(place=place, level=level)
        for place, level in congestion.game_day_congestion(visit)
    ]
    live = [CongestionOut(place=p, level=lv) for p, lv in request.app.state.live.levels()]
    return CongestionListOut(game_day=game_day, live=live)
