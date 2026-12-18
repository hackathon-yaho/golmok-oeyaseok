"""읽지 못하는 옛 시연은 없는 시연처럼 새로 시작한다."""

import json
import logging

import pytest
from helpers import move, offer, reserve
from sqlmodel import Session

from app.models import Demo

BROKEN = ["old", "json"]


def store(app, demo_id, mode):
    with Session(app.state.engine) as session:
        demo = session.get(Demo, demo_id)
        if mode == "old":
            state = json.loads(demo.state)
            for item in state["reservations"]:
                item.pop("number")
            demo.state = json.dumps(state)
        else:
            demo.state = "{깨진 JSON"
        session.add(demo)
        session.commit()


def fresh_reservations(new_visitor):
    visitor = new_visitor()
    visitor.get("/api/demo")
    return visitor.get("/api/reservations").json()


def raw(app, demo_id):
    with Session(app.state.engine) as session:
        return session.get(Demo, demo_id)


@pytest.fixture
def stale(app, client, mode):
    """예약 하나와 장면 이동이 있던 시연을 옛 모양으로 바꿔 놓는다."""
    offer(client, 1, 0, 0)
    assert reserve(client).status_code == 200
    move(client, "in_game")
    other = client.__class__(app)
    other.get("/api/demo")
    other_id = other.cookies["golmok_demo"]
    before = raw(app, other_id).state
    cookie = client.cookies["golmok_demo"]
    store(app, cookie, mode)
    return cookie, other_id, before


@pytest.mark.parametrize("mode", BROKEN)
@pytest.mark.parametrize(
    ("method", "url", "body"),
    [
        ("get", "/api/demo", None),
        ("get", "/api/reservations", None),
        ("post", "/api/demo/reset", None),
        ("put", "/api/demo/scene", {"scene": "day_before"}),
    ],
)
def test_읽지_못하는_시연은_새_시연으로_시작한다(
    app, client, new_visitor, stale, mode, method, url, body, caplog
):
    cookie, other_id, other_before = stale
    caplog.set_level(logging.INFO)
    response = getattr(client, method)(url, **({"json": body} if body else {}))
    assert response.status_code == 200
    if url == "/api/reservations":
        assert response.json() == fresh_reservations(new_visitor)
    elif url != "/api/demo/scene":
        assert response.json()["scene"] == "week_before"
    assert raw(app, cookie).state == app.state.first_state or url == "/api/demo/scene"
    assert client.cookies["golmok_demo"] == cookie
    assert raw(app, other_id).state == other_before
    assert "골목" not in caplog.text and cookie not in caplog.text and "깨진" not in caplog.text
    assert len([r for r in caplog.records if r.levelno == logging.WARNING]) == 1


@pytest.mark.parametrize("mode", BROKEN)
def test_깨진_시연의_QR은_코드가_틀렸다는_404다(app, client, stale, mode):
    cookie, _, _ = stale
    response = client.post(
        "/api/shops/s01/reservations/check-in", json={"code": f"golmok:{cookie}:ABCDEF"}
    )
    assert response.status_code == 404
