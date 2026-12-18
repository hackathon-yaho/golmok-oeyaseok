"""AI 파트가 넘기는 파일을 `data/`에 만든다.

backend가 켜질 때 이 파일들을 읽는다. 형식의 기준은 backend/app/handoff.py다.

uv run golmok-ai                                    # games.json, shops.json을 실제 자료로 만든다
uv run golmok-ai --population <생활인구 구역 집계>      # congestion.json, street_flow.json도 만든다
uv run golmok-ai --sample                           # 샘플 경기 기록으로 games.json만 만든다

생활인구 구역 집계는 하루 단위 값이 들어 있어 저장소 밖에 둔다(R-DATA-07).
경로를 주지 않으면 congestion.json, street_flow.json은 건드리지 않는다.
"""

import argparse
import json
from pathlib import Path

import pandas as pd

from golmok_ai import population, shops
from golmok_ai.forecast import (
    DAY_BEFORE_DAYS,
    SEAT_CAP,
    WEEK_BEFORE_DAYS,
    Forecast,
    evaluate,
    forecast_season,
)
from golmok_ai.sample import make_sample_games
from golmok_ai.sentences import sentence_for

SEASON = 2026
# 재생 경기(U-01, 2026-12-19 확정). 실제로 넘쳤고, 두 예보가 모두 넘침이고, 경기 진행 중에
# 잠실새내역이 '붐빔'이 아닌 2026년 금요일 저녁 경기 가운데 골랐다.
# 요일 조건은 그 뒤 빠졌다(R-DATA-02).
# 넘친 인원(5,220명)이 넘친 밤의 평균(4,802명) 이상이라 서비스가 겨냥하는 보통의 넘친 밤이고,
# 예상 관중이 구장 최대 관중에서 잘리지 않았다.
REPLAY_GAME = "2026-07-31"

AI_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = AI_DIR.parent / "data"
GAMES_CSV = AI_DIR / "input" / "jamsil_games.csv"
LICENCES = AI_DIR / "input" / "jamsil_dong_restaurants.json"
REQUIRED_COLUMNS = {"date", "start_time", "end_time", "home", "away", "attendance"}
# KBO 자료에는 종료 시각이 없어 시작 시각 + 2026년 KBO 평균 경기시간으로 채운다(U-08).
# 평균 경기시간은 연장 포함 3시간 9분이다(KBO 기록실, 2026-12-05 확인).
GAME_MINUTES = 189


def load_games(path: Path) -> pd.DataFrame:
    games = pd.read_csv(path, dtype={"start_time": str, "end_time": str})
    missing = REQUIRED_COLUMNS - set(games.columns)
    if missing:
        raise ValueError(f"{path}에 없는 열: {sorted(missing)}")
    return games


def fill_end_times(games: pd.DataFrame) -> pd.DataFrame:
    """종료 시각이 빈 경기에 시작 시각 + `GAME_MINUTES`를 넣는다."""
    games = games.copy()
    for i, game in games.iterrows():
        if pd.isna(game["end_time"]) and pd.notna(game["start_time"]):
            start = pd.Timestamp(f"{game['date']} {game['start_time']}")
            end = start + pd.Timedelta(minutes=GAME_MINUTES)
            if end.date() != start.date():
                raise ValueError(f"{game['date']} 경기의 채운 종료 시각이 다음 날이다")
            games.loc[i, "end_time"] = end.strftime("%H:%M")
    return games


def pick_replay_game(
    season_games: pd.DataFrame, week_before: dict[str, Forecast], preferred: str | None = None
) -> str:
    """시연에서 재생할 경기. 실제로 넘쳤고 일주일 전 예보도 넘침인 경기다(R-DATA-02).

    요일은 가리지 않는다. 외야석을 여는 시작 시각과 '경기 진행 중' 장면의 조건은
    백이 정하는 값이라 백이 켜질 때 확인한다(backend/app/handoff.py).
    `preferred`를 주면 그 경기가 조건에 맞는지 확인한다. 주지 않으면(샘플) 가장 흔한
    시작 시각(평일 저녁)의 경기 가운데 맞는 첫 경기를 고른다. 낮 경기를 고르지 않으려는 것이다.
    """
    usual_start = season_games["start_time"].mode().iloc[0]
    for game in season_games.itertuples():
        if preferred and game.date != preferred:
            continue
        if not preferred and game.start_time != usual_start:
            continue
        if game.attendance > SEAT_CAP and week_before[game.date].is_overflow:
            return game.date
    wanted = preferred or f"{usual_start}에 시작하는 첫 경기"
    raise ValueError(f"재생 경기의 조건에 맞는 경기가 없다: {wanted}")


def _forecast_dict(forecast: Forecast) -> dict:
    return forecast.to_dict() | {"sentence": sentence_for(forecast)}


def build(
    games: pd.DataFrame, source: str, season: int = SEASON, replay: str | None = None
) -> dict:
    games = fill_end_times(games.sort_values("date", kind="stable", ignore_index=True))
    season_games = games[pd.to_datetime(games["date"]).dt.year == season]
    if season_games["date"].duplicated().any():
        raise ValueError("같은 날짜의 경기가 둘 이상이다. 경기 id를 만드는 법을 먼저 정한다")
    if season_games[["start_time", "end_time"]].isna().any().any():
        raise ValueError(f"{season} 시즌 경기에 시작이나 종료 시각이 빠졌다")

    week_before = forecast_season(games, season, WEEK_BEFORE_DAYS)
    day_before = forecast_season(games, season, DAY_BEFORE_DAYS)

    return {
        "source": source,
        "replay_game_id": pick_replay_game(season_games, week_before, replay),
        "games": [
            {
                "id": game.date,
                "start_at": f"{game.date}T{game.start_time}:00+09:00",
                "end_at": f"{game.date}T{game.end_time}:00+09:00",
                "home": game.home,
                "away": game.away,
                "week_before": _forecast_dict(week_before[game.date]),
                "day_before": _forecast_dict(day_before[game.date]),
            }
            for game in season_games.itertuples()
        ],
    }


def write_json(path: Path, value) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(value, ensure_ascii=False, indent=2) + "\n"
    path.write_text(text, encoding="utf-8", newline="\n")


def main() -> None:
    parser = argparse.ArgumentParser(description="AI 파트가 넘기는 파일을 만든다")
    parser.add_argument("--sample", action="store_true", help="샘플 경기로 games.json만 만든다")
    parser.add_argument("--input", type=Path, default=GAMES_CSV, help="경기 기록 CSV")
    parser.add_argument("--population", type=Path, help="생활인구 구역 집계 JSON(저장소 밖)")
    parser.add_argument("--data-dir", type=Path, default=DATA_DIR)
    args = parser.parse_args()

    if args.sample:
        result = build(make_sample_games(), source="sample")
        write_json(args.data_dir / "games.json", result)
        count, replay = len(result["games"]), result["replay_game_id"]
        print(f"games.json: 샘플 경기 {count}개, 재생 경기 {replay}")
        return

    games = load_games(args.input)
    result = build(games, source="real", replay=REPLAY_GAME)
    write_json(args.data_dir / "games.json", result)
    season_games = games[pd.to_datetime(games["date"]).dt.year == SEASON]
    for name, days in (("일주일 전", WEEK_BEFORE_DAYS), ("전날", DAY_BEFORE_DAYS)):
        scores = evaluate(season_games, forecast_season(games, SEASON, days))
        mae, accuracy = scores["mae"], scores["accuracy"]
        print(f"{name} 예보: 관중 오차 {mae:,}명, 넘침 판정 정확도 {accuracy:.1%}")
    print(f"games.json: 경기 {len(result['games'])}개, 재생 경기 {result['replay_game_id']}")

    write_json(args.data_dir / "shops.json", shops.pick(shops.load_licences(LICENCES)))
    print(f"shops.json: 가게 {shops.SHOP_COUNT}곳")

    if args.population:
        days = population.load_days(args.population)
        game_days = season_games["date"]
        write_json(args.data_dir / "congestion.json", population.congestion(days, game_days))
        flow = population.street_flow(days, season_games)
        write_json(args.data_dir / "street_flow.json", flow)
        print(f"congestion.json: 경기 날 {game_days.nunique()}일")
        print(f"street_flow.json: 달 {len(flow)}개")


if __name__ == "__main__":
    main()
