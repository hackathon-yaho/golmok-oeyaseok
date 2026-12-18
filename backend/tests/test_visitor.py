"""방문자의 시연: 쿠키, 초기화, 동시에 쓰기, 서버가 다시 시작했을 때."""

import re
import time
from concurrent.futures import ThreadPoolExecutor
from http.cookies import SimpleCookie

import pytest
from fastapi.testclient import TestClient
from helpers import TEST_DATA_DIR
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError
from sqlmodel import Session

from app.config import Settings
from app.main import create_app
from app.models import Demo
from app.visitor import Visitor

DAY = 24 * 60 * 60


def visitor_of(app, client) -> Visitor:
    return Visitor(app.state, client.cookies["golmok_demo"], client.cookies["golmok_device"])


def set_cookies(response) -> SimpleCookie:
    jar = SimpleCookie()
    for header in response.headers.get_list("set-cookie"):
        jar.load(header)
    return jar


def test_첫_요청에서_시연과_기기_쿠키를_받는다(new_visitor):
    cookies = set_cookies(new_visitor().get("/api/demo"))
    assert cookies["golmok_demo"]["max-age"] == str(DAY)
    assert cookies["golmok_device"]["max-age"] == str(365 * DAY)
    for cookie in cookies.values():
        assert re.fullmatch(r"[0-9a-f]{32}", cookie.value)
        assert cookie["httponly"] and cookie["samesite"] == "lax"


def test_다시_와도_시연과_기기는_그대로다(client):
    before = dict(client.cookies)
    client.put("/api/demo/scene", json={"scene": "entry"})
    assert client.get("/api/demo").json()["scene"] == "entry"
    assert dict(client.cookies) == before


def test_초기화하면_기록은_처음으로_돌아가고_기기는_그대로다(app, client):
    visitor = visitor_of(app, client)
    first = visitor.read().state
    with visitor.write() as visit:
        visit.state.offers["s01"] = {2: 5}
        visit.state.reservations.clear()
    assert visitor.read().state != first
    device = client.cookies["golmok_device"]

    client.post("/api/demo/reset")

    assert visitor.read().state == first
    assert client.cookies["golmok_device"] == device


def test_거절되면_저장하지_않는다(app, client):
    visitor = visitor_of(app, client)
    with pytest.raises(LookupError), visitor.write() as visit:
        visit.state.offers["s01"] = {2: 5}
        raise LookupError
    assert "s01" not in visitor.read().state.offers


def test_저장이_실패해도_오류에_시연의_ID와_기록이_담기지_않는다(app, client):
    visitor = visitor_of(app, client)
    with app.state.engine.begin() as connection:
        connection.execute(
            text("CREATE TRIGGER t BEFORE UPDATE ON demo BEGIN SELECT RAISE(ABORT, 'full'); END")
        )
    with pytest.raises(DBAPIError) as error, visitor.write() as visit:
        visit.state.offers["s01"] = {2: 5}
    assert visitor.demo_id not in str(error.value)
    assert "offers" not in str(error.value)  # 기록(JSON)의 첫 칸


def test_한_시연에_동시에_백_번_써도_하나도_사라지지_않는다(app, client):
    visitor = visitor_of(app, client)

    def add(number: int) -> None:
        with visitor.write() as visit:
            visit.state.offers[f"new-{number}"] = {2: number}

    with ThreadPoolExecutor(20) as pool:
        list(pool.map(add, range(100)))

    offers = visitor.read().state.offers
    assert all(offers[f"new-{number}"] == {2: number} for number in range(100))


def test_서버의_기록이_지워져도_같은_쿠키로_이어_간다(client, tmp_path):
    restarted = create_app(
        Settings(
            _env_file=None,
            database_path=tmp_path / "other.db",
            data_dir=TEST_DATA_DIR,
            frontend_dist=tmp_path / "no-dist",
        )
    )
    with TestClient(restarted, cookies=dict(client.cookies)) as same_visitor:
        assert same_visitor.get("/api/games").status_code == 200
        moved = same_visitor.put("/api/demo/scene", json={"scene": "entry"})
        assert moved.json()["scene"] == "entry"


@pytest.mark.parametrize(("hours", "is_kept"), [(23, True), (25, False)])
def test_하루_동안_오지_않은_시연은_새_시연을_만들_때_지운다(
    app, client, new_visitor, hours, is_kept
):
    demo_id = client.cookies["golmok_demo"]
    with Session(app.state.engine) as session:
        demo = session.get(Demo, demo_id)
        demo.used_at = time.time() - hours * 60 * 60
        session.add(demo)
        session.commit()

    new_visitor().get("/api/demo")

    with Session(app.state.engine) as session:
        assert (session.get(Demo, demo_id) is not None) is is_kept


@pytest.mark.parametrize("name", ["golmok_demo", "golmok_device"])
def test_쿠키가_하나라도_없으면_401이다(client, name):
    client.cookies.delete(name)
    response = client.put("/api/demo/scene", json={"scene": "entry"})
    assert response.status_code == 401
    assert response.json()["detail"] == "시연이 없습니다. 첫 화면을 다시 열어 주세요."


def test_틀린_값은_이용자에게_보일_문장_하나로_답한다(client):
    response = client.put("/api/demo/scene", json={"scene": "nope"})
    assert response.status_code == 422
    assert response.json() == {"detail": "입력한 내용을 확인해 주세요."}
