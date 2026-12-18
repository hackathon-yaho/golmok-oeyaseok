import pytest

from app.models import Scene


def test_새_시연은_일주일_전_장면에서_시작한다(new_visitor):
    body = new_visitor().get("/api/demo").json()
    assert body["scene"] == "week_before"


def test_장면을_옮기면_시계가_앞으로_간다(client):
    times = [client.put("/api/demo/scene", json={"scene": scene}).json()["now"] for scene in Scene]
    assert times == sorted(times)
    assert len(set(times)) == len(Scene)


def test_경기_진행_중은_시작하고_두_시간_뒤다(client):
    now = client.put("/api/demo/scene", json={"scene": "in_game"}).json()["now"]
    assert now == "2026-04-03T20:30:00+09:00"


def test_방문자의_시연은_서로_섞이지_않는다(new_visitor):
    one, other = new_visitor(), new_visitor()
    one.get("/api/demo")
    other.get("/api/demo")

    one.put("/api/demo/scene", json={"scene": "next_day"})

    assert one.get("/api/demo").json()["scene"] == "next_day"
    assert other.get("/api/demo").json()["scene"] == "week_before"


def test_초기화하면_시작_상태가_된다(client):
    client.put("/api/demo/scene", json={"scene": "entry"})
    assert client.post("/api/demo/reset").json()["scene"] == "week_before"
    assert client.get("/api/demo").json()["scene"] == "week_before"


def test_없는_장면은_받지_않는다(client):
    assert client.put("/api/demo/scene", json={"scene": "nope"}).status_code == 422


@pytest.mark.parametrize("cookie", [None, "unknown"])
def test_시연이_없으면_경기를_보이지_않는다(new_visitor, cookie):
    visitor = new_visitor()
    if cookie:
        visitor.cookies.set("golmok_demo", cookie)
    assert visitor.get("/api/games").status_code == 401
