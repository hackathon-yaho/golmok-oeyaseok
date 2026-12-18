"""결과 파일 `data/games.json`을 만든다. 백엔드가 이 파일만 읽는다.

uv run golmok-ai                            # 샘플 자료로 만든다
uv run golmok-ai --input data/games.csv     # 실제 자료로 만든다
"""

import argparse
import json
from pathlib import Path

import pandas as pd

from golmok_ai.forecast import (
    DAY_BEFORE_DAYS,
    SEAT_CAP,
    WEEK_BEFORE_DAYS,
    Forecast,
    forecast_season,
)
from golmok_ai.sample import make_sample_games

SEASON = 2026
FRIDAY = 4
DEFAULT_OUTPUT = Path(__file__).resolve().parents[3] / "data" / "games.json"
REQUIRED_COLUMNS = {"date", "start_time", "end_time", "home", "away", "attendance"}


def load_games(path: Path) -> pd.DataFrame:
    games = pd.read_csv(path)
    missing = REQUIRED_COLUMNS - set(games.columns)
    if missing:
        raise ValueError(f"{path}에 없는 열: {sorted(missing)}")
    return games


def pick_replay_game(season_games: pd.DataFrame, week_before: dict[str, Forecast]) -> str:
    """시연에서 재생할 경기. 실제로 넘쳤고 일주일 전 예보도 넘침인 첫 금요일 경기다."""
    for game in season_games.itertuples():
        is_friday = pd.Timestamp(game.date).weekday() == FRIDAY
        if is_friday and game.attendance > SEAT_CAP and week_before[game.date].is_overflow:
            return game.date
    raise ValueError("재생 경기의 조건에 맞는 경기가 없다")


def build(games: pd.DataFrame, source: str, season: int = SEASON) -> dict:
    games = games.sort_values("date", ignore_index=True)
    if games["date"].duplicated().any():
        raise ValueError("같은 날짜의 경기가 둘 이상이다. 경기 id를 만드는 법을 먼저 정한다")

    week_before = forecast_season(games, season, WEEK_BEFORE_DAYS)
    day_before = forecast_season(games, season, DAY_BEFORE_DAYS)
    season_games = games[pd.to_datetime(games["date"]).dt.year == season]

    return {
        "source": source,
        "replay_game_id": pick_replay_game(season_games, week_before),
        "games": [
            {
                "id": game.date,
                "start_at": f"{game.date}T{game.start_time}:00+09:00",
                "end_at": f"{game.date}T{game.end_time}:00+09:00",
                "home": game.home,
                "away": game.away,
                # 문장은 언어 모델로 다듬는다. 붙이기 전까지는 비워 두고 화면은 숫자만 보인다.
                "week_before": week_before[game.date].to_dict() | {"sentence": None},
                "day_before": day_before[game.date].to_dict() | {"sentence": None},
            }
            for game in season_games.itertuples()
        ],
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="넘침 예보를 계산해 결과 파일을 만든다")
    parser.add_argument("--input", type=Path, help="경기 기록 CSV. 없으면 샘플을 쓴다")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()

    games = load_games(args.input) if args.input else make_sample_games()
    result = build(games, source="real" if args.input else "sample")

    args.output.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(result, ensure_ascii=False, indent=2) + "\n"
    args.output.write_text(text, encoding="utf-8", newline="\n")
    count = len(result["games"])
    print(
        f"{args.output}: 경기 {count}개, 재생 경기 {result['replay_game_id']} ({result['source']})"
    )


if __name__ == "__main__":
    main()
