"""경기별 예상 관중과 넘치는 인원을 낸다. 숫자와 판정은 모두 여기서 코드로 낸다."""

from dataclasses import asdict, dataclass

import pandas as pd
from sklearn.linear_model import LinearRegression

SEAT_CAP = 18_000  # 대체구장 좌석 상한(석). 보도 기준이다.
WEEK_BEFORE_DAYS = 7
DAY_BEFORE_DAYS = 1  # 임시. 전날 예보를 내는 방법은 정해지지 않았다.

RECENT_GAMES = 10
FEATURES = ["dow_1", "dow_2", "dow_3", "dow_4", "dow_5", "dow_6", "recent_mean"]


@dataclass(frozen=True)
class Forecast:
    attendance: int
    is_overflow: bool
    overflow: int

    def to_dict(self) -> dict:
        return asdict(self)


def make_forecast(attendance: float) -> Forecast:
    expected = max(0, round(attendance))
    overflow = max(0, expected - SEAT_CAP)
    return Forecast(attendance=expected, is_overflow=overflow > 0, overflow=overflow)


def build_features(games: pd.DataFrame, days_before: int) -> pd.DataFrame:
    """경기마다 `days_before`일 전까지 끝난 경기만 써서 입력을 만든다.

    그 뒤의 기록이 섞이면 예보가 아니게 되므로, 자를 날짜를 경기마다 따로 잡는다.
    """
    dates = pd.to_datetime(games["date"])
    rows = []
    for day in dates:
        known = games.loc[dates <= day - pd.Timedelta(days=days_before), "attendance"]
        row = {f"dow_{n}": int(day.weekday() == n) for n in range(1, 7)}
        row["recent_mean"] = known.tail(RECENT_GAMES).mean() if len(known) else float("nan")
        rows.append(row)
    return pd.DataFrame(rows, index=games.index)[FEATURES]


def forecast_season(games: pd.DataFrame, season: int, days_before: int) -> dict[str, Forecast]:
    """앞 시즌들로 배워 `season`의 경기를 예보한다. 경기 날짜를 열쇠로 돌려준다."""
    games = games.sort_values("date", ignore_index=True)
    years = pd.to_datetime(games["date"]).dt.year
    features = build_features(games, days_before)

    train = (years < season) & features["recent_mean"].notna()
    if not train.any():
        raise ValueError(f"{season} 시즌 앞의 경기 기록이 없어 배울 수 없다")

    model = LinearRegression().fit(features[train], games.loc[train, "attendance"])

    target = years == season
    # 시즌 첫 경기라 쓸 기록이 없으면 배운 자료의 평균으로 채운다.
    x = features[target].fillna({"recent_mean": features.loc[train, "recent_mean"].mean()})
    predicted = model.predict(x)
    return {
        day: make_forecast(value)
        for day, value in zip(games.loc[target, "date"], predicted, strict=True)
    }
