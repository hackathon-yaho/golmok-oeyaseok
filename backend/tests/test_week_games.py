"""일주일 안의 경기를 모두 연다. 재생 경기가 아닌 경기의 자리와 예약은 그 경기에만 남는다."""

import json
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta

import pytest
from helpers import CLOSED_GAME, DATA, REPLAY, device_in, move, offer, refused, reserve
from sqlmodel import Session

from app import rules
from app.models import Demo

GAMES = {game.id: game for game in DATA.games.games}
EARLIER, EVE, LATER, LAST = "2026-04-01", "2026-04-02", "2026-04-04", "2026-04-05"
ACCEPTING = {
    "week_before": [EARLIER, EVE, REPLAY],
    "day_before": [REPLAY, LATER, LAST],  # 그날 경기는 막 시작해 닫혔다
    "entry": [REPLAY, LATER, LAST],
    "in_game": [LATER, LAST],
    "next_day": [LATER, LAST],
}
CLOSED = "이 경기는 예약을 받지 않습니다."
ALREADY = "아직 입장하지 않은 예약이 있습니다."
NOT_NOW = "지금은 확인할 수 없는 손님입니다."


def board(client, game, party_size=None):
    params = {"party_size": party_size} if party_size else {}
    body = client.get(f"/api/games/{game}/shops", params=params).json()
    body["shops"] = {shop["id"]: shop for shop in body["shops"]}
    return body


def seats(client, game, key="open_seats", shop="s01"):
    return [seat["count"] for seat in board(client, game)["shops"][shop][key]]


def mine(client):
    return client.get("/api/reservations").json()["reservations"]


def today(client, shop="s01"):
    return client.get(f"/api/shops/{shop}/today").json()


def check_in(client, shop="s01", **key):
    return client.post(f"/api/shops/{shop}/reservations/check-in", json=key)


def act(client, made, name, shop="s01", **body):
    return client.post(f"/api/shops/{shop}/reservations/{made['id']}/{name}", json=body)


def cancel(client, made):
    return client.post(f"/api/reservations/{made['id']}/cancel")


def stored(app, client):
    with Session(app.state.engine) as session:
        return json.loads(session.get(Demo, client.cookies["golmok_demo"]).state)


# ---- 받는 경기 ----


@pytest.mark.parametrize("scene", ACCEPTING)
def test_경기_목록과_사장님_자리와_예약이_같은_경기를_받는다(client, scene):
    move(client, scene)
    games = client.get("/api/games").json()
    assert [game["id"] for game in games if game["is_open"]] == ACCEPTING[scene]
    offers = [item["game"]["id"] for item in client.get("/api/shops/s01/offers").json()]
    assert sorted(offers) == ACCEPTING[scene]
    for game in (EARLIER, EVE, REPLAY, LATER, LAST, CLOSED_GAME):
        is_accepting = game in ACCEPTING[scene]
        assert board(client, game)["is_accepting"] is is_accepting, game
        offered, made = offer(client, 1, 0, 0, game=game), reserve(client, game=game)
        if is_accepting:
            assert offered.status_code == 200 and made.status_code == 200, game
            cancel(client, made.json())
        else:
            refused(offered, 409, "지금은 자리를 내놓을 수 없는 경기입니다.")
            refused(made, 409, CLOSED)


def test_사장님_자리는_재생_경기가_맨_앞이고_나머지는_날짜_순서다(client):
    def order():
        return [item["game"]["id"] for item in client.get("/api/shops/s01/offers").json()]

    assert order() == [REPLAY, EARLIER, EVE]
    move(client, "entry")
    assert order() == [REPLAY, LATER, LAST]


def test_다른_경기도_일행이_앉을_가게를_고르고_그_경기의_시각까지_입장한다(client):
    body = board(client, EARLIER, party_size=2)
    assert any(shop["can_reserve"] for shop in body["shops"].values())
    assert datetime.fromisoformat(body["arrive_by"]) == GAMES[EARLIER].start_at
    offer(client, 2, 2, 1, game=EARLIER)
    made = reserve(client, 3, game=EARLIER, cheering="away").json()
    assert made["game"]["id"] == EARLIER
    assert (made["number"], made["seat_size"], made["cheering"]) == (1, 4, "away")
    assert datetime.fromisoformat(made["arrive_by"]) == GAMES[EARLIER].start_at
    assert mine(client) == [made]


# ---- 경기마다 따로 ----


def test_경기마다_내놓은_자리와_남은_자리가_따로다(client):
    offer(client, 2, 2, 1, game=EARLIER)
    assert seats(client, EARLIER, "offered_seats") == [2, 2, 1]
    assert seats(client, REPLAY, "offered_seats") == [0, 0, 0]
    assert seats(client, EVE, "offered_seats") == [0, 0, 0]

    offer(client, 1, 0, 0)
    reserve(client, 2, game=EARLIER)
    assert seats(client, EARLIER) == [1, 2, 1]
    assert seats(client, REPLAY) == [1, 0, 0]
    by_game = {item["game"]["id"]: item for item in client.get("/api/shops/s01/offers").json()}
    assert [by_game[game]["seats"][0]["reserved"] for game in (REPLAY, EARLIER)] == [0, 1]
    refused(
        offer(client, 0, 1, 0, game=EARLIER), 409, "이미 예약된 좌석보다 적게 줄일 수 없습니다."
    )
    assert offer(client, 0, 1, 0).status_code == 200


def test_다른_경기의_예약은_재생_경기의_손님_수와_번호와_리포트에_섞이지_않는다(
    app, client, new_visitor
):
    plain = new_visitor()  # 아무것도 하지 않은 시연
    plain.get("/api/demo")
    made = reserve(client, 2, shop="s05", game=EVE).json()
    assert check_in(client, shop="s05", code=made["code"]).json()["status"] == "seated"
    assert board(client, EVE)["shops"]["s05"]["seated"] == 2
    for scene in ("week_before", "entry", "in_game"):
        move(client, scene)
        move(plain, scene)
        assert today(client, "s05") == today(plain, "s05"), scene
        assert board(client, REPLAY) == board(plain, REPLAY), scene
    move(client, "week_before")
    move(plain, "week_before")
    numbers = [
        reserve(device_in(app, visitor), 2, shop="s05").json()["number"]
        for visitor in (client, plain)
    ]
    assert numbers[0] == numbers[1]
    for visitor in (client, plain):
        move(visitor, "next_day")
    assert client.get(f"/api/reports/{REPLAY}").json() == plain.get(f"/api/reports/{REPLAY}").json()


def test_다른_경기의_마지막_좌석도_동시에_예약하면_하나만_된다(app, client):
    offer(client, 1, 0, 0)
    offer(client, 1, 0, 0, game=EARLIER)
    devices = [device_in(app, client) for _ in range(10)]
    with ThreadPoolExecutor(10) as pool:
        codes = [r.status_code for r in pool.map(lambda d: reserve(d, game=EARLIER), devices)]
    assert sorted(codes) == [200] + [409] * 9
    assert (seats(client, EARLIER), seats(client, REPLAY)) == ([0, 0, 0], [1, 0, 0])


def test_한_기기가_여러_경기를_동시에_예약해도_하나만_된다(client):
    with ThreadPoolExecutor(6) as pool:
        games = [EARLIER, EVE, REPLAY] * 2
        codes = [
            r.status_code for r in pool.map(lambda g: reserve(client, shop="s09", game=g), games)
        ]
    assert sorted(codes) == [200] + [409] * 5
    assert len(mine(client)) == 1


# ---- 한 기기에 하나 ----


def test_입장하지_않은_예약은_경기를_통틀어_하나다(client):
    first = reserve(client, shop="s09", game=EARLIER).json()
    for game in (EARLIER, EVE, REPLAY):
        assert board(client, game)["is_reserved"] is True, game
        refused(reserve(client, shop="s10", game=game), 409, ALREADY)
    check_in(client, shop="s09", id=first["id"])  # 입장하면 다음 예약을 할 수 있다
    assert board(client, REPLAY)["is_reserved"] is False
    assert reserve(client, shop="s10").status_code == 200


def test_끝난_경기의_오지_않은_예약은_새_예약을_막지_않는다(client):
    old = reserve(client, shop="s09", game=EARLIER).json()
    move(client, "day_before")
    (shown,) = mine(client)
    assert (shown["status"], shown["can_cancel"]) == ("reserved", False)
    refused(cancel(client, old), 409, "취소할 수 없는 예약입니다.")
    assert board(client, REPLAY)["is_reserved"] is False
    assert reserve(client, shop="s09").status_code == 200
    refused(reserve(client, shop="s09", game=LATER), 409, ALREADY)


def test_내_예약은_장면을_되돌려도_경기와_상관없이_예약한_순서다(client):
    move(client, "entry")
    first = reserve(client, shop="s09", game=LATER).json()
    cancel(client, first)
    second = reserve(client, shop="s09").json()
    cancel(client, second)
    move(client, "week_before")
    third = reserve(client, shop="s09", game=EARLIER).json()
    cancel(client, third)
    fourth = reserve(client, shop="s09").json()
    assert [item["id"] for item in mine(client)] == [
        item["id"] for item in (first, second, third, fourth)
    ]


# ---- 입장 확인, 결제, 노쇼, 취소 ----


@pytest.mark.parametrize("key", ["code", "qr_value", "id"])
def test_다른_경기의_예약도_코드와_QR과_id로_바로_확인한다(client, key):
    made = reserve(client, shop="s09", game=EVE).json()
    refused(
        check_in(client, shop="s10", code=made["code"]),
        404,
        "이 가게의 코드가 아닙니다. 다시 확인해 주세요.",
    )
    body = {"id" if key == "id" else "code": made[key]}
    guest = check_in(client, shop="s09", **body).json()
    assert (guest["id"], guest["status"]) == (made["id"], "seated")
    assert mine(client)[0]["status"] == "seated"


def test_입장과_취소는_그_경기가_끝나기_전까지다(client, monkeypatch):
    made = reserve(client, shop="s09", game=EVE).json()
    to_end = GAMES[EVE].end_at - GAMES[REPLAY].start_at
    for after, is_ok in ((to_end, True), (to_end + timedelta(seconds=1), False)):
        monkeypatch.setattr(rules, "IN_GAME_AFTER", after)  # 장면의 시각을 그 경기의 끝에 맞춘다
        move(client, "in_game")
        assert mine(client)[0]["can_cancel"] is is_ok
        if not is_ok:
            refused(check_in(client, shop="s09", id=made["id"]), 409, NOT_NOW)
            refused(cancel(client, made), 409, "취소할 수 없는 예약입니다.")
    monkeypatch.setattr(rules, "IN_GAME_AFTER", to_end)
    assert check_in(client, shop="s09", id=made["id"]).json()["status"] == "seated"


def test_재생_경기가_끝난_뒤에도_다음_경기의_예약은_확인하고_취소한다(app, client):
    move(client, "next_day")
    other = device_in(app, client)
    stay = reserve(client, shop="s09", game=LATER).json()
    leave = reserve(other, shop="s09", game=LAST).json()
    assert check_in(client, shop="s09", code=stay["code"]).json()["status"] == "seated"
    assert act(client, stay, "payment", "s09", food_amount=50_000).json()["status"] == "paid"
    assert cancel(other, leave).json()["status"] == "canceled"


def test_음식값은_그_예약의_경기_날에_넣는다(client):
    made = reserve(client, shop="s09", game=EVE).json()
    check_in(client, shop="s09", id=made["id"])
    closed = "지금은 음식값을 넣을 수 없습니다."
    refused(act(client, made, "payment", "s09", food_amount=50_000), 409, closed)
    move(client, "entry")  # 재생 경기의 날이지만 이 예약의 날은 지났다
    refused(act(client, made, "payment", "s09", food_amount=50_000), 409, closed)
    move(client, "day_before")
    paid = act(client, made, "payment", "s09", food_amount=50_000).json()
    assert (paid["status"], paid["food_amount"]) == ("paid", 50_000)


def test_노쇼는_그_경기의_입장해야_하는_때부터이고_벌칙은_모든_경기를_센다(client):
    made = reserve(client, shop="s09", game=EARLIER).json()
    refused(act(client, made, "no-show", "s09"), 409, "지금은 취소할 수 없는 손님입니다.")
    move(client, "day_before")
    assert act(client, made, "no-show", "s09").json()["status"] == "no_show"
    second = reserve(client, shop="s09").json()
    move(client, "in_game")
    assert act(client, second, "no-show", "s09").json()["status"] == "no_show"
    penalty = client.get("/api/reservations").json()["penalty"]
    assert penalty["no_show_count"] == 2 and penalty["suspended_until"] is not None
    assert reserve(client, shop="s09", game=LATER).status_code == 403


# ---- 오늘 손님 ----


def test_오늘_손님은_다음_날_그날_경기의_미리_넣은_손님과_새_예약을_보인다(app, client):
    move(client, "next_day")
    made = reserve(client, shop="s05", game=LATER).json()
    reserve(device_in(app, client), shop="s05", game=LAST)
    body = today(client, "s05")
    assert body["game"]["id"] == LATER
    assert body["reservations"][-1]["id"] == made["id"]
    seeded = body["reservations"][:-1]
    assert seeded and all(guest["can_check_in"] for guest in seeded)


@pytest.mark.parametrize("key", ["id", "code"])
def test_오늘_손님에_보이는_미리_넣은_손님도_눌러서_확인한다(app, client, key):
    move(client, "next_day")
    guest = today(client, "s05")["reservations"][0]
    assert check_in(client, shop="s05", **{key: guest[key]}).json()["status"] == "seated"
    assert today(client, "s05")["reservations"][0]["status"] == "seated"
    assert list(stored(app, client)["others"]) == [LATER]


# ---- 채팅 이름 ----


def test_채팅_이름은_재생_경기의_번호표만_쓴다(client):
    def name():
        body = {"text": "안녕하세요", "number": 1, "half": "top"}
        return client.post(f"/api/games/{REPLAY}/chat", json=body).json()["name"]

    offer(client, 2, 0, 0, shop="s01")
    made = reserve(client).json()
    check_in(client, id=made["id"])
    reserve(client, shop="s09", game=EARLIER)
    move(client, "in_game")
    assert name() == "1번"
    assert reserve(client, shop="s09", game=LATER).status_code == 200
    assert name() == "1번"


def test_재생_경기를_예약하지_않았으면_채팅_이름은_팬이다(client):
    reserve(client, shop="s09", game=EARLIER)
    move(client, "in_game")
    body = {"text": "안녕하세요", "number": 1, "half": "top"}
    assert client.post(f"/api/games/{REPLAY}/chat", json=body).json()["name"] == "팬"


# ---- 저장 ----


def test_보기만_한_경기는_저장하지_않고_손댄_경기만_저장한다(app, client):
    for game in (EARLIER, EVE):
        board(client, game, 2)
    client.get("/api/shops/s05/offers")
    move(client, "next_day")
    today(client, "s05")
    move(client, "week_before")
    assert stored(app, client)["others"] == {}
    reserve(client, shop="s09")
    assert stored(app, client)["others"] == {}
    cancel(client, mine(client)[0])
    reserve(client, shop="s09", game=EVE)
    assert list(stored(app, client)["others"]) == [EVE]


def test_입장을_확인해도_그_예약의_경기만_저장한다(app, client):
    move(client, "next_day")
    made = reserve(client, shop="s09", game=LAST).json()
    assert check_in(client, shop="s09", code=made["code"]).json()["status"] == "seated"
    assert list(stored(app, client)["others"]) == [LAST]


def test_초기화하면_다른_경기의_자리와_예약도_지워진다(app, client):
    offer(client, 2, 0, 0, game=EARLIER)
    reserve(client, game=EARLIER)
    client.post("/api/demo/reset")
    assert mine(client) == [] and seats(client, EARLIER, "offered_seats") == [0, 0, 0]
    assert stored(app, client)["others"] == {}


def test_다른_경기를_담기_전에_저장한_시연도_그대로_읽힌다(app, client):
    offer(client, 2, 2, 1)
    made = reserve(client, 3).json()
    old = stored(app, client)
    del old["others"]
    for item in old["reservations"]:
        del item["game_id"], item["turn"]
    with Session(app.state.engine) as session:
        demo = session.get(Demo, client.cookies["golmok_demo"])
        demo.state = json.dumps(old)
        session.add(demo)
        session.commit()

    assert mine(client) == [made]
    assert check_in(client, id=made["id"]).json()["status"] == "seated"
    newer = reserve(client, shop="s09", game=EARLIER).json()
    assert [item["id"] for item in mine(client)] == [made["id"], newer["id"]]
