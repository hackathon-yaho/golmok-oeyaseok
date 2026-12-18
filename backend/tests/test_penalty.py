"""노쇼 벌칙: 예약의 노쇼와 배정의 풀림을 함께 세어 경고하고 정지한다."""

from datetime import datetime

from helpers import REPLAY, device_in, move, offer, refused, reserve

from app import rules
from app.api.deps import DEMO_COOKIE, DEVICE_COOKIE
from app.services.records import Reservation
from app.visitor import Visitor

SUSPENDED = "5월 3일까지 자리를 잡을 수 없습니다."


def walk(client, party_size=2):
    return client.post("/api/walk-in", json={"game_id": REPLAY, "party_size": party_size})


def penalty_of(client):
    return client.get("/api/reservations").json()["penalty"]


def until_of(client):
    return datetime.fromisoformat(penalty_of(client)["suspended_until"])


def mark_no_show(client, guest, kind, shop):
    response = client.post(f"/api/shops/{shop}/{kind}/{guest['id']}/no-show")
    assert response.status_code == 200


def reserved_in_game(client):
    """일주일 전에 s01을 예약하고 경기 진행 중으로 간다."""
    offer(client, 2, 2, 1)
    made = reserve(client, 3).json()
    move(client, "in_game")
    return made


def test_처음에는_0회이고_경고도_정지도_없다(client):
    assert penalty_of(client) == {
        "no_show_count": 0,
        "is_warned": False,
        "suspended_until": None,
        "suspension_count": 2,
        "suspension_days": 30,
    }


def test_예약과_배정의_노쇼를_함께_세어_1회는_경고_2회는_정지한다(client, scene_times):
    made = reserved_in_game(client)
    mark_no_show(client, made, "reservations", "s01")
    body = penalty_of(client)
    assert (body["no_show_count"], body["is_warned"], body["suspended_until"]) == (1, True, None)

    assigned = walk(client).json()
    mark_no_show(client, assigned, "assignments", assigned["shop"]["id"])
    body = penalty_of(client)
    assert (body["no_show_count"], body["is_warned"]) == (2, True)
    until = until_of(client)
    assert until == scene_times["in_game"] + rules.SUSPENSION_PERIOD
    assert (until.month, until.day, until.hour, until.minute) == (5, 3, 20, 30)
    refused(walk(client), 403, SUSPENDED)


def test_확인_없이_다음_날로_가면_함께_세어_정지하고_시각은_배정의_hold_until_이다(client):
    reserved_in_game(client)
    hold_until = datetime.fromisoformat(walk(client).json()["hold_until"])
    move(client, "next_day")
    assert penalty_of(client)["no_show_count"] == 2
    assert until_of(client) == hold_until + rules.SUSPENSION_PERIOD


def test_정지된_채로_일주일_전으로_돌아가면_0회이고_예약이_된다(client):
    reserved_in_game(client)
    walk(client)
    move(client, "next_day")
    assert penalty_of(client)["suspended_until"] is not None
    move(client, "week_before")
    assert penalty_of(client)["no_show_count"] == 0
    assert (
        client.post(
            f"/api/reservations/{client.get('/api/reservations').json()['reservations'][0]['id']}/cancel"
        ).status_code
        == 200
    )
    assert reserve(client, 2, shop="s01").status_code == 200
    move(client, "next_day")
    assert penalty_of(client)["no_show_count"] == 2


def test_정지된_기기의_예약과_배정은_다른_거절보다_먼저_403이다(client, app):
    offer(client, 2, 2, 1)  # 예약을 받는 장면에서 정지를 만들 수는 없어 기록을 직접 넣는다
    visitor = Visitor(app.state, client.cookies[DEMO_COOKIE], client.cookies[DEVICE_COOKIE])
    with visitor.write() as visit:
        for _ in range(2):
            visit.state.reservations.append(
                Reservation(
                    id="x",
                    code="ZZZZ",
                    shop_id="s01",
                    party_size=2,
                    seat_size=2,
                    nickname="a",
                    device_id=visit.device_id,
                    no_show_at=visit.now.replace(year=2000),
                )
            )
    assert penalty_of(client)["suspended_until"] is None  # 30일이 이미 지났다
    with visitor.write() as visit:
        for item in visit.state.reservations:
            item.no_show_at = visit.now - rules.SUSPENSION_PERIOD / 2
    body = penalty_of(client)
    assert body["no_show_count"] == 2 and body["suspended_until"] is not None
    until = until_of(client)
    expected = f"{until.month}월 {until.day}일까지 자리를 잡을 수 없습니다."
    refused(reserve(client, 2), 403, expected)
    refused(walk(client), 403, expected)
    # 입력과 대상의 오류가 정지보다 먼저다
    assert reserve(client, 2, shop="없음").status_code == 404
    assert reserve(client, 1).status_code == 422
    assert walk(client, 9).status_code == 422


def test_확인한_예약과_배정_팬이_취소한_예약은_세지_않는다(client):
    offer(client, 2, 2, 1)
    canceled = reserve(client, 3).json()
    assert client.post(f"/api/reservations/{canceled['id']}/cancel").status_code == 200
    move(client, "in_game")
    assigned = walk(client).json()
    shop = assigned["shop"]["id"]
    ok = client.post(f"/api/shops/{shop}/assignments/check-in", json={"id": assigned["id"]})
    assert ok.status_code == 200
    move(client, "next_day")
    assert penalty_of(client)["no_show_count"] == 0


def test_입장을_확인한_예약은_세지_않는다(client):
    offer(client, 2, 2, 1)
    made = reserve(client, 3).json()
    move(client, "entry")
    assert (
        client.post("/api/shops/s01/reservations/check-in", json={"id": made["id"]}).status_code
        == 200
    )
    move(client, "next_day")
    assert penalty_of(client)["no_show_count"] == 0


def test_다른_기기의_노쇼와_미리_넣은_기록은_세지_않는다(client, app):
    other = device_in(app, client)
    made = reserved_in_game_by(other)
    mark_no_show(client, made, "reservations", "s01")
    assert penalty_of(other)["no_show_count"] == 1
    assert penalty_of(client)["no_show_count"] == 0
    move(client, "next_day")
    assert penalty_of(client)["no_show_count"] == 0  # 미리 넣은 기록의 노쇼도 세지 않는다


def reserved_in_game_by(device):
    offer(device, 2, 2, 1)
    made = reserve(device, 3).json()
    move(device, "in_game")
    return made


def test_초기화하면_0회이고_다시_예약할_수_있다(client):
    reserved_in_game(client)
    walk(client)
    move(client, "next_day")
    assert penalty_of(client)["no_show_count"] == 2
    assert client.post("/api/demo/reset").status_code == 200
    assert penalty_of(client)["no_show_count"] == 0
    offer(client, 2, 2, 1)
    assert reserve(client, 3).status_code == 200
