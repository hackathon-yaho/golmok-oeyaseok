import pandas as pd
import pytest

from golmok_ai.build import build, load_games
from golmok_ai.forecast import SEAT_CAP, build_features, forecast_season, make_forecast
from golmok_ai.sample import make_sample_games


@pytest.mark.parametrize(
    ("attendance", "is_overflow", "overflow"),
    [
        (SEAT_CAP - 1, False, 0),
        (SEAT_CAP, False, 0),
        (SEAT_CAP + 1, True, 1),
        (22_802, True, 4_802),
    ],
)
def test_넘치는_인원은_좌석_상한을_뺀_값이다(attendance, is_overflow, overflow):
    forecast = make_forecast(attendance)
    assert (forecast.is_overflow, forecast.overflow) == (is_overflow, overflow)


def test_일주일_전_예보는_그_뒤의_기록을_쓰지_않는다():
    games = make_sample_games()
    target = games[games["date"] >= "2026-06-01"].iloc[0]["date"]
    cutoff = (pd.Timestamp(target) - pd.Timedelta(days=7)).date().isoformat()

    changed = games.copy()
    changed.loc[changed["date"] > cutoff, "attendance"] = 1

    before = forecast_season(games, 2026, days_before=7)[target]
    after = forecast_season(changed, 2026, days_before=7)[target]
    assert before == after


def test_기준일의_경기까지는_쓴다():
    games = pd.DataFrame({"date": ["2026-05-01", "2026-05-08"], "attendance": [10_000, 20_000]})
    assert build_features(games, days_before=7).loc[1, "recent_mean"] == 10_000


def test_결과에는_시즌의_모든_경기와_두_번의_예보가_있다():
    games = make_sample_games()
    result = build(games, source="sample")

    assert len(result["games"]) == games["date"].str.startswith("2026").sum()
    assert all(game["week_before"] and game["day_before"] for game in result["games"])


def test_재생_경기는_넘친_금요일_경기다():
    result = build(make_sample_games(), source="sample")
    replay = next(g for g in result["games"] if g["id"] == result["replay_game_id"])

    assert pd.Timestamp(replay["id"]).day_name() == "Friday"
    assert replay["week_before"]["is_overflow"]


def test_열이_빠진_자료는_받지_않는다(tmp_path):
    path = tmp_path / "games.csv"
    path.write_text("date,home\n2026-05-01,홈A\n", encoding="utf-8")
    with pytest.raises(ValueError, match="attendance"):
        load_games(path)
