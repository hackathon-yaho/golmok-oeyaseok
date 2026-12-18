"""AI 파트가 넘긴 `data/`의 파일을 읽는다. 형식이 다르면 서버가 뜨지 않는다."""

from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Annotated, Literal, Self

from pydantic import (
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    TypeAdapter,
    ValidationError,
    model_validator,
)

from app import rules

FRIDAY = 4

Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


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

    @model_validator(mode="after")
    def check_times(self) -> Self:
        if self.end_at <= self.start_at:
            raise ValueError(f"경기 {self.id}의 종료가 시작보다 늦지 않다")
        return self


class GameData(HandoffModel):
    source: Literal["sample", "real"]
    replay_game_id: str
    games: list[Game]

    @model_validator(mode="after")
    def check_replay_game(self) -> Self:
        """재생 경기에서는 외야석과 바로 앉을 자리가 모두 열려야 한다(R-DATA-02)."""
        game = next((game for game in self.games if game.id == self.replay_game_id), None)
        if game is None:
            raise ValueError(f"재생 경기 {self.replay_game_id}가 경기 목록에 없다")
        if game.start_at.weekday() != FRIDAY:
            raise ValueError("재생 경기가 금요일이 아니다")
        if game.start_at.time() < rules.OUTFIELD_OPENS_FROM:
            raise ValueError("재생 경기가 외야석을 여는 시각보다 일찍 시작한다")
        if not game.week_before.is_overflow:
            raise ValueError("재생 경기의 일주일 전 예보가 넘침이 아니다")
        if game.end_at <= game.start_at + rules.IN_GAME_AFTER:
            raise ValueError("재생 경기가 '경기 진행 중' 장면의 시각보다 먼저 끝난다")
        return self

    @property
    def replay_game(self) -> Game:
        return next(game for game in self.games if game.id == self.replay_game_id)


class ShopInfo(HandoffModel):
    id: Text
    name: Text
    category: Text  # 인허가 정보의 업태 그대로
    address: Text
    # 잠실새내를 벗어난 값을 막는다. 좌표계를 바꾸지 않았거나 위도와 경도를 뒤바꾼 것을 잡는다.
    lat: float = Field(ge=37.50, le=37.52)
    lng: float = Field(ge=127.07, le=127.10)


class CongestionPoint(HandoffModel):
    """`at`부터 같은 장소의 다음 시각까지의 혼잡 단계."""

    place: Literal["잠실새내역", "잠실종합운동장"]
    at: AwareDatetime
    level: Literal["여유", "보통", "약간 붐빔", "붐빔"]


class FlowComparison(HandoffModel):
    label: str
    value: float
    base_label: str
    base_value: float
    difference: float


class FlowMeasure(HandoffModel):
    label: str
    unit: str
    comparisons: list[FlowComparison]


class StreetFlow(HandoffModel):
    month: str
    measures: list[FlowMeasure]


@dataclass(frozen=True)
class Handoff:
    games: GameData
    shops: list[ShopInfo]
    congestion: list[CongestionPoint]
    street_flow: list[StreetFlow]

    def congestion_level(self, place: str, now: datetime) -> str | None:
        """`now`까지 나온 것 가운데 마지막 단계. 아직 없으면 None이다."""
        past = [point for point in self.congestion if point.place == place and point.at <= now]
        return max(past, key=lambda point: point.at).level if past else None


def load_handoff(data_dir: Path) -> Handoff:
    def read[T](name: str, shape: type[T]) -> T:
        try:
            return TypeAdapter(shape).validate_json((data_dir / name).read_bytes())
        except ValidationError as error:
            raise ValueError(f"{name}의 값이 틀렸다\n{error}") from error

    data = Handoff(
        games=read("games.json", GameData),
        shops=read("shops.json", list[ShopInfo]),
        congestion=read("congestion.json", list[CongestionPoint]),
        street_flow=read("street_flow.json", list[StreetFlow]),
    )
    if len({shop.id for shop in data.shops}) != rules.SHOP_COUNT or (
        len(data.shops) != rules.SHOP_COUNT
    ):
        raise ValueError(f"shops.json의 가게가 서로 다른 {rules.SHOP_COUNT}곳이 아니다")
    in_game = data.games.replay_game.start_at + rules.IN_GAME_AFTER
    if data.congestion_level(rules.PAUSE_PLACE, in_game) == rules.PAUSE_LEVEL:
        raise ValueError("congestion.json: '경기 진행 중' 장면이 붐빔이라 자리를 배정할 수 없다")
    return data
