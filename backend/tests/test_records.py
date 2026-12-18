from datetime import timedelta

import pytest

from app.config import settings
from app.handoff import load_handoff
from app.services.records import Reservation, reservation_status

GAME = load_handoff(settings.data_dir).games.replay_game
START, END = GAME.start_at, GAME.end_at
SECOND = timedelta(seconds=1)
MINUTE = timedelta(minutes=1)


def reservation(**times) -> Reservation:
    return Reservation(
        id="r", code="ABCD", number=1, shop_id="s01", party_size=2, seat_size=2, **times
    )


def test_입장_확인이_없으면_종료가_지난_때부터_노쇼다():
    waiting = reservation()
    assert reservation_status(waiting, GAME, END) == "reserved"
    assert reservation_status(waiting, GAME, END + SECOND) == "no_show"
    assert reservation_status(waiting, GAME, START) == "reserved"


@pytest.mark.parametrize(
    ("times", "status"),
    [
        ({"seated_at": START}, "seated"),
        ({"seated_at": START, "paid_at": START + MINUTE}, "paid"),
        ({"no_show_at": START}, "no_show"),
    ],
)
def test_일어난_일은_그_시각부터_보인다(times, status):
    done = reservation(**times)
    assert reservation_status(done, GAME, START + 5 * MINUTE) == status
    assert reservation_status(done, GAME, START - MINUTE) == "reserved"


def test_취소는_시각과_상관없이_취소다():
    canceled = reservation(canceled_at=START)
    assert reservation_status(canceled, GAME, START - MINUTE) == "canceled"
