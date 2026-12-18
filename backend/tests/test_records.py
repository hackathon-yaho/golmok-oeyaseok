from datetime import timedelta

import pytest
from helpers import TEST_DATA_DIR

from app.handoff import load_handoff
from app.services.records import Reservation, arrive_by, reservation_status

GAME = load_handoff(TEST_DATA_DIR).games.replay_game
START, END = GAME.start_at, GAME.end_at
SECOND = timedelta(seconds=1)
MINUTE = timedelta(minutes=1)


def reservation(**times) -> Reservation:
    return Reservation(
        id="r", code="ABCD", number=1, shop_id="s01", party_size=2, seat_size=2, **times
    )


def test_입장_확인이_없어도_사장님이_누르기_전에는_계속_예약됨이다():
    waiting = reservation()
    for now in (START, END, END + SECOND, END + timedelta(days=1)):
        assert reservation_status(waiting, now) == "reserved"


@pytest.mark.parametrize(
    ("reserved", "expected"),
    [
        ("18:00", "18:30"),  # 경기 시작과 같다
        ("18:01", "18:31"),
        ("18:29", "18:59"),
        ("18:31", "19:01"),
    ],
)
def test_입장해야_하는_때는_경기_시작과_예약한_때_30분_뒤_가운데_늦은_쪽이다(reserved, expected):
    hour, minute = map(int, reserved.split(":"))
    assert arrive_by(GAME, START.replace(hour=hour, minute=minute)).strftime("%H:%M") == expected


def test_일주일_전에_예약해도_경기_시작이_입장해야_하는_때다():
    assert arrive_by(GAME, START - timedelta(days=7)) == START


def test_예약한_때가_없는_옛_기록도_읽히고_경기_시작이_입장해야_하는_때다():
    old = Reservation.model_validate(
        {"id": "r", "code": "ABCD", "number": 1, "shop_id": "s01", "party_size": 2, "seat_size": 2}
    )
    assert old.reserved_at is None
    assert arrive_by(GAME, old.reserved_at) == START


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
    assert reservation_status(done, START + 5 * MINUTE) == status
    assert reservation_status(done, START - MINUTE) == "reserved"


def test_취소는_시각과_상관없이_취소다():
    canceled = reservation(canceled_at=START)
    assert reservation_status(canceled, START - MINUTE) == "canceled"
