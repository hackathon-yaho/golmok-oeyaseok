"""따라 해 보기 5단계: 경기 다음 날 리포트와 달별 골목 흐름."""

from dataclasses import replace

import pytest
from helpers import OTHER_GAME, REPLAY, device_in, move, offer, refused, reserve

from app.handoff import FlowComparison, FlowMeasure, StreetFlow

NOT_FOUND = "찾을 수 없습니다."
KEYS = "offered reserved seated occupancy payment_count payment_amount".split()
PATHS = "demo games shops reservations congestion reports street-flow mail".split()


def numbers(client, shop=None):
    report = client.get(f"/api/reports/{REPLAY}").json()
    row = (
        report["total"]
        if shop is None
        else next(item for item in report["shops"] if item["shop"]["id"] == shop)
    )
    return tuple(row[key] for key in KEYS)


def round_trip(client):
    """s01에 내놓고, 3명이 예약하고, 입장 확인과 결제 뒤, 경기 중 s05를 2명 예약해 오지 않는다."""
    offer(client, 2, 2, 1)
    reserve(client, 3)
    move(client, "entry")
    guest = client.get("/api/shops/s01/today").json()["reservations"][0]
    assert client.post("/api/shops/s01/reservations/check-in", json={"id": guest["id"]}).is_success
    pay = client.post(
        f"/api/shops/s01/reservations/{guest['id']}/payment", json={"food_amount": 62000}
    )
    assert pay.is_success
    move(client, "in_game")
    assert reserve(client, 2, shop="s05").is_success
    move(client, "next_day")


# ---- 나오는 때 ----


@pytest.mark.parametrize("scene", ["week_before", "day_before", "entry", "in_game"])
def test_다음_날_전에는_리포트가_없다(client, scene):
    move(client, scene)
    assert client.get("/api/reports").json() == []
    refused(client.get(f"/api/reports/{REPLAY}"), 404, NOT_FOUND)
    assert client.get("/api/shops/s01/reports").json() == []


def test_다음_날에는_재생_경기_하나의_리포트가_나온다(client):
    move(client, "next_day")
    games = client.get("/api/reports").json()
    assert [game["id"] for game in games] == [REPLAY]
    assert set(games[0]) == {"id", "start_at", "home", "away"}
    report = client.get(f"/api/reports/{REPLAY}").json()
    assert report["game"] == games[0]
    assert [item["shop"]["id"] for item in report["shops"]] == [f"s{n:02d}" for n in range(1, 21)]


def test_재생_경기가_아니거나_없는_경기는_404(client):
    move(client, "next_day")
    refused(client.get(f"/api/reports/{OTHER_GAME}"), 404, NOT_FOUND)
    refused(client.get("/api/reports/none"), 404, NOT_FOUND)
    refused(client.get("/api/shops/none/reports"), 404, NOT_FOUND)


# ---- 숫자 ----


def test_새_시연을_다음_날로_옮긴_합계(client):
    move(client, "next_day")
    assert numbers(client) == (376, 244, 230, 61, 67, 4701000)


def test_새_시연의_빈_가게는_착석률이_없다(client):
    move(client, "next_day")
    assert numbers(client, "s01") == (0, 0, 0, None, 0, 0)


def test_한_바퀴_돈_뒤의_숫자(client):
    round_trip(client)
    assert numbers(client) == (394, 249, 233, 59, 68, 4763000)
    assert numbers(client, "s01") == (18, 3, 3, 17, 1, 62000)
    penalty = client.get("/api/reservations").json()["penalty"]
    assert (penalty["no_show_count"], penalty["is_warned"], penalty["suspended_until"]) == (
        1,
        True,
        None,
    )


def test_합계의_착석률은_더한_값으로_다시_낸다(client):
    move(client, "next_day")
    total = client.get(f"/api/reports/{REPLAY}").json()["total"]
    assert total["occupancy"] == round(100 * total["seated"] / total["offered"])


def test_취소한_예약은_빠지고_오지_않은_예약은_예약에만_있다(client):
    offer(client, 2, 2, 1)
    made = reserve(client, 3).json()
    assert client.post(f"/api/reservations/{made['id']}/cancel").is_success
    assert reserve(client, 2).is_success
    move(client, "next_day")
    assert numbers(client, "s01")[1:3] == (2, 0)  # 예약 2명, 오지 않았으니 착석 0


def test_경기_중에_줄여도_가장_많이_내놓은_자리로_센다(client):
    offer(client, 2, 2, 1)
    move(client, "in_game")
    assert offer(client, 1, 0, 0).is_success
    assert offer(client, 0, 0, 1).is_success  # 두 번 줄여도 18
    move(client, "next_day")
    assert numbers(client, "s01")[0] == 18


def test_경기_중에_늘리면_늘어난_값으로_세고_착석률을_낸다(app, client):
    offer(client, 1, 2, 0)  # 시작할 때 10자리
    move(client, "in_game")
    assert offer(client, 2, 4, 0).is_success  # 20자리
    for party in (4, 4, 4, 3):
        made = reserve(device_in(app, client), party).json()
        check_in = client.post("/api/shops/s01/reservations/check-in", json={"id": made["id"]})
        assert check_in.is_success
    move(client, "next_day")
    assert numbers(client, "s01")[:4] == (20, 15, 15, 75)


def test_경기_중에_늘렸다_줄여도_늘렸던_값으로_센다(client):
    offer(client, 0, 2, 0)
    move(client, "in_game")
    assert offer(client, 0, 4, 0).is_success
    assert offer(client, 0, 2, 0).is_success
    move(client, "next_day")
    assert numbers(client, "s01")[0] == 16


def test_경기_중에_처음_내놓은_가게도_그_값으로_센다(client):
    move(client, "in_game")
    assert offer(client, 2, 0, 0).is_success
    move(client, "next_day")
    assert numbers(client, "s01")[0] == 4


def test_일주일_전으로_돌아가_새로_내놓으면_그_값이_된다(client):
    offer(client, 2, 2, 1)
    move(client, "in_game")
    assert offer(client, 1, 0, 0).is_success
    move(client, "week_before")
    assert offer(client, 0, 1, 0).is_success
    move(client, "in_game")
    move(client, "next_day")
    assert numbers(client, "s01")[0] == 4  # 앞서 18이었던 것은 시작 전에 다시 내놓아 지워졌다


def test_내_가게_리포트는_경기별_리포트의_그_가게_줄과_같다(client):
    round_trip(client)
    mine = client.get("/api/shops/s01/reports").json()
    assert [item["game"]["id"] for item in mine] == [REPLAY]
    assert tuple(mine[0]["numbers"][key] for key in KEYS) == numbers(client, "s01")


# ---- 달별 골목 흐름 ----


def test_자료가_비어_있으면_달_목록도_비어_있다(client):
    assert client.get("/api/street-flow").json() == []
    refused(client.get("/api/street-flow/2026-04"), 404, NOT_FOUND)


def test_자료가_있으면_달_목록과_내용을_내보낸다(app, client):
    comparison = FlowComparison(
        label="가게", value=1.5, base_label="비교", base_value=0.5, difference=1.0
    )
    flows = [
        StreetFlow(
            month=month, measures=[FlowMeasure(label="매출", unit="%", comparisons=[comparison])]
        )
        for month in ("2026-04", "2026-03")
    ]
    app.state.data = replace(app.state.data, street_flow=flows)
    assert client.get("/api/street-flow").json() == ["2026-04", "2026-03"]
    assert client.get("/api/street-flow/2026-03").json() == flows[1].model_dump(mode="json")
    refused(client.get("/api/street-flow/2026-05"), 404, NOT_FOUND)


# ---- 화면이 기다리는 경로 ----


def test_화면이_쓰는_아홉_경로가_모두_있다(client):
    paths = client.get("/api/openapi.json").json()["paths"]
    for name in PATHS:
        assert any(path == f"/api/{name}" or path.startswith(f"/api/{name}/") for path in paths), (
            name
        )


def test_착석률의_반은_올린다():
    from app.services.reports import ReportNumbers, with_occupancy

    assert with_occupancy(ReportNumbers(offered=8, seated=1)).occupancy == 13
