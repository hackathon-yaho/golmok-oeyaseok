import pandas as pd
import pytest

from golmok_ai import forecast
from golmok_ai.build import GAMES_CSV, REPLAY_GAME, build, load_games, pick_replay_game
from golmok_ai.forecast import (
    SEAT_CAP,
    build_features,
    evaluate,
    forecast_season,
    make_forecast,
)
from golmok_ai.sample import make_sample_games
from golmok_ai.sentences import check, sentence_for, template


@pytest.fixture(scope="module")
def real_games():
    return load_games(GAMES_CSV)


@pytest.mark.parametrize(
    ("attendance", "is_overflow", "overflow"),
    [
        (SEAT_CAP - 1, False, 0),
        (SEAT_CAP, False, 0),
        (SEAT_CAP + 1, True, 1),
        (22_802, True, 4_802),
        (22_801.5, True, 4_802),
    ],
)
def test_넘치는_인원은_좌석_상한을_뺀_값이다(attendance, is_overflow, overflow):
    result = make_forecast(attendance)
    assert (result.is_overflow, result.overflow) == (is_overflow, overflow)


@pytest.mark.parametrize("days_before", [7, 1])
def test_예보는_기준일_뒤의_기록을_쓰지_않는다(real_games, days_before):
    target = "2026-07-31"
    cutoff = (pd.Timestamp(target) - pd.Timedelta(days=days_before)).date().isoformat()

    changed = real_games.copy()
    changed.loc[changed["date"] > cutoff, "attendance"] = 1

    before = forecast_season(real_games, 2026, days_before)[target]
    after = forecast_season(changed, 2026, days_before)[target]
    assert before == after


def test_기준일의_경기까지는_쓰고_그_뒤는_쓰지_않는다(monkeypatch):
    monkeypatch.setattr(forecast, "ROLL_GAMES", 1)
    monkeypatch.setattr(forecast, "LEVEL_GAMES", 1)
    games = pd.DataFrame(
        {
            "date": ["2025-05-01", "2026-05-01", "2026-05-07", "2026-05-08"],
            "home": ["LG", "LG", "LG", "LG"],
            "away": ["KT", "KT", "KT", "KT"],
            "attendance": [9_000, 10_000, 15_000, 20_000],
        }
    )
    features = build_features(games, 2026, days_before=7, prev_season=2025)
    # 5월 8일 경기: 7일 전인 5월 1일 경기까지 쓰고 5월 7일 경기는 쓰지 않는다
    assert features.loc[3, ["level", "recent_mean"]].tolist() == [10_000, 10_000]
    # 5월 1일 경기: 쓸 기록이 없어 지난 시즌 평균을 쓴다
    assert features.loc[1, ["level", "recent_mean", "early"]].tolist() == [9_000, 9_000, True]


def test_2026_시즌_시험_결과가_기록과_같다(real_games):
    """모델이나 자료를 바꾸면 이 값이 바뀐다. 바꿨으면 forecast.py 위의 설명도 함께 고친다."""
    season = real_games[real_games["date"].str.startswith("2026")]
    week = evaluate(season, forecast_season(real_games, 2026, 7))
    day = evaluate(season, forecast_season(real_games, 2026, 1))
    assert (week["games"], week["mae"], week["accuracy"]) == (144, 1_364, 0.91)
    assert (day["games"], day["mae"], day["accuracy"]) == (144, 1_250, 0.938)


def test_실제_자료의_결과에는_시즌의_모든_경기와_두_번의_예보와_문장이_있다(real_games):
    result = build(real_games, source="real", replay=REPLAY_GAME)

    assert result["source"] == "real"
    assert len(result["games"]) == 144
    assert len({game["id"] for game in result["games"]}) == 144
    for game in result["games"]:
        assert game["end_at"] > game["start_at"]
        for kind in ("week_before", "day_before"):
            value = game[kind]
            assert value["overflow"] == max(0, value["attendance"] - SEAT_CAP)
            assert check(value["sentence"], make_forecast(value["attendance"]))


def test_재생_경기는_넘친_금요일_저녁_경기다(real_games):
    result = build(real_games, source="real", replay=REPLAY_GAME)
    replay = next(g for g in result["games"] if g["id"] == result["replay_game_id"])

    assert result["replay_game_id"] == "2026-07-31"
    assert pd.Timestamp(replay["id"]).day_name() == "Friday"
    assert replay["start_at"] == "2026-07-31T18:30:00+09:00"
    # KBO 자료에 없는 종료 시각은 시작 + 3시간 9분으로 채운다
    assert replay["end_at"] == "2026-07-31T21:39:00+09:00"
    assert replay["week_before"]["is_overflow"] and replay["day_before"]["is_overflow"]
    actual = real_games.set_index("date").loc["2026-07-31", "attendance"]
    assert actual > SEAT_CAP


def test_조건에_맞지_않는_재생_경기는_받지_않는다(real_games):
    season = real_games[real_games["date"].str.startswith("2026")]
    week_before = forecast_season(real_games, 2026, 7)
    with pytest.raises(ValueError, match="2026-07-30"):
        pick_replay_game(season, week_before, "2026-07-30")  # 목요일


def test_샘플_자료로도_만든다():
    result = build(make_sample_games(), source="sample")
    replay = next(g for g in result["games"] if g["id"] == result["replay_game_id"])
    assert result["source"] == "sample"
    assert pd.Timestamp(replay["id"]).day_name() == "Friday"
    assert replay["week_before"]["is_overflow"]


def test_열이_빠진_자료는_받지_않는다(tmp_path):
    path = tmp_path / "games.csv"
    path.write_text("date,home\n2026-05-01,LG\n", encoding="utf-8")
    with pytest.raises(ValueError, match="attendance"):
        load_games(path)


@pytest.mark.parametrize(
    "sentence",
    [
        "23,413명이 몰려 5,000명은 표를 구하지 못할 것으로 보여요.",  # 숫자가 다르다
        "23,413명이 몰릴 것으로 보여요.",  # 넘치는 인원이 빠졌다
        "약 2만 명이 몰려 5,413명은 표를 구하지 못해요.",  # 숫자를 말로 바꿨다
        "23,413명이 몰려 5,413명은 표를 못 구해요. 권장 좌석은 451석이에요.",  # 다른 숫자
    ],
)
def test_숫자가_예보와_다른_문장은_쓰지_않는다(sentence):
    value = make_forecast(23_413)
    assert not check(sentence, value)
    assert sentence_for(value, polished=sentence) == template(value)


def test_검사를_통과한_다듬은_문장은_쓴다():
    value = make_forecast(23_413)
    polished = "이날은 23,413명이 몰려요. 5,413명은 표를 못 구할 것 같아요."
    assert sentence_for(value, polished=polished) == polished
    assert template(make_forecast(15_000)) == "15,000명이 올 것으로 보여요. 표가 남을 것 같아요."
