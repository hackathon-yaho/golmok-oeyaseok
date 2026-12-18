"""따라 해 보기 1, 2단계: 사장님이 자리를 내놓고 팬이 예약한다."""

import json
from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
from datetime import datetime, timedelta

import pytest
from helpers import (
    CLOSED_GAME,
    DATA,
    GAME,
    REPLAY,
    TEST_DATA_DIR,
    device_in,
    move,
    offer,
    refused,
    reserve,
)

from app import rules
from app.handoff import CongestionPoint
from app.services.forecast import shop_recommended_seats
from app.services.outfield import is_accepting, is_open
from app.services.records import Reservation
from app.services.shops import open_shops


def cancel(client, reservation):
    return client.post(f"/api/reservations/{reservation['id']}/cancel")


def crowded(app, level, hour=None):
    """경기가 시작할 때부터 잠실새내역이 `level`이다."""
    start = GAME.start_at if hour is None else GAME.start_at.replace(hour=hour)
    point = CongestionPoint(place="잠실새내역", at=start, level=level)
    app.state.data = replace(app.state.data, congestion=[point])


def check_in(client, reservation, shop="s01"):
    return client.post(f"/api/shops/{shop}/reservations/check-in", json={"id": reservation["id"]})


def no_show(client, reservation, shop="s01"):
    return client.post(f"/api/shops/{shop}/reservations/{reservation['id']}/no-show")


def board(client, party_size=None, game=REPLAY):
    params = {"party_size": party_size} if party_size else {}
    response = client.get(f"/api/games/{game}/shops", params=params)
    assert response.status_code == 200
    body = response.json()
    body["shops"] = {shop["id"]: shop for shop in body["shops"]}
    return body


def offer_games(client, shop="s01"):
    return [item["game"]["id"] for item in client.get(f"/api/shops/{shop}/offers").json()]


def open_seats(client, shop="s01"):
    return [seat["count"] for seat in board(client)["shops"][shop]["open_seats"]]


def offered_seats(client, shop="s01", game=REPLAY):
    return [seat["count"] for seat in board(client, game=game)["shops"][shop]["offered_seats"]]


@pytest.fixture
def other_device(app, client):
    return device_in(app, client)


# ---- 예보와 권장 좌석 ----


def test_골목_권장_좌석을_가게의_최대_좌석에_비례해_나누고_끝수는_버린다():
    shops = open_shops(DATA.shops)
    shares = [shop_recommended_seats(400, shop, shops) for shop in shops]
    assert shares[:5] == [15, 17, 20, 26, 20]
    assert all(share <= shop.max_people for share, shop in zip(shares, shops, strict=True))


def test_사장님_예보는_장면에_맞는_예보와_이_가게의_몫을_보인다(client):
    def replay_forecast():
        games = client.get("/api/shops/s01/forecasts").json()
        assert all(game["forecast"] for game in games)
        return next(game for game in games if game["is_replay"])["forecast"]

    week = replay_forecast()
    assert week["overflow"] == GAME.week_before.overflow
    assert (week["recommended_seats"], week["shop_recommended_seats"]) == (205, 8)
    move(client, "day_before")
    assert replay_forecast()["overflow"] == GAME.day_before.overflow


def test_외야석은_예보와_시작_시각을_보지_않고_시작_일주일_전부터_연다():
    calm = GAME.day_before.model_copy(update={"is_overflow": False, "overflow": 0})
    day_game = GAME.model_copy(
        update={
            "week_before": calm,
            "day_before": calm,
            "start_at": GAME.start_at.replace(hour=14),
        }
    )
    for game in (GAME, day_game):
        week_before = game.start_at - timedelta(days=7)
        assert is_open(game, week_before) and is_accepting(game, week_before)
        assert not is_open(game, week_before - timedelta(seconds=1))
        assert is_accepting(game, game.start_at - timedelta(seconds=1))
        assert is_open(game, game.start_at) and not is_accepting(game, game.start_at)


# ---- 자리 내놓기 ----


def test_내놓은_자리가_팬의_가게_목록에_보인다(client):
    assert open_seats(client) == [0, 0, 0]

    body = offer(client, 2, 2, 1).json()

    assert body["capacity"] == 18
    assert body["recommended_seats"] == 8
    assert body["seats"] == [
        {"size": 2, "count": 2, "reserved": 0},
        {"size": 4, "count": 2, "reserved": 0},
        {"size": 6, "count": 1, "reserved": 0},
    ]
    assert open_seats(client) == [2, 2, 1]
    assert client.get("/api/shops/s01/offers").json()[0] == body


def test_다_찬_가게는_내놓은_좌석이_그대로고_남은_좌석만_0이다(client):
    offer(client, 1, 0, 0)
    reserve(client)
    assert offered_seats(client) == [1, 0, 0]
    assert open_seats(client) == [0, 0, 0]


def test_내놓지_않은_가게는_내놓은_좌석도_남은_좌석도_0이다(client):
    offer(client, 1, 0, 0)
    assert offered_seats(client, "s02") == [0, 0, 0]
    assert open_seats(client, "s02") == [0, 0, 0]


def test_열리지_않은_경기는_미리_넣은_가게도_내놓은_좌석이_모두_0이다(client):
    assert sum(offered_seats(client, "s05")) > 0
    assert offered_seats(client, "s05", game=CLOSED_GAME) == [0, 0, 0]


def test_최소_주문_금액은_보내도_쓰지_않는다(client):
    body = offer(client, 1, 0, 0, min_order=20_000).json()
    assert not any("min_order" in key for key in body)


def test_예약된_좌석보다_적게_줄일_수_없다(client):
    offer(client, 2, 0, 0)
    reserve(client)
    refused(offer(client, 0, 1, 0), 409, "이미 예약된 좌석보다 적게 줄일 수 없습니다.")
    assert offer(client, 1, 1, 0).status_code == 200


def test_가게에_앉을_수_있는_인원보다_많이_내놓을_수_없다(client):
    assert offer(client, 2, 3, 1).json()["capacity"] == 22
    refused(offer(client, 3, 3, 1), 409, "가게에 앉을 수 있는 인원보다 많습니다.")
    assert client.get("/api/shops/s01/offers").json()[0]["capacity"] == 22


@pytest.mark.parametrize(
    ("scene", "is_allowed"),
    [("week_before", True), ("entry", True), ("in_game", False), ("next_day", False)],
)
def test_자리는_일주일_전부터_경기가_시작하기_전까지_내놓는다(client, scene, is_allowed):
    move(client, scene)
    assert (REPLAY in offer_games(client)) is is_allowed
    response = offer(client, 1, 0, 0)
    if is_allowed:
        assert response.status_code == 200
    else:
        refused(response, 409, "지금은 자리를 내놓을 수 없는 경기입니다.")


def test_열리지_않은_경기에는_자리를_내놓을_수_없다(client):
    refused(
        offer(client, 1, 0, 0, game=CLOSED_GAME), 409, "지금은 자리를 내놓을 수 없는 경기입니다."
    )


@pytest.mark.parametrize(
    "seats",
    [
        [{"size": 3, "count": 1}],
        [{"size": 2, "count": -1}],
        [{"size": 2, "count": 1}, {"size": 2, "count": 2}],
    ],
)
def test_틀린_좌석은_받지_않는다(client, seats):
    response = client.put(f"/api/shops/s01/offers/{REPLAY}", json={"seats": seats})
    refused(response, 422, "입력한 내용을 확인해 주세요.")


# ---- 가게 고르기 ----


def test_가게_목록은_모두_자료의_값_그대로다(client):
    source = json.loads((TEST_DATA_DIR / "shops.json").read_text(encoding="utf-8"))
    shops = board(client)["shops"].values()
    assert [{key: shop[key] for key in source[0]} for shop in shops] == source


def test_사장님이_아무것도_하지_않아도_예약할_가게가_있다(client):
    for party_size in range(2, 7):
        shops = board(client, party_size)["shops"].values()
        sides = [shop["side"] for shop in shops if shop["can_reserve"]]
        assert sides.count("home") >= 3 and sides.count("away") >= 3


def test_일행_수를_보내지_않으면_예약할_수_있는지_비워_둔다(client):
    body = board(client)
    assert body["is_accepting"] is True and body["is_reserved"] is False
    assert datetime.fromisoformat(body["arrive_by"]) == GAME.start_at
    assert body["party_size"] == {"min": 2, "max": 6}
    assert all(shop["can_reserve"] is None for shop in body["shops"].values())


def test_열리지_않은_경기는_예약을_받지_않는다(client):
    body = board(client, 2, game=CLOSED_GAME)
    assert body["is_accepting"] is False and body["arrive_by"] is None
    assert all(seat["count"] == 0 for s in body["shops"].values() for seat in s["open_seats"])
    refused(reserve(client, shop="s09", game=CLOSED_GAME), 409, "이 경기는 예약을 받지 않습니다.")


def test_예약은_경기가_시작하기_전까지만_받는다(client):
    move(client, "entry")
    body = board(client, 2)
    assert (
        body["is_accepting"] is True and datetime.fromisoformat(body["arrive_by"]) == GAME.start_at
    )
    assert reserve(client, shop="s09").status_code == 200
    for scene in ("in_game", "next_day"):
        move(client, scene)
        body = board(client, 2)
        assert (body["is_accepting"], body["arrive_by"]) == (False, None)
        assert all(shop["can_reserve"] is None for shop in body["shops"].values())
        refused(reserve(client, shop="s09"), 409, "이 경기는 예약을 받지 않습니다.")


# ---- 예약 ----


def test_예약하면_코드와_QR을_받고_내_예약에_보인다(client):
    mine = client.get("/api/reservations").json()
    assert mine["reservations"] == []
    assert mine["penalty"] == {
        "no_show_count": 0,
        "is_warned": False,
        "suspended_until": None,
        "suspension_count": 2,
        "suspension_days": 30,
    }
    offer(client, 2, 2, 1)

    made = reserve(client, 3, nickname="직관러").json()

    assert (made["status"], made["number"]) == ("reserved", 1)
    assert "nickname" not in made
    assert (made["party_size"], made["seat_size"], made["can_cancel"]) == (3, 4, True)
    assert made["shop"]["id"] == "s01" and made["game"]["id"] == REPLAY
    assert len(made["code"]) == 4
    assert made["qr_value"] == f"golmok:{client.cookies['golmok_demo']}:{made['code']}"
    assert client.get("/api/reservations").json()["reservations"] == [made]


def test_들어갈_수_있는_가장_작은_빈_좌석을_잡는다(client, app):
    offer(client, 1, 1, 1)
    assert reserve(device_in(app, client), 2).json()["seat_size"] == 2
    assert reserve(device_in(app, client), 2).json()["seat_size"] == 4
    assert reserve(device_in(app, client), 3).json()["seat_size"] == 6
    refused(
        reserve(device_in(app, client), 2), 409, "방금 자리가 찼습니다. 다른 가게를 골라 주세요."
    )


def test_입장하지_않은_예약은_한_기기에_하나만_받고_취소하면_다시_된다(client, other_device):
    offer(client, 3, 0, 0)
    made = reserve(client).json()
    assert board(client)["is_reserved"] is True
    refused(reserve(client, shop="s09"), 409, "아직 입장하지 않은 예약이 있습니다.")

    assert board(other_device)["is_reserved"] is False
    assert reserve(other_device).status_code == 200

    assert cancel(client, made).json()["status"] == "canceled"
    assert board(client)["is_reserved"] is False
    assert reserve(client).status_code == 200


def test_마지막_좌석은_동시에_예약해도_하나만_된다(client, app):
    offer(client, 1, 0, 0)
    devices = [device_in(app, client) for _ in range(10)]

    with ThreadPoolExecutor(10) as pool:
        codes = [response.status_code for response in pool.map(reserve, devices)]

    assert sorted(codes) == [200] + [409] * 9
    assert open_seats(client) == [0, 0, 0]


def test_팬이_고른_좌석_종류를_잡는다(client):
    offer(client, 1, 1, 0)
    assert reserve(client, 2, seat_size=4).json()["seat_size"] == 4
    assert open_seats(client) == [1, 0, 0]


def test_2명이_2인석을_고르면_된다(client):
    offer(client, 1, 1, 0)
    assert reserve(client, 2, seat_size=2).json()["seat_size"] == 2


def test_고른_종류가_다_차면_더_큰_자리가_비어도_거절한다(client, app):
    offer(client, 1, 1, 1)
    assert reserve(device_in(app, client), 2, seat_size=2).status_code == 200
    refused(reserve(client, 2, seat_size=2), 409, "방금 자리가 찼습니다. 다른 가게를 골라 주세요.")
    assert open_seats(client) == [0, 1, 1]


def test_일행보다_작은_좌석은_고를_수_없고_기록이_남지_않는다(client):
    offer(client, 1, 1, 1)
    refused(reserve(client, 3, seat_size=2), 409, "일행보다 작은 좌석은 고를 수 없습니다.")
    assert client.get("/api/reservations").json()["reservations"] == []
    assert open_seats(client) == [1, 1, 1]


def test_일행보다_작은_좌석은_자리_없음보다_먼저_거절한다(client):
    offer(client, 0, 1, 0)
    refused(reserve(client, 3, seat_size=2), 409, "일행보다 작은 좌석은 고를 수 없습니다.")


def test_없는_좌석_종류는_받지_않는다(client):
    offer(client, 2, 2, 1)
    refused(reserve(client, 3, seat_size=3), 422, "입력한 내용을 확인해 주세요.")


def test_좌석_종류를_보내지_않으면_가장_작은_좌석을_잡는다(client):
    offer(client, 1, 1, 1)
    assert reserve(client, 2).json()["seat_size"] == 2


def test_마지막_2인석을_고르면_동시에_예약해도_하나만_된다(client, app):
    offer(client, 1, 1, 1)
    devices = [device_in(app, client) for _ in range(10)]

    with ThreadPoolExecutor(10) as pool:
        codes = [r.status_code for r in pool.map(lambda d: reserve(d, 2, seat_size=2), devices)]

    assert sorted(codes) == [200] + [409] * 9
    assert open_seats(client) == [0, 1, 1]


@pytest.mark.parametrize(
    "wrong",
    [
        {"party_size": 1},
        {"party_size": 7},
    ],
)
def test_틀린_예약은_받지_않는다(client, wrong):
    offer(client, 2, 2, 1)
    refused(reserve(client, **wrong), 422, "입력한 내용을 확인해 주세요.")


def test_없는_경기와_가게는_찾을_수_없다(client):
    assert client.get("/api/games/nope/shops").status_code == 404
    assert client.get("/api/shops/nope/offers").status_code == 404
    assert client.get("/api/shops/nope/forecasts").status_code == 404
    refused(reserve(client, shop="nope"), 404, "찾을 수 없습니다.")
    refused(reserve(client, game="nope"), 404, "찾을 수 없습니다.")


# ---- 취소 ----


def test_취소하면_좌석이_다시_빈다(client):
    offer(client, 1, 0, 0)
    made = reserve(client).json()
    assert open_seats(client) == [0, 0, 0]
    canceled = cancel(client, made).json()
    assert canceled["can_cancel"] is False
    assert open_seats(client) == [1, 0, 0]
    refused(cancel(client, made), 409, "취소할 수 없는 예약입니다.")


def test_취소한_예약은_앞_장면으로_돌아가도_취소된_채다(client):
    offer(client, 1, 0, 0)
    made = reserve(client).json()
    move(client, "entry")
    cancel(client, made)
    move(client, "week_before")
    assert client.get("/api/reservations").json()["reservations"][0]["status"] == "canceled"
    assert open_seats(client) == [1, 0, 0]


def test_경기_중에도_이미_한_예약을_취소한다(client):
    offer(client, 1, 0, 0)
    made = reserve(client).json()
    move(client, "in_game")
    assert open_seats(client) == [0, 0, 0]
    assert cancel(client, made).json()["status"] == "canceled"
    assert open_seats(client) == [1, 0, 0]


def test_경기가_끝나면_노쇼를_누르기_전에도_팬은_취소할_수_없다(client):
    offer(client, 1, 0, 0)
    made = reserve(client).json()
    move(client, "next_day")
    now = client.get("/api/reservations").json()["reservations"][0]
    assert (now["status"], now["can_cancel"]) == ("reserved", False)
    refused(cancel(client, made), 409, "취소할 수 없는 예약입니다.")


def test_다른_기기의_예약은_보이지도_취소되지도_않는다(client, other_device):
    offer(client, 1, 0, 0)
    made = reserve(client).json()
    assert other_device.get("/api/reservations").json()["reservations"] == []
    refused(cancel(other_device, made), 404, "찾을 수 없습니다.")


# ---- 경기 중의 예약 ----


def test_입장한_뒤에는_같은_경기를_또_예약할_수_있다(client):
    offer(client, 2, 0, 0)
    first = reserve(client).json()
    move(client, "entry")
    assert check_in(client, first).status_code == 200
    assert board(client)["is_reserved"] is False
    assert reserve(client).status_code == 200
    refused(reserve(client), 409, "아직 입장하지 않은 예약이 있습니다.")


def test_사장님이_노쇼로_처리하면_좌석이_비지만_경기가_시작해_새_예약은_받지_않는다(
    client, other_device
):
    offer(client, 1, 0, 0)
    first = reserve(client).json()
    refused(reserve(other_device), 409, "방금 자리가 찼습니다. 다른 가게를 골라 주세요.")
    move(client, "in_game")
    assert no_show(client, first).json()["status"] == "no_show"
    assert open_seats(client) == [1, 0, 0]
    assert board(client)["is_reserved"] is False
    refused(reserve(other_device), 409, "이 경기는 예약을 받지 않습니다.")


def test_노쇼를_누르지_않은_예약은_경기가_끝난_뒤에도_예약됨이다(client):
    offer(client, 1, 0, 0)
    reserve(client)
    move(client, "next_day")
    assert client.get("/api/reservations").json()["reservations"][0]["status"] == "reserved"
    assert board(client)["is_reserved"] is False  # 끝난 경기의 예약은 새 예약을 막지 않는다
    assert open_seats(client) == [0, 0, 0]


def test_경기_중_붐빔이어도_이미_한_예약의_입장_결제_취소는_된다(app, client, other_device):
    offer(client, 2, 0, 0)
    crowded(app, "붐빔")
    move(client, "entry")  # 붐빔은 예약을 멈추지 않는다
    stay, leave = reserve(client).json(), reserve(other_device).json()
    move(client, "in_game")
    body = board(client)
    assert "is_paused" not in body
    assert check_in(client, stay).json()["status"] == "seated"
    paid = client.post(f"/api/shops/s01/reservations/{stay['id']}/payment", json={"food_amount": 1})
    assert paid.json()["status"] == "paid"
    assert cancel(other_device, leave).json()["status"] == "canceled"


def test_혼잡_자료가_비어도_예약한다(app, client):
    app.state.data = replace(app.state.data, congestion=[])
    move(client, "entry")
    assert reserve(client, shop="s09").status_code == 200


# ---- 번호표 ----


def test_번호는_가게마다_1번부터_들어온_순서이고_취소한_번호는_다시_쓰지_않는다(client, app):
    offer(client, 3, 0, 0)
    offer(client, 3, 0, 0, shop="s02")
    first = reserve(client).json()
    assert reserve(device_in(app, client), shop="s02").json()["number"] == 1
    assert first["number"] == 1
    cancel(client, first)
    second = reserve(client).json()
    third = reserve(device_in(app, client)).json()
    assert (second["number"], third["number"]) == (2, 3)
    assert client.get("/api/reservations").json()["reservations"][1]["number"] == 2


def test_미리_넣은_가게의_새_예약은_이어서_번호를_받는다(client):
    move(client, "entry")
    seeded = len(client.get("/api/shops/s05/today").json()["reservations"])
    assert seeded > 0
    assert reserve(client, shop="s05").json()["number"] == seeded + 1


def test_열_대가_동시에_예약해도_번호가_겹치지_않는다(client, app):
    offer(client, 11, 0, 0)
    devices = [device_in(app, client) for _ in range(10)]
    with ThreadPoolExecutor(10) as pool:
        numbers = [r.json()["number"] for r in pool.map(reserve, devices)]
    assert sorted(numbers) == list(range(1, 11))


def test_닉네임을_보내도_저장하지도_내보내지도_않는다(client):
    offer(client, 1, 0, 0)
    made = reserve(client, nickname="비밀").json()
    mine = client.get("/api/reservations").json()["reservations"][0]
    assert "nickname" not in made and "nickname" not in mine
    move(client, "entry")
    guest = client.get("/api/shops/s01/today").json()["reservations"][0]
    assert "nickname" not in guest
    assert "비밀" not in client.get("/api/shops/s01/today").text


def test_없앤_주소는_찾을_수_없다(client):
    assert client.get("/api/walk-in").status_code == 404
    assert client.post("/api/walk-in", json={}).status_code == 404
    assert client.put("/api/shops/s01/vacancy", json={}).status_code == 404
    assert (
        client.post("/api/shops/s01/assignments/check-in", json={"code": "A12"}).status_code == 404
    )


def test_새_예약과_자리_내놓기는_경기가_시작하는_그_시각부터_거절한다(client, monkeypatch):
    for after, is_ok in ((-timedelta(seconds=1), True), (timedelta(0), False)):
        monkeypatch.setattr(rules, "IN_GAME_AFTER", after)  # 장면의 시각을 시작에 맞춘다
        client.post("/api/demo/reset")
        move(client, "in_game")
        offered = offer(client, 2, 0, 0)
        assert board(client)["is_accepting"] is is_ok
        assert (REPLAY in offer_games(client)) is is_ok
        if is_ok:
            assert offered.status_code == 200 and reserve(client).status_code == 200
        else:
            refused(offered, 409, "지금은 자리를 내놓을 수 없는 경기입니다.")
            refused(reserve(client, shop="s09"), 409, "이 경기는 예약을 받지 않습니다.")


def test_시작_직전에_예약하면_예약한_때_30분_뒤가_입장해야_하는_때다(client, monkeypatch):
    monkeypatch.setattr(rules, "IN_GAME_AFTER", -timedelta(minutes=10))  # 시작 10분 전
    offer(client, 2, 0, 0)
    move(client, "in_game")
    made = reserve(client).json()
    expected = GAME.start_at + timedelta(minutes=20)
    assert datetime.fromisoformat(made["arrive_by"]) == expected
    assert datetime.fromisoformat(board(client)["arrive_by"]) == expected  # 지금 예약하면
    mine = client.get("/api/reservations").json()["reservations"][0]
    assert datetime.fromisoformat(mine["arrive_by"]) == expected


# ---- 응원팀과 매진 ----


def test_보낸_응원팀이_예약과_내_예약에_나온다(client):
    offer(client, 2, 2, 1)
    made = reserve(client, cheering="away").json()
    assert made["cheering"] == "away"
    assert client.get("/api/reservations").json()["reservations"] == [made]
    assert cancel(client, made).json()["cheering"] == "away"


def test_응원팀을_보내지_않으면_null이다(client):
    offer(client, 2, 2, 1)
    assert reserve(client).json()["cheering"] is None


def test_응원팀은_홈과_원정만_받는다(client):
    offer(client, 2, 2, 1)
    assert reserve(client, cheering="draw").status_code == 422
    assert client.get("/api/reservations").json()["reservations"] == []


def test_응원팀이_없는_옛_기록도_읽힌다():
    old = {
        "id": "x",
        "code": "ABCD",
        "number": 1,
        "shop_id": "s01",
        "party_size": 2,
        "seat_size": 2,
    }
    assert Reservation.model_validate(old).cheering is None


def test_처음_시연에는_매진인_가게가_정확히_세_곳이고_남은_가게는_양쪽_구역에_있다(client):
    shops = board(client)["shops"].values()
    total = lambda shop, key: sum(seat["count"] for seat in shop[key])  # noqa: E731
    sold_out = [s for s in shops if total(s, "offered_seats") and not total(s, "open_seats")]
    assert len(sold_out) == 3
    left = {s["side"] for s in shops if total(s, "open_seats")}
    assert left == {"home", "away"}
