"""따라 해 보기 3단계: 사장님이 오늘 손님을 받는다."""

import pytest
from helpers import OTHER_GAME, REPLAY, device_in, move, offer, refused, reserve


def today(client, shop="s01"):
    response = client.get(f"/api/shops/{shop}/today")
    assert response.status_code == 200
    return response.json()


def check_in(client, shop="s01", kind="reservations", **key):
    return client.post(f"/api/shops/{shop}/{kind}/check-in", json=key)


def pay(client, guest, amount, shop="s01", kind="reservations"):
    return client.post(
        f"/api/shops/{shop}/{kind}/{guest['id']}/payment", json={"food_amount": amount}
    )


def no_show(client, guest, shop="s01", kind="reservations"):
    return client.post(f"/api/shops/{shop}/{kind}/{guest['id']}/no-show")


def set_vacancy(client, count, shop="s01", game=REPLAY):
    return client.put(f"/api/shops/{shop}/vacancy", json={"game_id": game, "count": count})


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
    assert body["assignments"] == [] and body["vacancy"] is None and body["can_set_vacancy"]
    (guest,) = body["reservations"]
    assert (guest["id"], guest["code"], guest["status"]) == (mine["id"], mine["code"], "reserved")
    assert (guest["nickname"], guest["party_size"], guest["seat_size"]) == ("직관러", 3, 4)
    assert guest["food_amount"] is None
    assert buttons(guest) == ["can_check_in"]


def test_재생_경기가_없는_날에는_손님이_없다(client):
    for scene in ("week_before", "day_before", "next_day"):
        move(client, scene)
        body = today(client, "s05")
        assert body["reservations"] == body["assignments"] == []
        assert body["vacancy"] is None and body["can_set_vacancy"] is False
        assert body["game"] is None or body["game"]["id"] != REPLAY


def test_손님마다_지금_할_수_있는_일을_준다(client):
    move(client, "in_game")
    body = today(client, "s07")
    by_status = {guest["status"]: buttons(guest) for guest in body["reservations"]}
    assert by_status == {"paid": ["can_pay"], "seated": ["can_pay"]}
    by_status = {guest["status"]: buttons(guest) for guest in body["assignments"]}
    assert by_status == {"seated": ["can_pay"], "assigned": ["can_check_in", "can_cancel"]}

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
    refused(check_in(client, kind="assignments", code=mine["code"]), 404, WRONG_CODE)


def test_긴_주소가_담긴_다른_QR도_이_가게의_코드가_아니라고_답한다(client, mine):
    refused(check_in(client, code="https://example.com/" + "a" * 500), 404, WRONG_CODE)


@pytest.mark.parametrize("key", [{}, {"code": "ABCD", "id": "x"}])
def test_코드와_id_가운데_하나만_받는다(client, mine, key):
    refused(check_in(client, **key), 422, "입력한 내용을 확인해 주세요.")


@pytest.mark.parametrize(
    ("scene", "is_allowed"),
    [
        ("week_before", False),
        ("day_before", False),
        ("entry", True),
        ("in_game", True),
        ("next_day", False),
    ],
)
def test_입장은_시작_30분_전부터_종료까지_확인한다(client, mine, scene, is_allowed):
    move(client, scene)
    response = check_in(client, code=mine["code"])
    if is_allowed:
        assert response.json()["status"] == "seated"
    else:
        refused(response, 409, NOT_NOW)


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


def test_오지_않은_예약을_취소하면_좌석의_인원만큼_빈자리가_는다(client, mine):
    refused(no_show(client, mine), 409, "지금은 취소할 수 없는 손님입니다.")
    move(client, "in_game")

    guest = no_show(client, mine).json()

    assert (guest["status"], buttons(guest)) == ("no_show", [])
    assert today(client)["vacancy"] == 4
    refused(no_show(client, mine), 409, "지금은 취소할 수 없는 손님입니다.")
    refused(check_in(client, code=mine["code"]), 409, NOT_NOW)


def test_빈자리는_가게에_앉을_수_있는_인원을_넘지_않는다(client, mine):
    move(client, "in_game")
    set_vacancy(client, 20)
    no_show(client, mine)
    assert today(client)["vacancy"] == 22


def test_바로_온_손님도_확인하고_결제하고_취소한다(client):
    move(client, "in_game")

    def waiting(shop):
        return next(g for g in today(client, shop)["assignments"] if g["status"] == "assigned")

    guest = waiting("s07")
    seated = check_in(client, "s07", "assignments", code=guest["code"].lower()).json()
    assert seated["status"] == "seated"
    assert pay(client, guest, 50_000, "s07", "assignments").json()["food_amount"] == 50_000
    assert today(client, "s07")["vacancy"] == 6

    guest = waiting("s12")
    assert no_show(client, guest, "s12", "assignments").json()["status"] == "released"
    assert today(client, "s12")["vacancy"] == 6 + guest["party_size"]


def test_장면을_다음_날로_옮기면_확인하지_않은_예약은_노쇼다(client, mine):
    move(client, "next_day")
    assert client.get("/api/reservations").json()["reservations"][0]["status"] == "no_show"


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
    assert today(client)["vacancy"] == 4
    move(client, "entry")
    assert check_in(client, id=mine["id"]).json()["status"] == "seated"
    move(client, "in_game")
    body = today(client)
    assert body["reservations"][0]["status"] == "seated"
    assert body["vacancy"] == 0  # 비운 자리에 다시 앉았다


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


def check_in_mine(client, reservation):
    return check_in(client, id=reservation["id"])


def cancel_mine(client, reservation):
    return client.post(f"/api/reservations/{reservation['id']}/cancel")


@pytest.mark.parametrize("redo", [check_in_mine, cancel_mine])
def test_돌아가서_새로_넣은_빈자리는_손님을_다시_처리해도_그대로다(client, mine, redo):
    move(client, "in_game")
    no_show(client, mine)
    move(client, "entry")
    set_vacancy(client, 10)
    assert redo(client, mine).status_code == 200
    assert today(client)["vacancy"] == 10


def test_돌아가서_다시_처리하면_실제로_늘었던_만큼만_빈자리를_뺀다(client, mine):
    move(client, "in_game")
    set_vacancy(client, 20)
    no_show(client, mine)
    assert today(client)["vacancy"] == 22  # 4가 아니라 2만 늘었다
    move(client, "entry")
    check_in(client, id=mine["id"])
    assert today(client)["vacancy"] == 20


def test_돌아가서_팬이_취소하면_오지_않아_늘었던_빈자리를_뺀다(client, mine):
    move(client, "in_game")
    no_show(client, mine)
    move(client, "entry")
    cancel_mine(client, mine)
    assert today(client)["vacancy"] == 0


def test_빈자리는_0보다_적어지지_않는다(client, mine):
    move(client, "in_game")
    no_show(client, mine)
    set_vacancy(client, 0)
    move(client, "entry")
    check_in(client, id=mine["id"])
    assert today(client)["vacancy"] == 0


def test_경기가_시작하기_전에_팬이_취소하면_빈자리가_늘지_않는다(client, mine):
    cancel_mine(client, mine)
    assert today(client)["vacancy"] is None


def test_아직_내지_않은_음식값은_보이지_않는다(client):
    move(client, "entry")
    guests = today(client, "s05")["reservations"]
    assert {guest["status"] for guest in guests} == {"reserved", "seated"}
    assert all(guest["food_amount"] is None for guest in guests)


# ---- 빈자리 ----


def test_빈자리는_경기_날_종료까지_넣고_고친다(client):
    refused(set_vacancy(client, 5), 409, "지금은 빈자리를 넣을 수 없습니다.")
    move(client, "entry")
    assert set_vacancy(client, 5).json()["vacancy"] == 5
    move(client, "in_game")
    assert set_vacancy(client, 0).json()["vacancy"] == 0
    refused(set_vacancy(client, 23), 409, "가게에 앉을 수 있는 인원보다 많습니다.")
    refused(set_vacancy(client, 1, game=OTHER_GAME), 409, "지금은 빈자리를 넣을 수 없습니다.")
    refused(set_vacancy(client, -1), 422, "입력한 내용을 확인해 주세요.")
    move(client, "next_day")
    refused(set_vacancy(client, 5), 409, "지금은 빈자리를 넣을 수 없습니다.")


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
    move(client, "week_before")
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
