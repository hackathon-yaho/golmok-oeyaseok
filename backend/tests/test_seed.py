from collections import Counter

from helpers import TEST_DATA_DIR

from app.handoff import load_handoff
from app.services.records import reservation_status
from app.services.seed import first_state, other_records
from app.services.shops import open_shops

DATA = load_handoff(TEST_DATA_DIR)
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
    offered = sum(size * count for seats in STATE.offers.values() for size, count in seats.items())
    assert offered == 358


def test_앞의_네_가게는_비어_있다():
    empty = {shop.id for shop in SHOPS[:4]}
    used = {record.shop_id for record in STATE.reservations}
    assert used == set(STATE.offers)
    assert used == {shop.id for shop in SHOPS} - empty


def test_예약은_내놓은_좌석_안에_들고_내놓은_좌석은_가게_안에_든다():
    taken = Counter((record.shop_id, record.seat_size) for record in STATE.reservations)
    for shop in SHOPS[4:]:
        for size, offered in STATE.offers[shop.id].items():
            assert taken[shop.id, size] <= offered <= shop.seats[size]
    assert all(record.party_size <= record.seat_size for record in STATE.reservations)


def test_두_번_만들어도_같고_코드가_겹치지_않는다():
    assert first_state(SHOPS, GAME) == STATE
    records = STATE.reservations
    assert len({record.code for record in records}) == len(records)
    assert len({record.id for record in records}) == len(records)


def test_번호는_가게마다_1번부터_차례로_받는다():
    for shop in SHOPS:
        numbers = [record.number for record in STATE.reservations if record.shop_id == shop.id]
        assert numbers == list(range(1, len(numbers) + 1))


def test_다른_경기는_같은_자리에서_예약을_뒤에서_0개에서_2개까지_덜어_경기마다_다르다():
    def shape(records):
        return [(item.shop_id, item.number, item.seat_size) for item in records.reservations]

    full = shape(STATE)
    shapes = []
    for game in DATA.games.games:
        records = other_records(SHOPS, game)
        assert records == other_records(SHOPS, game)  # 시연마다 같다
        assert records.offers == STATE.offers
        shapes.append(shape(records))
        for shop in SHOPS:
            mine = [item for item in shapes[-1] if item[0] == shop.id]
            whole = [item for item in full if item[0] == shop.id]
            assert mine == whole[: len(mine)] and len(whole) - len(mine) <= 2
    assert len({tuple(item) for item in shapes}) == len(shapes)


def test_다른_경기의_기록에는_그_경기가_적히고_id가_겹치지_않는다():
    games = [game for game in DATA.games.games if game.id != GAME.id][:5]
    records = [item for game in games for item in other_records(SHOPS, game).reservations]
    assert {item.game_id for item in records} == {game.id for game in games}
    assert {item.game_id for item in STATE.reservations} == {None}
    assert len({item.id for item in [*records, *STATE.reservations]}) == len(records) + 74
    seated = [item.seated_at.date() for item in records if item.seated_at]
    assert {str(day) for day in seated} == {game.id for game in games}


def test_장면마다_보이는_기록이_다르다(scene_times):
    def count(now):
        return Counter(reservation_status(record, now).value for record in STATE.reservations)

    assert count(scene_times["day_before"]) == {"reserved": 74}
    assert count(scene_times["entry"]) == {"reserved": 58, "seated": 16}

    reserved = count(scene_times["in_game"])
    assert reserved["paid"] > 0 and reserved["seated"] > 0 and reserved["reserved"] == 7

    assert count(scene_times["next_day"]) == {
        "paid": 67,
        "reserved": 7,
    }  # 오지 않은 손님도 사장님이 누르기 전에는 예약됨
