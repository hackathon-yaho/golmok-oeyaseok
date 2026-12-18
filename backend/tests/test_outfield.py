"""따라 해 보기 1, 2단계: 사장님이 자리를 내놓고 팬이 예약한다."""

import json
from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
from datetime import timedelta

import pytest
from helpers import (
    DATA,
    GAME,
    OTHER_GAME,
    REPLAY,
    TEST_DATA_DIR,
    device_in,
    move,
    offer,
    refused,
    reserve,
)

from app.handoff import CongestionPoint
from app.services.forecast import shop_recommended_seats
from app.services.outfield import is_open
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


def test_한번_연_외야석은_전날_예보가_바뀌어도_닫지_않는다():
    calm = GAME.day_before.model_copy(update={"is_overflow": False, "overflow": 0})
    game = GAME.model_copy(update={"day_before": calm})
    games = DATA.games.model_copy(
        update={"games": [game if item.id == game.id else item for item in DATA.games.games]}
    )
    assert is_open(game, games, game.start_at - timedelta(days=1))
    assert is_open(game, games, game.start_at - timedelta(days=7))
    assert not is_open(game, games, game.start_at - timedelta(days=8))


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
    assert client.get("/api/shops/s01/offers").json() == [body]


def test_다_찬_가게는_내놓은_좌석이_그대로고_남은_좌석만_0이다(client):
    offer(client, 1, 0, 0)
    reserve(client)
    assert offered_seats(client) == [1, 0, 0]
    assert open_seats(client) == [0, 0, 0]


def test_내놓지_않은_가게는_내놓은_좌석도_남은_좌석도_0이다(client):
    offer(client, 1, 0, 0)
    assert offered_seats(client, "s02") == [0, 0, 0]
    assert open_seats(client, "s02") == [0, 0, 0]


def test_다른_경기는_내놓은_좌석이_모두_0이다(client):
    offer(client, 1, 0, 0)
    assert offered_seats(client, game=OTHER_GAME) == [0, 0, 0]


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
    [("week_before", True), ("entry", True), ("in_game", True), ("next_day", False)],
)
def test_자리는_일주일_전부터_경기가_끝날_때까지_내놓는다(client, scene, is_allowed):
    move(client, scene)
    assert len(client.get("/api/shops/s01/offers").json()) == (1 if is_allowed else 0)
    response = offer(client, 1, 0, 0)
    if is_allowed:
        assert response.status_code == 200
    else:
        refused(response, 409, "지금은 자리를 내놓을 수 없는 경기입니다.")


def test_재생_경기가_아니면_자리를_내놓을_수_없다(client):
    refused(
        offer(client, 1, 0, 0, game=OTHER_GAME), 409, "지금은 자리를 내놓을 수 없는 경기입니다."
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
    assert body["is_paused"] is False
    assert body["party_size"] == {"min": 2, "max": 6}
    assert all(shop["can_reserve"] is None for shop in body["shops"].values())


def test_재생_경기가_아니면_예약을_받지_않는다(client):
    body = board(client, 2, game=OTHER_GAME)
    assert body["is_accepting"] is False
    assert all(seat["count"] == 0 for s in body["shops"].values() for seat in s["open_seats"])
    refused(reserve(client, shop="s09", game=OTHER_GAME), 409, "이 경기는 예약을 받지 않습니다.")


def test_경기가_시작한_뒤에도_끝날_때까지_예약을_받는다(client):
    for scene in ("entry", "in_game"):
        move(client, scene)
        assert board(client)["is_accepting"] is True
    assert reserve(client, shop="s09").status_code == 200
    move(client, "next_day")
    assert board(client)["is_accepting"] is False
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


def test_경기_중에도_예약하고_취소한다(client):
    offer(client, 1, 0, 0)
    move(client, "in_game")
    made = reserve(client).json()
    assert open_seats(client) == [0, 0, 0]
    assert cancel(client, made).json()["status"] == "canceled"
    assert open_seats(client) == [1, 0, 0]


def test_경기가_끝나면_노쇼가_되어_취소할_수_없다(client):
    offer(client, 1, 0, 0)
    made = reserve(client).json()
    move(client, "next_day")
    now = client.get("/api/reservations").json()["reservations"][0]
    assert (now["status"], now["can_cancel"]) == ("no_show", False)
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


def test_노쇼가_된_뒤에는_또_예약할_수_있고_그_좌석을_다른_기기가_예약한다(client, other_device):
    offer(client, 1, 0, 0)
    move(client, "in_game")
    first = reserve(client).json()
    refused(reserve(other_device), 409, "방금 자리가 찼습니다. 다른 가게를 골라 주세요.")
    assert no_show(client, first).json()["status"] == "no_show"
    assert reserve(other_device).status_code == 200
    assert reserve(client, shop="s09").status_code == 200


def test_경기가_끝나_노쇼가_된_예약은_다시_예약을_막지_않는다(client):
    offer(client, 1, 0, 0)
    reserve(client)
    move(client, "next_day")
    assert board(client)["is_reserved"] is False


def test_경기가_시작한_뒤_붐비면_예약을_멈춘다(app, client):
    offer(client, 1, 0, 0)
    crowded(app, "붐빔")
    move(client, "entry")  # 시작하기 30분 전에는 멈추지 않는다
    assert board(client)["is_paused"] is False
    move(client, "in_game")
    body = board(client, 2)
    assert (body["is_paused"], body["is_accepting"]) == (True, False)
    assert all(shop["can_reserve"] is None for shop in body["shops"].values())
    refused(reserve(client), 409, "역이 붐벼 잠시 예약을 받지 않습니다.")
    assert open_seats(client) == [1, 0, 0]


def test_붐빔이_시작_뒤에_나오면_그_전에는_멈추지_않는다(app, client):
    offer(client, 2, 0, 0)
    crowded(app, "붐빔", hour=GAME.start_at.hour - 1)  # 경기가 시작하기 전의 값이다
    move(client, "entry")
    assert board(client)["is_paused"] is False
    assert reserve(client).status_code == 200


def test_붐빔이_아니면_경기_중에도_멈추지_않는다(app, client):
    crowded(app, "약간 붐빔")
    move(client, "in_game")
    assert board(client)["is_paused"] is False
    assert reserve(client, shop="s09").status_code == 200


def test_경기가_아닌_때의_멈춤은_받지_않는_거절이_먼저다(app, client):
    crowded(app, "붐빔")
    move(client, "next_day")
    body = board(client)
    assert (body["is_paused"], body["is_accepting"]) == (False, False)
    refused(reserve(client, shop="s09"), 409, "이 경기는 예약을 받지 않습니다.")


def test_혼잡_자료가_비어도_예약한다(app, client):
    app.state.data = replace(app.state.data, congestion=[])
    move(client, "in_game")
    assert reserve(client, shop="s09").status_code == 200


def test_멈춤은_이미_입장하지_않은_예약보다_먼저_거절한다(app, client):
    offer(client, 2, 0, 0)
    reserve(client)
    crowded(app, "붐빔")
    move(client, "in_game")
    refused(reserve(client), 409, "역이 붐벼 잠시 예약을 받지 않습니다.")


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


def test_예약은_경기가_끝나는_그_시각까지_받는다(app, client, scene_times):
    now = scene_times["in_game"]
    for end, expected in ((now - timedelta(seconds=1), 409), (now, 200)):
        late = GAME.model_copy(update={"end_at": end})
        games = [late if item.id == REPLAY else item for item in DATA.games.games]
        app.state.data = replace(
            app.state.data, games=DATA.games.model_copy(update={"games": games})
        )
        move(client, "in_game")
        assert reserve(client, shop="s09").status_code == expected
