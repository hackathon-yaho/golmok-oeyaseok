"""메일 주소 저장. 보내는 것은 만들지 않았다."""

import pytest
from helpers import refused

from app.services.records import DemoState

INVALID = "입력한 내용을 확인해 주세요."


def put(client, email, shop_id="s01"):
    return client.put("/api/mail", json={"email": email, "shop_id": shop_id})


def saved(app, client):
    """저장된 주소. 시연의 기록에서 직접 읽는다."""
    from sqlmodel import Session

    from app.models import Demo

    with Session(app.state.engine) as session:
        demo = session.get(Demo, client.cookies["golmok_demo"])
        return DemoState.model_validate_json(demo.state).mails


def test_주소를_저장하면_넣은_주소만_돌려준다(app, client):
    response = put(client, "owner@example.kr")
    assert (response.status_code, response.json()) == (200, {"email": "owner@example.kr"})
    assert saved(app, client) == {"s01": "owner@example.kr"}


def test_앞뒤_빈칸은_뺀다(app, client):
    assert put(client, "  owner@example.kr \n").json() == {"email": "owner@example.kr"}


def test_서울시_화면은_가게_없이_넣고_한_곳에_하나만_둔다(app, client):
    assert put(client, "a@example.kr", None).is_success
    assert put(client, "b@example.kr", None).is_success
    assert put(client, "c@example.kr", "s02").is_success
    assert saved(app, client) == {"city": "b@example.kr", "s02": "c@example.kr"}


def test_없는_가게는_404(client):
    refused(put(client, "a@example.kr", "none"), 404, "찾을 수 없습니다.")


@pytest.mark.parametrize(
    "email", ["", "plain", "a@", "a@b.kr\r\nBcc: x@y.kr", "a@b.kr\nBcc: x@y.kr", "a b@example.kr"]
)
def test_메일_모양이_아니면_422(app, client, email):
    refused(put(client, email), 422, INVALID)
    assert saved(app, client) == {}


def test_저장한_주소는_다른_응답에_나오지_않고_초기화하면_지워진다(app, client):
    put(client, "secret@example.kr")
    for path in ("/api/demo", "/api/shops", "/api/shops/s01/today", "/api/reports"):
        assert "secret@example.kr" not in client.get(path).text
    client.post("/api/demo/reset")
    assert saved(app, client) == {}
