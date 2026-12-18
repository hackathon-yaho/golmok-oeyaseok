"""경기 날의 혼잡."""

from dataclasses import replace

from helpers import GAME, move

from app.handoff import CongestionPoint


def test_혼잡은_장면마다_지금까지_나온_마지막_값이고_없는_장소는_뺀다(app, client):
    def point(place, hour, level):
        return CongestionPoint(
            place=place, at=GAME.start_at.replace(hour=hour, minute=0), level=level
        )

    app.state.data = replace(
        app.state.data,
        congestion=[
            point("잠실새내역", 18, "여유"),
            point("잠실새내역", 20, "붐빔"),
            point("잠실종합운동장", 21, "보통"),
        ],
    )

    def levels():
        body = client.get("/api/congestion").json()
        assert body["live"] == []
        return body["game_day"]

    move(client, "entry")
    assert levels() == [{"place": "잠실새내역", "level": "여유"}]
    move(client, "in_game")
    assert levels() == [{"place": "잠실새내역", "level": "붐빔"}]


def test_시연_자료의_혼잡은_두_장소가_순서대로_나온다(client):
    move(client, "in_game")
    assert client.get("/api/congestion").json()["game_day"] == [
        {"place": "잠실새내역", "level": "약간 붐빔"},
        {"place": "잠실종합운동장", "level": "붐빔"},
    ]


def test_혼잡_자료가_비면_빈_목록이다(app, client):
    app.state.data = replace(app.state.data, congestion=[])
    move(client, "in_game")
    assert client.get("/api/congestion").json() == {"game_day": [], "live": []}


def test_경기_날이_아니면_혼잡은_빈_목록이다(client):
    for scene in ("week_before", "day_before", "next_day"):
        move(client, scene)
        assert client.get("/api/congestion").json() == {"game_day": [], "live": []}
