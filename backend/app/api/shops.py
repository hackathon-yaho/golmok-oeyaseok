from typing import Annotated, Literal, Self

from fastapi import APIRouter
from pydantic import BaseModel, Field, model_validator

from app.api.deps import VisitorDep
from app.api.games import ForecastOut, forecast_out
from app.api.schemas import GameRefOut, SeatCountOut, ShopOut
from app.handoff import Game
from app.services import outfield
from app.services.forecast import (
    listed_games,
    recommended_seats,
    released_forecast,
    shop_recommended_seats,
)
from app.services.shops import Shop
from app.visitor import Visit

router = APIRouter(prefix="/shops", tags=["shops"])


class OwnerForecastValues(ForecastOut):
    shop_recommended_seats: int


class OwnerForecastOut(GameRefOut):
    is_replay: bool
    forecast: OwnerForecastValues


class OfferedSeatOut(SeatCountOut):
    reserved: int


class OfferOut(BaseModel):
    game: GameRefOut
    seats: list[OfferedSeatOut]
    capacity: int
    recommended_seats: int


class SeatCountIn(BaseModel):
    size: Literal[2, 4, 6]
    count: Annotated[int, Field(ge=0)]


class OfferIn(BaseModel):
    seats: list[SeatCountIn]

    @model_validator(mode="after")
    def check_sizes(self) -> Self:
        if len({seat.size for seat in self.seats}) != len(self.seats):
            raise ValueError("같은 종류의 좌석이 두 번 있다")
        return self


def shop_share(visit: Visit, shop: Shop, game: Game) -> int:
    forecast = released_forecast(game, visit.now)
    total = recommended_seats(forecast.overflow) if forecast else 0
    return shop_recommended_seats(total, shop, visit.shops)


def offer_out(visit: Visit, shop: Shop, game: Game) -> OfferOut:
    taken = outfield.taken_seats(visit, shop)
    seats = outfield.offered_seats(visit, shop)
    return OfferOut(
        game=GameRefOut.model_validate(game),
        seats=[
            OfferedSeatOut(size=size, count=count, reserved=taken[size])
            for size, count in seats.items()
        ],
        capacity=sum(size * count for size, count in seats.items()),
        recommended_seats=shop_share(visit, shop, game),
    )


@router.get("")
def list_shops(visitor: VisitorDep) -> list[ShopOut]:
    return visitor.server.shops


@router.get("/{shop_id}/forecasts")
def list_forecasts(shop_id: str, visitor: VisitorDep) -> list[OwnerForecastOut]:
    visit = visitor.read()
    shop = visit.shop(shop_id)
    return [
        OwnerForecastOut(
            id=game.id,
            start_at=game.start_at,
            home=game.home,
            away=game.away,
            is_replay=game.id == visit.game.id,
            forecast=OwnerForecastValues(
                **forecast_out(forecast).model_dump(),
                shop_recommended_seats=shop_share(visit, shop, game),
            ),
        )
        for game in listed_games(visit.data.games.games, visit.now)
        if (forecast := released_forecast(game, visit.now))
    ]


@router.get("/{shop_id}/offers")
def list_offers(shop_id: str, visitor: VisitorDep) -> list[OfferOut]:
    visit = visitor.read()
    shop = visit.shop(shop_id)
    return [
        offer_out(visit, shop, game)
        for game in visit.data.games.games
        if outfield.can_offer(visit, game)
    ]


@router.put("/{shop_id}/offers/{game_id}")
def save_offer(shop_id: str, game_id: str, body: OfferIn, visitor: VisitorDep) -> OfferOut:
    with visitor.write() as visit:
        shop, game = visit.shop(shop_id), visit.find_game(game_id)
        outfield.save_offer(visit, shop, game, {seat.size: seat.count for seat in body.seats})
        return offer_out(visit, shop, game)
