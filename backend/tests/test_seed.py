from collections import Counter

from app.config import settings
from app.handoff import load_handoff
from app.services.records import assignment_status, reservation_status
from app.services.seed import first_state
from app.services.shops import open_shops

DATA = load_handoff(settings.data_dir)
GAME = DATA.games.replay_game
SHOPS = open_shops(DATA.shops)
STATE = first_state(SHOPS, GAME)


def people(records) -> int:
    return sum(record.party_size for record in records)


def test_가게의_좌석과_구역():
    assert [shop.max_people for shop in SHOPS[:5]] == [22, 24, 28, 36, 28]
    assert sum(shop.max_people for shop in SHOPS) == 552
    assert [shop.side for shop in SHOPS[:3]] == ["home", "away", "home"]


def test_미리_넣는_기록의_수():
    assert (len(STATE.reservations), people(STATE.reservations)) == (74, 244)
    assert (len(STATE.assignments), people(STATE.assignments)) == (22, 71)
    offered = sum(size * count for seats in STATE.offers.values() for size, count in seats.items())
    assert offered == 376


def test_앞의_네_가게는_비어_있다():
    empty = {shop.id for shop in SHOPS[:4]}
    used = {record.shop_id for record in [*STATE.reservations, *STATE.assignments]}
    assert used == set(STATE.offers) == set(STATE.vacancy)
    assert used == {shop.id for shop in SHOPS} - empty


def test_예약은_내놓은_좌석_안에_들고_내놓은_좌석은_가게_안에_든다():
    taken = Counter((record.shop_id, record.seat_size) for record in STATE.reservations)
    for shop in SHOPS[4:]:
        for size, offered in STATE.offers[shop.id].items():
            assert taken[shop.id, size] <= offered <= shop.seats[size]
    assert all(record.party_size <= record.seat_size for record in STATE.reservations)


def test_두_번_만들어도_같고_코드가_겹치지_않는다():
    assert first_state(SHOPS, GAME) == STATE
    records = [*STATE.reservations, *STATE.assignments]
    assert len({record.code for record in records}) == len(records)
    assert len({record.id for record in records}) == len(records)


def test_장면마다_보이는_기록이_다르다(scene_times):
    def count(now):
        return (
            Counter(reservation_status(record, GAME, now).value for record in STATE.reservations),
            Counter(
                status.value
                for record in STATE.assignments
                if (status := assignment_status(record, now))
            ),
        )

    reserved, assigned = count(scene_times["day_before"])
    assert reserved == {"reserved": 74} and assigned == {}

    reserved, assigned = count(scene_times["entry"])
    assert reserved == {"reserved": 58, "seated": 16} and assigned == {}

    reserved, assigned = count(scene_times["in_game"])
    assert reserved["paid"] > 0 and reserved["seated"] > 0 and reserved["reserved"] == 7
    assert assigned == {"assigned": 3, "seated": 19}

    reserved, assigned = count(scene_times["next_day"])
    assert reserved == {"paid": 67, "no_show": 7}
    assert assigned == {"paid": 19, "released": 3}
