from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Query
from pydantic import BaseModel

from app import rules
from app.api.deps import GameDataDep, NowDep, VisitorDep
from app.api.schemas import GameRefOut, RangeOut, SeatCountOut, ShopOut
from app.handoff import Forecast
from app.services import guests, outfield
from app.services.forecast import listed_games, recommended_seats, released_forecast
from app.services.records import arrive_by

router = APIRouter(prefix="/games", tags=["games"])


class ForecastOut(BaseModel):
    attendance: int
    is_overflow: bool
    overflow: int
    recommended_seats: int
    sentence: str | None


class GameOut(BaseModel):
    id: str
    start_at: datetime
    home: str
    away: str
    is_replay: bool
    forecast: ForecastOut | None


class ReservableShopOut(ShopOut):
    open_seats: list[SeatCountOut]
    offered_seats: list[SeatCountOut]  # 다 찬 가게와 내놓지 않은 가게를 가른다
    seated: int  # 지금 앉아 있는 손님 수(명). 재생 경기가 아니면 0이다
    can_reserve: bool | None  # 일행 수를 보내지 않았거나 예약을 받지 않으면 null


class ShopBoardOut(BaseModel):
    game: GameRefOut
    is_accepting: bool  # 경기가 시작하기 전까지만 true다
    arrive_by: datetime | None  # 지금 예약하면 입장해야 하는 때. 예약을 받지 않으면 null
    is_reserved: bool
    party_size: RangeOut
    shops: list[ReservableShopOut]


PartySizeQuery = Annotated[int | None, Query(ge=rules.PARTY_SIZE_MIN, le=rules.PARTY_SIZE_MAX)]


def forecast_out(forecast: Forecast) -> ForecastOut:
    return ForecastOut(
        **forecast.model_dump(), recommended_seats=recommended_seats(forecast.overflow)
    )


@router.get("")
def list_games(data: GameDataDep, now: NowDep) -> list[GameOut]:
    result = []
    for game in listed_games(data.games, now):
        forecast = released_forecast(game, now)
        result.append(
            GameOut(
                id=game.id,
                start_at=game.start_at,
                home=game.home,
                away=game.away,
                is_replay=game.id == data.replay_game_id,
                forecast=forecast and forecast_out(forecast),
            )
        )
    return result


@router.get("/{game_id}/shops")
def read_shop_board(
    game_id: str, visitor: VisitorDep, party_size: PartySizeQuery = None
) -> ShopBoardOut:
    visit = visitor.read()
    game = visit.find_game(game_id)
    is_accepting = outfield.is_accepting(visit, game)
    shops = []
    for shop in visit.shops:
        # 내놓은 자리와 예약은 재생 경기의 것뿐이다.
        is_replay = game.id == visit.game.id
        zero = dict.fromkeys(rules.SEAT_SIZES, 0)
        seats = outfield.open_seats(visit, shop) if is_replay else zero
        offered = outfield.offered_seats(visit, shop) if is_replay else zero
        shops.append(
            ReservableShopOut(
                **ShopOut.model_validate(shop).model_dump(),
                open_seats=[SeatCountOut(size=size, count=count) for size, count in seats.items()],
                offered_seats=[
                    SeatCountOut(size=size, count=count) for size, count in offered.items()
                ],
                seated=guests.seated_count(visit, shop) if is_replay else 0,
                can_reserve=outfield.smallest_seat(seats, party_size) is not None
                if party_size and is_accepting
                else None,
            )
        )
    return ShopBoardOut(
        game=GameRefOut.model_validate(game),
        is_accepting=is_accepting,
        arrive_by=arrive_by(game, visit.now) if is_accepting else None,
        is_reserved=outfield.is_reserved(visit, game),
        party_size=RangeOut(min=rules.PARTY_SIZE_MIN, max=rules.PARTY_SIZE_MAX),
        shops=shops,
    )
