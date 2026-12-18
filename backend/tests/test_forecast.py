from datetime import timedelta

import pytest

from app.config import settings
from app.handoff import load_game_data
from app.services.forecast import listed_games, recommended_seats, released_forecast

DATA = load_game_data(settings.games_path)
GAME = DATA.replay_game


@pytest.mark.parametrize(("overflow", "seats"), [(0, 0), (4_802, 400)])
def test_골목_전체_권장_좌석_수(overflow, seats):
    assert recommended_seats(overflow) == seats


def test_나온_예보만_보인다():
    week_before = GAME.start_at - timedelta(days=7)
    day_before = GAME.start_at - timedelta(days=1)

    assert released_forecast(GAME, week_before - timedelta(minutes=1)) is None
    assert released_forecast(GAME, week_before) is GAME.week_before
    assert released_forecast(GAME, day_before) is GAME.day_before


def test_시작한_경기는_그날이_지날_때까지_목록에_있다():
    during = GAME.start_at + timedelta(hours=2)
    next_day = during.replace(hour=0, minute=0) + timedelta(days=1)

    assert GAME in listed_games(DATA.games, during)
    assert GAME not in listed_games(DATA.games, next_day)
