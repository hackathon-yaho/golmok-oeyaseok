from datetime import datetime

from fastapi import APIRouter
from pydantic import BaseModel

from app.api.deps import GameDataDep, NowDep
from app.services.forecast import listed_games, recommended_seats, released_forecast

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
                forecast=forecast
                and ForecastOut(
                    **forecast.model_dump(),
                    recommended_seats=recommended_seats(forecast.overflow),
                ),
            )
        )
    return result
