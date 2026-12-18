"""따라 해 보기 3단계: 사장님이 오늘 손님을 받는다."""

from datetime import timedelta

import pytest
from helpers import GAME, REPLAY, device_in, move, offer, refused, reserve

from app import rules
from app.api.deps import DEMO_COOKIE, DEVICE_COOKIE
from app.visitor import Visitor


def today(client, shop="s01"):
    response = client.get(f"/api/shops/{shop}/today")
    assert response.status_code == 200
    return response.json()


def check_in(client, shop="s01", **key):
    return client.post(f"/api/shops/{shop}/reservations/check-in", json=key)


def pay(client, guest, amount, shop="s01"):
    return client.post(
        f"/api/shops/{shop}/reservations/{guest['id']}/payment", json={"food_amount": amount}
    )


def no_show(client, guest, shop="s01"):
    return client.post(f"/api/shops/{shop}/reservations/{guest['id']}/no-show")


def reserved_at(app, client, at):
    """이 기기의 예약을 `at`에 한 것으로 고친다. 장면의 시각 밖에서 예약한 경우를 만든다."""
    visitor = Visitor(app.state, client.cookies[DEMO_COOKIE], client.cookies[DEVICE_COOKIE])
    with visitor.write() as visit:
        for item in visit.state.reservations:
            if item.device_id == visit.device_id:
                item.reserved_at = at


def buttons(guest):
    return [name for name in ("can_check_in", "can_pay", "can_cancel") if guest[name]]


@pytest.fixture
def mine(client):
    """s01에 3명(4인석)으로 예약하고 입장 시작 장면에 와 있다."""
    offer(client, 2, 2, 1)
    made = reserve(client, 3).json()
    move(client, "entry")
    return made


WRONG_CODE = "이 가게의 코드가 아닙니다. 다시 확인해 주세요."
NOT_NOW = "지금은 확인할 수 없는 손님입니다."


# ---- 목록 ----


def test_오늘_손님에_내가_한_예약이_보인다(client, mine):
    body = today(client)
    assert body["game"]["id"] == REPLAY
    assert set(body) == {"game", "reservations"}
    (guest,) = body["reservations"]
    assert (guest["id"], guest["code"], guest["status"]) == (mine["id"], mine["code"], "reserved")
    assert (guest["number"], guest["party_size"], guest["seat_size"]) == (1, 3, 4)
    assert guest["arrive_by"] == mine["arrive_by"]
    assert mine["arrive_by"] == GAME.start_at.isoformat()
    assert "nickname" not in guest
    assert guest["food_amount"] is None
    assert buttons(guest) == ["can_check_in"]


def test_재생_경기가_끝나기_전에는_경기_날이_아니어도_그_손님을_보인다(client, mine):
    for scene in ("week_before", "day_before", "entry", "in_game"):
        move(client, scene)
        body = today(client)
        assert body["game"]["id"] == REPLAY, scene
        assert [guest["id"] for guest in body["reservations"]] == [mine["id"]], scene
        assert len(today(client, "s05")["reservations"]) > 0, scene


def test_재생_경기가_끝나면_그날_열리는_경기로_바뀐다(client, mine):
    move(client, "next_day")
    body = today(client)
    assert body["game"]["id"] == "2026-04-04"
    assert mine["id"] not in [guest["id"] for guest in body["reservations"]]


def test_손님마다_지금_할_수_있는_일을_준다(client):
    move(client, "in_game")
    body = today(client, "s07")
    by_status = {guest["status"]: buttons(guest) for guest in body["reservations"]}
    assert by_status == {"paid": ["can_pay"], "seated": ["can_pay"]}

    waiting = [guest for guest in today(client, "s05")["reservations"] if guest["can_cancel"]]
    assert [buttons(guest) for guest in waiting] == [["can_check_in", "can_cancel"]]


def test_팬이_취소한_예약은_오늘_손님에서_빠진다(client, mine):
    client.post(f"/api/reservations/{mine['id']}/cancel")
    assert today(client)["reservations"] == []
    refused(check_in(client, code=mine["code"]), 409, NOT_NOW)


# ---- 입장 확인 ----


@pytest.mark.parametrize(
    "shape",
    [
        "{code}",
        "  {lower} ",
        "{first}-{last}",
        "{first} {last}",
        "{qr}",
    ],
)
def test_코드와_QR로_입장을_확인한다(client, mine, shape):
    code = mine["code"]
    text = shape.format(
        code=code, lower=code.lower(), first=code[:2], last=code[2:], qr=mine["qr_value"]
    )
    guest = check_in(client, code=text).json()
    assert (guest["id"], guest["status"]) == (mine["id"], "seated")
    assert buttons(guest) == ["can_pay"]


def test_목록에서_눌러도_확인되고_두_번은_안_된다(client, mine):
    assert check_in(client, id=mine["id"]).json()["status"] == "seated"
    refused(check_in(client, id=mine["id"]), 409, NOT_NOW)
    assert client.get("/api/reservations").json()["reservations"][0]["status"] == "seated"


def test_다른_가게의_코드와_없는_코드는_확인되지_않는다(client, mine):
    refused(check_in(client, shop="s02", code=mine["code"]), 404, WRONG_CODE)
    refused(check_in(client, shop="s02", id=mine["id"]), 404, "찾을 수 없습니다.")
    refused(check_in(client, code="0000"), 404, WRONG_CODE)
    refused(check_in(client, code="golmok:"), 404, WRONG_CODE)


def test_긴_주소가_담긴_다른_QR도_이_가게의_코드가_아니라고_답한다(client, mine):
    refused(check_in(client, code="https://example.com/" + "a" * 500), 404, WRONG_CODE)


@pytest.mark.parametrize("key", [{}, {"code": "ABCD", "id": "x"}])
def test_코드와_id_가운데_하나만_받는다(client, mine, key):
    refused(check_in(client, **key), 422, "입력한 내용을 확인해 주세요.")


@pytest.mark.parametrize(
    ("scene", "is_allowed"),
    [
        ("week_before", True),
        ("day_before", True),
        ("entry", True),
        ("in_game", True),
        ("next_day", False),
    ],
)
def test_입장은_예약한_때부터_경기가_끝나기_전까지_확인한다(client, mine, scene, is_allowed):
    move(client, scene)
    response = check_in(client, code=mine["code"])
    if is_allowed:
        assert response.json()["status"] == "seated"
    else:
        refused(response, 409, NOT_NOW)


def test_입장은_경기가_끝나는_그_시각까지_확인한다(client, mine, monkeypatch):
    game_length = GAME.end_at - GAME.start_at
    for after, is_ok in ((game_length + timedelta(seconds=1), False), (game_length, True)):
        monkeypatch.setattr(rules, "IN_GAME_AFTER", after)  # 장면의 시각을 끝에 맞춘다
        move(client, "in_game")
        response = check_in(client, id=mine["id"])
        if is_ok:
            assert response.json()["status"] == "seated"
        else:
            refused(response, 409, NOT_NOW)


def test_예약하자마자_확인한_손님은_뒤_장면에도_앉아_있고_리포트에_들어간다(client):
    offer(client, 2, 2, 1)
    made = reserve(client, 3).json()
    guest = check_in(client, code=made["qr_value"]).json()
    # 음식값과 노쇼는 여전히 경기 날의 일이다.
    assert (guest["status"], buttons(guest)) == ("seated", [])
    refused(pay(client, made, 62_000), 409, "지금은 음식값을 넣을 수 없습니다.")

    for scene in ("day_before", "entry", "in_game"):
        move(client, scene)
        (guest,) = today(client)["reservations"]
        assert guest["status"] == "seated", scene
        assert seated(client) == 3, scene
    assert pay(client, made, 62_000).json()["status"] == "paid"

    move(client, "next_day")
    assert client.get("/api/reservations").json()["reservations"][0]["status"] == "paid"
    (report,) = client.get("/api/shops/s01/reports").json()
    paid = report["numbers"]
    assert (paid["seated"], paid["payment_count"], paid["payment_amount"]) == (3, 1, 62_000)


# ---- 결제 ----


def test_앉은_손님의_음식값을_넣고_고친다(client, mine):
    refused(pay(client, mine, 62_000), 409, "먼저 입장을 확인해 주세요.")
    check_in(client, id=mine["id"])

    guest = pay(client, mine, 62_000).json()
    assert (guest["status"], guest["food_amount"]) == ("paid", 62_000)
    assert buttons(guest) == ["can_pay"]

    assert pay(client, mine, 60_000).json()["food_amount"] == 60_000
    assert today(client)["reservations"][0]["food_amount"] == 60_000


def test_나중에_고친_음식값도_앞_장면에서_결제한_것으로_보인다(client, mine):
    check_in(client, id=mine["id"])
    pay(client, mine, 62_000)
    move(client, "in_game")
    pay(client, mine, 60_000)
    move(client, "entry")
    guest = today(client)["reservations"][0]
    assert (guest["status"], guest["food_amount"]) == ("paid", 60_000)


@pytest.mark.parametrize("amount", [0, -1, 10_000_001, 62_000.5, None])
def test_틀린_음식값은_받지_않는다(client, mine, amount):
    check_in(client, id=mine["id"])
    refused(pay(client, mine, amount), 422, "입력한 내용을 확인해 주세요.")


def test_경기_날이_지나면_음식값을_넣을_수_없다(client, mine):
    check_in(client, id=mine["id"])
    move(client, "next_day")
    refused(pay(client, mine, 62_000), 409, "지금은 음식값을 넣을 수 없습니다.")


# ---- 오지 않은 손님 ----


def test_오지_않은_예약은_입장해야_하는_때가_지난_뒤_사장님이_눌러야_노쇼다(client, mine):
    assert buttons(today(client)["reservations"][0]) == ["can_check_in"]
    refused(no_show(client, mine), 409, "지금은 취소할 수 없는 손님입니다.")
    move(client, "in_game")
    assert buttons(today(client)["reservations"][0]) == ["can_check_in", "can_cancel"]

    guest = no_show(client, mine).json()

    assert (guest["status"], buttons(guest)) == ("no_show", [])
    refused(no_show(client, mine), 409, "지금은 취소할 수 없는 손님입니다.")
    refused(check_in(client, code=mine["code"]), 409, NOT_NOW)


def test_노쇼_버튼은_입장해야_하는_때부터_켜진다(app, client, mine, scene_times):
    now = scene_times["in_game"]
    for reserved, is_on in (
        (now - timedelta(minutes=29), False),
        (now - timedelta(minutes=30), True),
    ):
        reserved_at(app, client, reserved)
        guest = today(client)["reservations"][0]
        assert (
            guest["arrive_by"] == max(GAME.start_at, reserved + timedelta(minutes=30)).isoformat()
        )
        move(client, "in_game")
        assert today(client)["reservations"][0]["can_cancel"] is is_on
        response = no_show(client, mine)
        if is_on:
            assert response.json()["status"] == "no_show"
        else:
            refused(response, 409, "지금은 취소할 수 없는 손님입니다.")
        move(client, "entry")


def test_노쇼로_처리하기_전이면_때가_지나도_입장을_확인한다(client, mine):
    move(client, "in_game")
    assert today(client)["reservations"][0]["can_cancel"] is True
    assert check_in(client, id=mine["id"]).json()["status"] == "seated"


def test_입장_시작에_예약하고_경기_중과_다음_날로_건너뛰어도_예약됨이고_벌칙은_0이다(client):
    offer(client, 2, 2, 1)
    move(client, "entry")
    made = reserve(client, 3).json()
    assert made["arrive_by"] == GAME.start_at.isoformat()
    for scene in ("in_game", "next_day"):
        move(client, scene)
        mine = client.get("/api/reservations").json()
        assert mine["reservations"][0]["status"] == "reserved"
        assert mine["penalty"]["no_show_count"] == 0 and mine["penalty"]["is_warned"] is False
    assert made["id"] not in [guest["id"] for guest in today(client)["reservations"]]
    refused(check_in(client, id=made["id"]), 409, NOT_NOW)


def test_미리_넣은_오지_않은_손님도_사장님이_누르기_전에는_예약됨이다(client):
    move(client, "in_game")
    waiting = [g for g in today(client, "s05")["reservations"] if g["can_cancel"]]
    assert [g["status"] for g in waiting] == ["reserved"]
    assert waiting[0]["arrive_by"] == GAME.start_at.isoformat()
    assert no_show(client, waiting[0], shop="s05").json()["status"] == "no_show"


# ---- 앞 장면으로 되돌리기 ----


def test_다음_날을_보고_돌아와도_입장을_확인할_수_있다(client, mine):
    move(client, "next_day")
    move(client, "entry")
    assert check_in(client, code=mine["code"]).json()["status"] == "seated"
    move(client, "next_day")
    assert client.get("/api/reservations").json()["reservations"][0]["status"] == "seated"


def test_앞_장면에서는_그때의_모습으로_보인다(client, mine):
    check_in(client, id=mine["id"])
    move(client, "week_before")
    assert client.get("/api/reservations").json()["reservations"][0]["status"] == "reserved"
    move(client, "entry")
    assert client.get("/api/reservations").json()["reservations"][0]["status"] == "seated"


def test_돌아가서_새로_처리하면_그_뒤의_기록은_바뀐다(client, mine):
    move(client, "in_game")
    no_show(client, mine)
    move(client, "entry")
    assert check_in(client, id=mine["id"]).json()["status"] == "seated"
    move(client, "in_game")
    assert today(client)["reservations"][0]["status"] == "seated"


def test_돌아가서_다시_확인하면_뒤에_넣은_음식값도_지운다(client, mine):
    move(client, "in_game")
    check_in(client, id=mine["id"])
    pay(client, mine, 62_000)
    move(client, "entry")
    check_in(client, id=mine["id"])
    move(client, "in_game")
    guest = today(client)["reservations"][0]
    assert (guest["status"], guest["food_amount"]) == ("seated", None)


def test_돌아가서_다시_결제하면_그때_결제한_것이_된다(client, mine):
    check_in(client, id=mine["id"])
    move(client, "in_game")
    pay(client, mine, 62_000)
    move(client, "entry")
    guest = pay(client, mine, 50_000).json()
    assert (guest["status"], guest["food_amount"]) == ("paid", 50_000)


def test_돌아가서_취소하면_뒤의_노쇼는_지워진다(client, mine):
    move(client, "in_game")
    no_show(client, mine)
    move(client, "entry")
    client.post(f"/api/reservations/{mine['id']}/cancel")
    move(client, "in_game")
    assert today(client)["reservations"] == []


def test_아직_내지_않은_음식값은_보이지_않는다(client):
    move(client, "entry")
    guests = today(client, "s05")["reservations"]
    assert {guest["status"] for guest in guests} == {"reserved", "seated"}
    assert all(guest["food_amount"] is None for guest in guests)


# ---- QR로 두 기기 잇기 ----


def test_다른_폰의_QR을_읽으면_그_시연으로_들어가_확인한다(client, mine, new_visitor):
    owner = new_visitor()
    owner.get("/api/demo")
    move(owner, "entry")
    device = owner.cookies["golmok_device"]

    response = check_in(owner, code=mine["qr_value"])

    assert response.json()["status"] == "seated"
    assert client.get("/api/reservations").json()["reservations"][0]["status"] == "seated"
    assert owner.cookies["golmok_demo"] == client.cookies["golmok_demo"]
    assert owner.cookies["golmok_device"] == device
    assert today(owner)["reservations"][0]["id"] == mine["id"]
    # 기기는 다르므로 팬의 예약이 사장님 기기의 내 예약이 되지는 않는다.
    assert owner.get("/api/reservations").json()["reservations"] == []


def test_확인되지_않으면_시연이_바뀌지_않는다(client, mine, new_visitor):
    owner = new_visitor()
    owner.get("/api/demo")
    before = owner.cookies["golmok_demo"]

    refused(check_in(owner, shop="s02", code=mine["qr_value"]), 404, WRONG_CODE)
    move(client, "next_day")
    refused(check_in(owner, code=mine["qr_value"]), 409, NOT_NOW)
    unknown = f"golmok:{'0' * 32}:{mine['code']}"
    refused(check_in(owner, code=unknown), 404, WRONG_CODE)

    assert owner.cookies["golmok_demo"] == before


def test_한_손님을_두_기기가_함께_확인해도_한_번만_된다(app, client, mine):
    from concurrent.futures import ThreadPoolExecutor

    devices = [device_in(app, client) for _ in range(6)]
    with ThreadPoolExecutor(6) as pool:
        codes = [r.status_code for r in pool.map(lambda d: check_in(d, id=mine["id"]), devices)]
    assert sorted(codes) == [200] + [409] * 5


# ---- 가게 목록의 앉은 손님 수 ----


def seated(client, shop="s01", game=REPLAY):
    shops = client.get(f"/api/games/{game}/shops").json()["shops"]
    return next(item["seated"] for item in shops if item["id"] == shop)


def test_가게_목록에_앉아_있는_손님_수를_준다(client, mine):
    assert seated(client) == 0  # 예약만 했다
    check_in(client, id=mine["id"])
    assert seated(client) == 3
    pay(client, mine, 62_000)
    assert seated(client) == 3
    assert seated(client, shop="s02") == 0


def test_앉은_손님_수는_인원을_더하고_앞_장면으로_돌아가면_그때의_수다(client):
    offer(client, 2, 2, 1)
    move(client, "entry")
    first = reserve(client, 3).json()
    check_in(client, id=first["id"])
    second = reserve(client, 2).json()  # 앉은 뒤에는 다음 예약을 할 수 있다
    check_in(client, id=second["id"])
    assert seated(client) == 5
    move(client, "week_before")
    assert seated(client) == 0
    move(client, "entry")
    assert seated(client) == 5


def test_취소와_노쇼는_앉은_손님이_아니다(client, mine):
    move(client, "in_game")
    no_show(client, mine)
    assert seated(client) == 0
    move(client, "next_day")
    assert seated(client) == 0


def test_다음_날에도_노쇼가_아닌_앉은_손님은_센다(client, mine):
    check_in(client, id=mine["id"])
    move(client, "next_day")
    assert seated(client) == 3


def test_다른_경기의_앉은_손님_수는_0이다(client, mine):
    from helpers import OTHER_GAME

    check_in(client, id=mine["id"])
    assert seated(client, game=OTHER_GAME) == 0
