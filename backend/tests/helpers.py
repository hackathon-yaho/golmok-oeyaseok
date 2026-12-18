"""여러 테스트가 함께 쓰는 동작."""

from datetime import timedelta
from pathlib import Path

from fastapi.testclient import TestClient

from app.handoff import load_handoff

# 서버가 쓰는 data/가 아니라 테스트가 따로 둔 샘플. 실제 자료로 바뀌어도 테스트가 깨지지 않는다.
TEST_DATA_DIR = Path(__file__).parent / "data"
DATA = load_handoff(TEST_DATA_DIR)
GAME = DATA.games.replay_game
REPLAY = GAME.id
OTHER_GAME = next(game.id for game in DATA.games.games if game.id != REPLAY)
# 다음 날 장면에서도 일주일보다 더 남아 아직 열리지 않은 경기
CLOSED_GAME = next(
    game.id for game in DATA.games.games if game.start_at > GAME.end_at + timedelta(days=8)
)


def move(client, scene):
    assert client.put("/api/demo/scene", json={"scene": scene}).status_code == 200


def offer(client, *counts, shop="s01", game=REPLAY, **extra):
    seats = [{"size": size, "count": count} for size, count in zip((2, 4, 6), counts, strict=True)]
    return client.put(f"/api/shops/{shop}/offers/{game}", json={"seats": seats, **extra})


def reserve(client, party_size=2, shop="s01", game=REPLAY, **extra):
    return client.post(
        "/api/reservations",
        json={"game_id": game, "shop_id": shop, "party_size": party_size, **extra},
    )


def refused(response, status, detail):
    assert (response.status_code, response.json()["detail"]) == (status, detail)


def device_in(app, client) -> TestClient:
    """`client`와 같은 시연을 보는 다른 기기."""
    device = TestClient(app)
    device.get("/api/demo")
    device.cookies.set("golmok_demo", client.cookies["golmok_demo"], domain="testserver.local")
    return device
