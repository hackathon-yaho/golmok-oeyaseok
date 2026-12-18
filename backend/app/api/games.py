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
    is_open: bool  # 지금 자리를 내놓고 예약을 받는지. 시작 일주일 전부터 시작하기 전까지다
    forecast: ForecastOut | None


class ReservableShopOut(ShopOut):
    open_seats: list[SeatCountOut]
    offered_seats: list[SeatCountOut]  # 다 찬 가게와 내놓지 않은 가게를 가른다
    seated: int  # 지금 앉아 있는 손님 수(명). 열리지 않은 경기면 0이다
    can_reserve: bool | None  # 일행 수를 보내지 않았거나 예약을 받지 않으면 null


class ShopBoardOut(BaseModel):
    game: GameRefOut
    is_accepting: bool  # 경기가 시작하기 전까지만 true다
    arrive_by: datetime | None  # 지금 예약하면 입장해야 하는 때. 예약을 받지 않으면 null
    is_reserved: bool  # 이 기기에 입장하지 않은 예약이 있는지. 어느 경기의 것이든 true다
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
                is_open=outfield.is_accepting(game, now),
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
    is_open = outfield.is_open(game, visit.now)
    is_accepting = outfield.is_accepting(game, visit.now)
    zero = dict.fromkeys(rules.SEAT_SIZES, 0)
    shops = []
    for shop in visit.shops:
        seats = outfield.open_seats(visit, shop, game) if is_open else zero
        offered = outfield.offered_seats(visit, shop, game) if is_open else zero
        shops.append(
            ReservableShopOut(
                **ShopOut.model_validate(shop).model_dump(),
                open_seats=[SeatCountOut(size=size, count=count) for size, count in seats.items()],
                offered_seats=[
                    SeatCountOut(size=size, count=count) for size, count in offered.items()
                ],
                seated=guests.seated_count(visit, shop, game) if is_open else 0,
                can_reserve=outfield.smallest_seat(seats, party_size) is not None
                if party_size and is_accepting
                else None,
            )
        )
    return ShopBoardOut(
        game=GameRefOut.model_validate(game),
        is_accepting=is_accepting,
        arrive_by=arrive_by(game, visit.now) if is_accepting else None,
        is_reserved=outfield.is_reserved(visit),
        party_size=RangeOut(min=rules.PARTY_SIZE_MIN, max=rules.PARTY_SIZE_MAX),
        shops=shops,
    )
