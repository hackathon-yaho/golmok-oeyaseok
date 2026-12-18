"""시연 가게, 혼잡 단계, 달별 골목 흐름. 형식은 backend/app/handoff.py와 같아야 한다."""

import json
from collections import Counter

import pandas as pd
import pytest

from golmok_ai import population, shops
from golmok_ai.build import DATA_DIR, LICENCES


@pytest.fixture(scope="module")
def picked():
    return shops.pick(shops.load_licences(LICENCES))


def test_시연_가게는_서로_다른_건물의_20곳이다(picked):
    assert len(picked) == shops.SHOP_COUNT
    assert [shop["id"] for shop in picked] == [f"s{i:02d}" for i in range(1, 21)]
    assert len({shop["address"] for shop in picked}) == 20
    assert len({shop["name"] for shop in picked}) == 20
    for shop in picked:
        assert set(shop) == {"id", "name", "category", "address", "lat", "lng"}
        assert shop["category"] in shops.PUB_TYPES and shop["category"] != "기타"
        assert not any(word in shop["name"] for word in shops.NOT_PUB_WORDS)
        # backend가 받는 범위(잠실새내)
        assert 37.50 <= shop["lat"] <= 37.52 and 127.07 <= shop["lng"] <= 127.10


def test_홀수_번째는_서쪽_홈팀_구역이고_짝수_번째는_동쪽_원정팀_구역이다(picked):
    home, away = picked[0::2], picked[1::2]
    assert max(shop["lng"] for shop in home) <= min(shop["lng"] for shop in away)


def test_좌표는_EPSG5174를_위도_경도로_바꾼다():
    # 인허가 정보의 '잠실동 10'(서울종합운동장) 좌표가
    # 올림픽주경기장 근처(37.5158, 127.0728)에 온다.
    # EPSG:2097로 보면 경도가 240m쯤 서쪽(127.0701)으로 어긋난다.
    lat, lng = shops.to_lat_lng(206_383.829438022, 446_030.128073052)
    assert abs(lat - 37.5158) < 0.002 and abs(lng - 127.0728) < 0.002


def _series(values_by_day: dict[str, dict[str, float]]) -> dict:
    """하루의 구역별 값을 10~23시에 같게 넣은 집계."""
    zones = ("잠실새내", "경기장", *population.CONTROLS)
    return {
        day: {z: [0.0] * 10 + [float(values[z])] * 14 for z in zones}
        for day, values in values_by_day.items()
    }


@pytest.mark.parametrize(
    ("value", "level"),
    [(5, "여유"), (10, "여유"), (15, "보통"), (25, "약간 붐빔"), (30, "약간 붐빔"), (31, "붐빔")],
)
def test_혼잡_단계는_백분위_경계_이하면_앞_단계다(value, level):
    assert population.level_of(value, [10, 20, 30]) == level


def test_경기_날마다_두_장소의_시간별_혼잡_단계를_만든다():
    zones = ("잠실새내", "경기장", *population.CONTROLS)
    start = pd.Timestamp("2026-04-01")
    days = _series(
        {(start + pd.Timedelta(days=i)).date().isoformat(): dict.fromkeys(zones, i + 1)
         for i in range(100)}
    )  # fmt: skip
    top, bottom = "2026-07-09", "2026-04-01"  # 값이 100인 날, 1인 날
    points = population.congestion(days, [top])

    assert len(points) == 2 * 14
    assert {p["place"] for p in points} == {"잠실새내역", "잠실종합운동장"}
    assert {p["level"] for p in points} == {"붐빔"}
    assert points[0]["at"] == f"{top}T10:00:00+09:00"
    assert points[-1]["at"] == f"{top}T23:00:00+09:00"

    # 여러 날을 주면 날짜 순으로 잇고, 경계는 날마다 같아 한 날만 줄 때와 단계가 같다.
    both = population.congestion(days, [top, bottom, top])
    assert len(both) == 2 * 2 * 14
    assert [p["at"][:10] for p in both] == [bottom] * 28 + [top] * 28
    assert both[28:] == points
    assert {p["level"] for p in both[:28]} == {"여유"}


def test_넘긴_혼잡은_2026년_잠실_경기_날마다_두_장소_14시간이_있다():
    """재생 경기 날만이 아니라 화면에 보이는 다른 경기 날에도 쓴다."""
    games = json.loads((DATA_DIR / "games.json").read_text(encoding="utf-8"))
    points = json.loads((DATA_DIR / "congestion.json").read_text(encoding="utf-8"))
    if games["source"] != "real":
        pytest.skip("샘플 경기 자료에는 혼잡을 경기 날마다 만들지 않는다")
    per_day = Counter(p["at"][:10] for p in points)
    game_days = {game["start_at"][:10] for game in games["games"]}
    assert set(per_day) == game_days
    assert set(per_day.values()) == {2 * len(population.HOURS)}
    assert games["replay_game_id"][:10] in per_day


def test_달별_골목_흐름은_비교_상권의_변화를_뺀다():
    alley = {"2026-05-05": 0}  # 공휴일은 쓰지 않는다
    rows = []
    for day in pd.date_range("2026-05-01", "2026-05-31"):
        date = day.date().isoformat()
        weekday = day.weekday()
        if weekday > 4 or date in population.HOLIDAYS:
            continue
        has_game = weekday in (1, 2, 3)
        sellout = has_game and day.day % 2 == 0
        if has_game:
            rows.append({"date": date, "start_time": "18:30",
                         "attendance": 23_750 if sellout else 20_000})  # fmt: skip
        alley[date] = 2_200 if sellout else 2_100 if has_game else 2_000
    days = _series(
        {
            d: {"잠실새내": v, "경기장": 100, **{c: 1_000 for c in population.CONTROLS}}
            for d, v in alley.items()
        }
    )
    # 경기 날에는 비교 상권도 5% 늘었다
    for d in (r["date"] for r in rows):
        for c in population.CONTROLS:
            days[d][c] = [0.0] * 10 + [1_050.0] * 14
    flow = population.street_flow(days, pd.DataFrame(rows))

    assert [m["month"] for m in flow] == ["2026-05"]
    game, sellout = flow[0]["measures"][0]["comparisons"]
    assert (game["label"], game["base_label"]) == ("경기 날", "경기 없는 날")
    game_alley = [alley[r["date"]] for r in rows]
    game_mean = sum(game_alley) / len(game_alley)
    # 경기 날 골목 증가율에서 비교 상권 증가율(5%)만큼을 뺀다
    expected = round((game_mean / 2_000 / 1.05 - 1) * 100, 1)
    assert (game["base_value"], game["difference"]) == (2_000, expected)
    # 매진 날과 비매진 날에는 비교 상권이 같아 골목의 차이가 그대로 남는다
    assert (sellout["value"], sellout["base_value"], sellout["difference"]) == (2_200, 2_100, 4.8)
