from datetime import datetime, timedelta

import pytest

from app.config import settings
from app.handoff import load_handoff
from app.services.records import (
    Assignment,
    Reservation,
    assignment_status,
    hold_until,
    reservation_status,
)

GAME = load_handoff(settings.data_dir).games.replay_game
START, END = GAME.start_at, GAME.end_at
SECOND = timedelta(seconds=1)
MINUTE = timedelta(minutes=1)


def reservation(**times) -> Reservation:
    return Reservation(
        id="r", code="ABCD", shop_id="s01", nickname="외야지기", party_size=2, seat_size=2, **times
    )


def assignment(**times) -> Assignment:
    return Assignment(
        id="a",
        code="A12",
        shop_id="s01",
        party_size=2,
        created_at=START + 60 * MINUTE,
        hold_until=END + 30 * MINUTE,
        **times,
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


def test_배정은_생기기_전에는_없고_잡아_둔_시간이_지나면_풀린다():
    waiting = assignment()
    assert assignment_status(waiting, waiting.created_at - SECOND) is None
    assert assignment_status(waiting, waiting.created_at) == "assigned"
    assert assignment_status(waiting, waiting.hold_until) == "assigned"
    assert assignment_status(waiting, waiting.hold_until + SECOND) == "released"


@pytest.mark.parametrize(
    ("times", "status"),
    [
        ({"seated_at": START + 70 * MINUTE}, "seated"),
        ({"seated_at": START + 70 * MINUTE, "paid_at": END}, "paid"),
        ({"released_at": START + 70 * MINUTE}, "released"),
    ],
)
def test_배정에_일어난_일(times, status):
    assert assignment_status(assignment(**times), END + 60 * MINUTE) == status


@pytest.mark.parametrize(
    ("end", "until"),
    [
        ("2026-04-03T21:30:00+09:00", "2026-04-03T22:00:00+09:00"),
        ("2026-04-03T22:50:00+09:00", "2026-04-03T23:00:00+09:00"),
    ],
)
def test_자리는_종료_뒤_30분과_23시_가운데_이른_쪽까지_잡아_둔다(end, until):
    game = GAME.model_copy(update={"end_at": datetime.fromisoformat(end)})
    assert hold_until(game) == datetime.fromisoformat(until)
