def replay_game(client):
    return next((game for game in client.get("/api/games").json() if game["is_replay"]), None)


def test_상태를_보면_데이터베이스와_자료가_이어져_있다(client):
    body = client.get("/api/health").json()
    assert body["database"] is True
    assert body["game_count"] > 0


def test_재생_경기는_일주일_전부터_넘침_예보가_보인다(client):
    forecast = replay_game(client)["forecast"]
    assert forecast["is_overflow"] is True
    assert forecast["recommended_seats"] > 0


def test_다음_날에는_재생_경기가_목록에서_빠진다(client):
    client.put("/api/demo/scene", json={"scene": "next_day"})
    assert replay_game(client) is None
