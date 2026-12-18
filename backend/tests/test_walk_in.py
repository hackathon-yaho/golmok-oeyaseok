"""따라 해 보기 4단계: 경기 중에 바로 앉을 자리를 받는다."""

from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
from datetime import timedelta

import pytest
from helpers import DATA, GAME, OTHER_GAME, REPLAY, device_in, move, offer, refused, reserve

from app.handoff import CongestionPoint

NOT_NOW = "지금은 자리를 받는 시간이 아닙니다."
PAUSED = "역이 붐벼 잠시 자리를 드리지 않습니다."
HAVE_ONE = "이미 받은 자리가 있습니다."
NO_SHOP = "지금은 빈자리가 있는 가게가 없습니다."


def walk_in(client, party_size=2, game=REPLAY):
    return client.post("/api/walk-in", json={"game_id": game, "party_size": party_size})


def status(client):
    body = client.get("/api/walk-in").json()
    return body["status"]


def vacancy_of(client, shop):
    return client.get(f"/api/shops/{shop}/today").json()["vacancy"]


def set_vacancies(client, counts):
    """`counts`에 없는 가게는 0으로 둔다."""
    for number in range(1, 21):
        shop = f"s{number:02d}"
        response = client.put(
            f"/api/shops/{shop}/vacancy", json={"game_id": REPLAY, "count": counts.get(shop, 0)}
        )
        assert response.status_code == 200


def crowded(app, level):
    point = CongestionPoint(place="잠실새내역", at=GAME.start_at, level=level)
    app.state.data = replace(app.state.data, congestion=[point])


@pytest.fixture
def in_game(client):
    move(client, "in_game")
    return client


# ---- 배정 ----


def test_가장_많이_남은_가게로_배정하고_빈자리를_뺀다(in_game):
    assert vacancy_of(in_game, "s09") == 10
    response = walk_in(in_game, 2)
    assert response.status_code == 200
    body = response.json()
    assert body["shop"]["id"] == "s09"
    assert (body["status"], body["party_size"]) == ("assigned", 2)
    assert body["game"]["id"] == REPLAY
    assert len(body["code"]) == 3 and body["code"][0].isalpha() and body["code"][1:].isdigit()
    assert body["hold_until"] > GAME.end_at.isoformat()
    assert vacancy_of(in_game, "s09") == 8


def test_빈자리가_같으면_목록에서_앞의_가게로_간다(in_game):
    set_vacancies(in_game, {"s12": 5, "s07": 5, "s15": 4})
    assert walk_in(in_game, 2).json()["shop"]["id"] == "s07"


def test_일행보다_적게_남은_가게와_빈자리를_넣지_않은_가게는_뺀다(in_game):
    set_vacancies(in_game, {"s03": 3, "s05": 2, "s06": 6})
    assert walk_in(in_game, 4).json()["shop"]["id"] == "s06"
    other = device_in(in_game.app, in_game)
    assert (
        walk_in(other, 3).json()["shop"]["id"] == "s03"
    )  # 6에서 4를 빼 2가 남은 s06은 3에 모자란다


def test_맞는_가게가_없으면_거절하고_기록을_남기지_않는다(in_game):
    set_vacancies(in_game, {"s05": 1})
    refused(walk_in(in_game, 2), 409, NO_SHOP)
    assert in_game.get("/api/walk-in").json()["assignments"] == []
    assert vacancy_of(in_game, "s05") == 1


def test_한_번에_한_곳만_받고_풀리면_다시_받는다(in_game):
    first = walk_in(in_game).json()
    refused(walk_in(in_game), 409, HAVE_ONE)
    assert (
        in_game.post(
            f"/api/shops/{first['shop']['id']}/assignments/{first['id']}/no-show"
        ).status_code
        == 200
    )
    again = walk_in(in_game)
    assert again.status_code == 200 and again.json()["id"] != first["id"]
    assert [item["status"] for item in in_game.get("/api/walk-in").json()["assignments"]] == [
        "released",
        "assigned",
    ]


def test_앉은_뒤와_결제한_뒤에도_더_받을_수_없다(in_game):
    made = walk_in(in_game).json()
    shop = made["shop"]["id"]
    in_game.post(f"/api/shops/{shop}/assignments/check-in", json={"id": made["id"]})
    refused(walk_in(in_game), 409, HAVE_ONE)
    in_game.post(f"/api/shops/{shop}/assignments/{made['id']}/payment", json={"food_amount": 30000})
    refused(walk_in(in_game), 409, HAVE_ONE)


def test_다른_기기는_같은_시연에서_따로_받는다(app, in_game):
    mine = walk_in(in_game).json()
    other = device_in(app, in_game)
    assert other.get("/api/walk-in").json()["assignments"] == []
    theirs = walk_in(other)
    assert theirs.status_code == 200 and theirs.json()["id"] != mine["id"]
    assert [item["id"] for item in in_game.get("/api/walk-in").json()["assignments"]] == [
        mine["id"]
    ]


def test_외야석을_예약한_기기도_받는다(client):
    offer(client, 2, 2, 1)
    assert reserve(client, 3).status_code == 200
    move(client, "in_game")
    assert walk_in(client).status_code == 200


def test_코드는_겹치지_않는다(app, in_game):
    codes = {walk_in(device_in(app, in_game)).json()["code"] for _ in range(5)}
    assert len(codes) == 5


def test_사장님의_오늘_손님에_배정된_손님이_보인다(in_game):
    made = walk_in(in_game).json()
    today = in_game.get("/api/shops/s09/today").json()
    mine = next(item for item in today["assignments"] if item["id"] == made["id"])
    assert (mine["code"], mine["status"], mine["party_size"]) == (made["code"], "assigned", 2)


def test_동시에_신청해도_빈자리_하나는_한_명만_받는다(app, in_game):
    set_vacancies(in_game, {"s09": 1})
    devices = [device_in(app, in_game) for _ in range(6)]
    with ThreadPoolExecutor(6) as pool:
        results = list(pool.map(lambda device: walk_in(device, 1), devices))
    assert sorted(result.status_code for result in results) == [200, 409, 409, 409, 409, 409]
    assert vacancy_of(in_game, "s09") == 0


# ---- 장면과 혼잡 멈춤 ----


@pytest.mark.parametrize(
    ("scene", "expected"),
    [
        ("week_before", "before"),
        ("day_before", "before"),
        ("entry", "before"),
        ("in_game", "open"),
        ("next_day", "after"),
    ],
)
def test_장면마다_상태가_다르고_열리지_않으면_거절한다(client, scene, expected):
    move(client, scene)
    body = client.get("/api/walk-in").json()
    assert body["status"] == expected
    assert body["game"]["id"] == REPLAY
    assert body["party_size"] == {"min": 1, "max": 6}
    assert body["assignments"] == []
    if expected != "open":
        refused(walk_in(client), 409, NOT_NOW)
        assert vacancy_of(client, "s09") in (None, 10)


def test_닫는_시각_뒤는_경기가_끝나지_않았어도_after다(app, in_game):
    start = GAME.start_at.replace(hour=21, minute=30)  # 경기 진행 중 장면이 23시 30분이 된다
    late = GAME.model_copy(update={"start_at": start, "end_at": start + timedelta(hours=4)})
    games = DATA.games.model_copy(
        update={"games": [late if g.id == REPLAY else g for g in DATA.games.games]}
    )
    app.state.data = replace(app.state.data, games=games)
    assert status(in_game) == "after"
    refused(walk_in(in_game), 409, NOT_NOW)


def test_붐빔이면_멈추고_거절한다(app, in_game):
    crowded(app, "붐빔")
    assert status(in_game) == "paused"
    refused(walk_in(in_game), 409, PAUSED)
    assert in_game.get("/api/walk-in").json()["assignments"] == []


def test_붐빔이_아니면_배정한다(app, in_game):
    crowded(app, "약간 붐빔")
    assert status(in_game) == "open"
    assert walk_in(in_game).status_code == 200


def test_멈춤보다_시간이_아님을_먼저_거절한다(app, client):
    crowded(app, "붐빔")
    move(client, "next_day")
    refused(walk_in(client), 409, NOT_NOW)


def test_혼잡_자료가_비어도_배정된다(app, in_game):
    app.state.data = replace(app.state.data, congestion=[])
    assert status(in_game) == "open"
    assert walk_in(in_game).status_code == 200
    assert in_game.get("/api/congestion").json() == {"game_day": [], "live": []}


def test_멈춤은_이미_받은_자리보다_먼저_거절한다(app, in_game):
    walk_in(in_game)
    crowded(app, "붐빔")
    refused(walk_in(in_game), 409, PAUSED)


def test_다음_날로_가면_확인_없는_배정은_풀리고_확인한_배정은_남는다(app, in_game):
    other = device_in(app, in_game)
    mine, theirs = walk_in(in_game).json(), walk_in(other).json()
    other.post(f"/api/shops/{theirs['shop']['id']}/assignments/check-in", json={"id": theirs["id"]})
    move(in_game, "next_day")
    assert [
        (item["id"], item["status"]) for item in in_game.get("/api/walk-in").json()["assignments"]
    ] == [(mine["id"], "released")]
    assert [
        (item["id"], item["status"]) for item in other.get("/api/walk-in").json()["assignments"]
    ] == [(theirs["id"], "seated")]


def test_앞_장면으로_돌아가면_아직_없는_배정은_빠진다(in_game):
    walk_in(in_game)
    move(in_game, "entry")
    assert in_game.get("/api/walk-in").json()["assignments"] == []


# ---- 입력 ----


@pytest.mark.parametrize("size", [0, 7, -1])
def test_일행_수가_범위_밖이면_422다(in_game, size):
    refused(walk_in(in_game, size), 422, "입력한 내용을 확인해 주세요.")


@pytest.mark.parametrize("size", [1, 6])
def test_일행_수의_끝값은_된다(in_game, size):
    assert walk_in(in_game, size).status_code == 200


def test_없는_경기는_404다(in_game):
    refused(walk_in(in_game, game="nope"), 404, "찾을 수 없습니다.")


def test_재생_경기가_아니면_409다(in_game):
    refused(walk_in(in_game, game=OTHER_GAME), 409, NOT_NOW)


# ---- 혼잡 ----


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


def test_경기_날이_아니면_혼잡은_빈_목록이다(client):
    for scene in ("week_before", "day_before", "next_day"):
        move(client, scene)
        assert client.get("/api/congestion").json() == {"game_day": [], "live": []}
