"""`data/`의 진짜 파일로 서버가 켜지고 다섯 장면이 돈다. 값은 적지 않는다."""

from fastapi.testclient import TestClient
from helpers import move, offer, reserve

from app.config import REPO_DIR, Settings
from app.main import create_app

SCENES = ("week_before", "day_before", "entry", "in_game", "next_day")


def test_data의_자료로_다섯_장면이_돈다(tmp_path):
    app = create_app(
        Settings(
            _env_file=None,
            database_path=tmp_path / "real.db",
            data_dir=REPO_DIR / "data",
            frontend_dist=tmp_path / "no-dist",
        )
    )
    with TestClient(app) as client:
        assert client.get("/api/demo").status_code == 200
        game = None
        for scene in SCENES:
            move(client, scene)
            for path in (
                "/api/games",
                "/api/shops",
                "/api/congestion",
                "/api/street-flow",
                "/api/posts",
            ):
                assert client.get(path).status_code == 200, (scene, path)
            # 다음 날에는 목록에서 빠지므로 앞 장면에서 찾은 id를 그대로 쓴다.
            game = next((g["id"] for g in client.get("/api/games").json() if g["is_replay"]), game)
            assert client.get(f"/api/games/{game}/shops").status_code == 200, scene
            shops = client.get("/api/shops").json()
            assert len(shops) == 20
            if scene in ("entry", "in_game"):
                # 자리 내놓기와 예약은 경기가 시작하기 전까지만 받는다.
                shop, code = shops[0]["id"], 200 if scene == "entry" else 409
                assert offer(client, 1, 0, 0, shop=shop, game=game).status_code == code
                assert reserve(client, shop=shop, game=game).status_code == code
        reports = client.get("/api/reports").json()
        assert client.get(f"/api/reports/{reports[0]['id']}").status_code == 200
