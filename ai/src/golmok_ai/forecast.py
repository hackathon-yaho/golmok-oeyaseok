"""경기별 예상 관중과 넘치는 인원을 낸다. 숫자와 판정은 모두 여기서 코드로 낸다.

모델은 릿지 회귀다. 예보할 시즌 앞의 두 시즌 잠실 경기로 배워 그 시즌 잠실 경기마다 관중을 낸다.
입력은 예보 기준일(경기 `days_before`일 전)까지 알 수 있는 것뿐이다.

- 기준선: 기준일까지 치른 그 시즌 잠실 경기(두 홈팀 모두) 최근 `LEVEL_GAMES`개의 평균 관중.
  모델은 관중이 기준선에서 얼마나 벗어나는지를 배운다. 잠실 관중이 해마다 늘어
  (평균 2024년 18,745명 → 2026년 21,734명) 기준선 없이 배우면 늘어난 관중을 늦게 따라간다.
- 특성: 같은 홈팀의 직전 잠실 경기 `ROLL_GAMES`개의 평균 관중, 홈팀, 상대 팀, 요일, 달.
- 시즌 초라 기준일까지 치른 경기가 모자라면 지난 시즌 평균을 쓴다.

기준선 경기 수는 2024 시즌으로 배워 2025 시즌을 맞힌 검증으로 골랐고,
2026 시즌은 고른 뒤에 시험만 했다.
2026 시즌 잠실 144경기 시험(넘침 판정은 실제 관중에 좌석 상한을 적용한 것과 비교):
일주일 전 예보는 관중 오차 1,364명, 판정 정확도 91.0%. 전날 예보는 1,250명, 93.8%.
"""

import math
from collections import defaultdict
from dataclasses import asdict, dataclass

import pandas as pd
from sklearn.linear_model import Ridge

SEAT_CAP = 18_000  # 대체구장 좌석 상한(석). 보도 기준이다.
VENUE_CAPACITY = 23_750  # 잠실야구장 최대 관중. 매진 경기는 수요를 몰라 예측도 여기서 자른다
WEEK_BEFORE_DAYS = 7
DAY_BEFORE_DAYS = 1  # 전날 예보는 일주일 전과 같은 모델에 하루 전까지의 기록을 쓴다(U-03)

TRAIN_SEASONS = 2
ROLL_GAMES = 5
LEVEL_GAMES = 30
RIDGE_ALPHA = 3.0
DOWS = range(1, 7)  # 화~일. 월요일이 기준이다
MONTHS = range(4, 11)  # 4~10월. 3월이 기준이다


@dataclass(frozen=True)
class Forecast:
    attendance: int
    is_overflow: bool
    overflow: int

    def to_dict(self) -> dict:
        return asdict(self)


def to_int(value: float) -> int:
    """사람 수는 정수로 반올림한다(0.5는 올림)."""
    return math.floor(value + 0.5)


def make_forecast(attendance: float) -> Forecast:
    expected = max(0, to_int(attendance))
    overflow = max(0, expected - SEAT_CAP)
    return Forecast(attendance=expected, is_overflow=overflow > 0, overflow=overflow)


def _seasons(games: pd.DataFrame) -> pd.Series:
    return pd.to_datetime(games["date"]).dt.year


def _dummies(games: pd.DataFrame) -> tuple[list[str], list[str]]:
    """홈팀과 상대 팀 더미.

    홈팀은 가나다순 마지막 팀을, 상대 팀은 홈팀을 뺀 첫 팀을 기준으로 둔다.
    """
    homes = sorted(set(games["home"]))
    aways = sorted(set(games["away"]) - set(homes))
    return homes[:-1], aways[1:]


def build_features(
    games: pd.DataFrame, season: int, days_before: int, prev_season: int | None = None
) -> pd.DataFrame:
    """`season` 경기마다 `days_before`일 전까지 끝난 경기만 써서 입력을 만든다.

    그 뒤의 기록이 섞이면 예보가 아니게 되므로, 자를 날짜를 경기마다 따로 잡는다.
    기록이 모자라면 `prev_season`(없으면 그 시즌 자신)의 평균을 쓴다.
    돌려주는 표의 열: 기준선 `level`, 직전 경기 평균 `recent_mean`,
    지난 시즌 값을 썼는지 `early`, 더미들.
    """
    years = _seasons(games)
    target = games[years == season].sort_values("date", kind="stable")
    ref = games[years == (prev_season if prev_season is not None else season)]
    home_avg = ref.groupby("home")["attendance"].mean().to_dict()
    home_fallback = sum(home_avg.values()) / len(home_avg)
    level_fallback = float(ref["attendance"].mean())
    home_dummies, away_dummies = _dummies(games)

    by_home: dict[str, list[tuple[pd.Timestamp, int]]] = defaultdict(list)
    every: list[tuple[pd.Timestamp, int]] = []
    rows = []
    for game in target.itertuples():
        day = pd.Timestamp(game.date)
        cutoff = day - pd.Timedelta(days=days_before)
        recent = [n for d, n in by_home[game.home] if d <= cutoff][-ROLL_GAMES:]
        level = [n for d, n in every if d <= cutoff][-LEVEL_GAMES:]
        early_recent = len(recent) < ROLL_GAMES
        early_level = len(level) < LEVEL_GAMES
        row = {
            "level": level_fallback if early_level else sum(level) / LEVEL_GAMES,
            "recent_mean": (
                home_avg.get(game.home, home_fallback) if early_recent else sum(recent) / ROLL_GAMES
            ),
            "early": early_recent or early_level,
        }
        row |= {f"home_{t}": float(game.home == t) for t in home_dummies}
        row |= {f"away_{t}": float(game.away == t) for t in away_dummies}
        row |= {f"dow_{n}": float(day.weekday() == n) for n in DOWS}
        row |= {f"month_{m}": float(day.month == m) for m in MONTHS}
        rows.append(row)
        by_home[game.home].append((day, game.attendance))
        every.append((day, game.attendance))
    return pd.DataFrame(rows, index=target.index)


def _model_input(features: pd.DataFrame) -> pd.DataFrame:
    x = features.drop(columns=["level", "early"])
    return x.assign(recent_mean=x["recent_mean"] / 1000)


def predict_season(games: pd.DataFrame, season: int, days_before: int) -> pd.DataFrame:
    """앞 시즌들로 배워 `season`의 경기마다 예상 관중(실수)을 낸다.

    돌려주는 표: 경기 기록의 열에 `predicted`(예상 관중)와 `early`(지난 시즌 값을 썼는지)를 더한 것.
    """
    years = _seasons(games)
    seasons = sorted(set(years))
    train_seasons = [s for s in seasons if s < season][-TRAIN_SEASONS:]
    if not train_seasons:
        raise ValueError(f"{season} 시즌 앞의 경기 기록이 없어 배울 수 없다")

    def prev_of(s: int) -> int | None:
        return s - 1 if s - 1 in seasons else None

    xs, ys = [], []
    for s in train_seasons:
        f = build_features(games, s, days_before, prev_of(s))
        xs.append(_model_input(f))
        ys.append(games.loc[f.index, "attendance"] - f["level"])
    model = Ridge(alpha=RIDGE_ALPHA).fit(pd.concat(xs), pd.concat(ys))

    f = build_features(games, season, days_before, prev_of(season))
    predicted = model.predict(_model_input(f)) + f["level"].to_numpy()
    out = games.loc[f.index].copy()
    out["predicted"] = predicted.clip(0, VENUE_CAPACITY)
    out["early"] = f["early"]
    return out


def forecast_season(games: pd.DataFrame, season: int, days_before: int) -> dict[str, Forecast]:
    """`season`의 경기마다 예보를 낸다. 경기 날짜를 열쇠로 돌려준다."""
    result = predict_season(games, season, days_before)
    if result["date"].duplicated().any():
        raise ValueError(f"{season} 시즌에 같은 날짜의 경기가 둘 이상이다")
    return {
        day: make_forecast(value)
        for day, value in zip(result["date"], result["predicted"], strict=True)
    }


def evaluate(season_games: pd.DataFrame, forecasts: dict[str, Forecast]) -> dict:
    """예보를 실제 관중과 견준다. 넘쳤는지는 실제 관중에 좌석 상한을 적용해 본다."""
    actual = dict(zip(season_games["date"], season_games["attendance"], strict=True))
    errors = [abs(forecasts[d].attendance - actual[d]) for d in forecasts]
    hits = [forecasts[d].is_overflow == (actual[d] > SEAT_CAP) for d in forecasts]
    return {
        "games": len(errors),
        "mae": to_int(sum(errors) / len(errors)),
        "accuracy": round(sum(hits) / len(hits), 3),
    }
