"""AI 파트가 넘긴 `data/games.json`을 읽는다. 형식이 다르면 서버가 뜨지 않는다."""

from pathlib import Path
from typing import Literal, Self

from pydantic import AwareDatetime, BaseModel, ConfigDict, model_validator


class HandoffModel(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class Forecast(HandoffModel):
    attendance: int
    is_overflow: bool
    overflow: int
    sentence: str | None


class Game(HandoffModel):
    id: str
    start_at: AwareDatetime
    end_at: AwareDatetime
    home: str
    away: str
    week_before: Forecast
    day_before: Forecast


class GameData(HandoffModel):
    source: Literal["sample", "real"]
    replay_game_id: str
    games: list[Game]

    @model_validator(mode="after")
    def check_replay_game(self) -> Self:
        if not any(game.id == self.replay_game_id for game in self.games):
            raise ValueError(f"재생 경기 {self.replay_game_id}가 경기 목록에 없다")
        return self

    @property
    def replay_game(self) -> Game:
        return next(game for game in self.games if game.id == self.replay_game_id)


def load_game_data(path: Path) -> GameData:
    return GameData.model_validate_json(path.read_text(encoding="utf-8"))
