"""서울 생활인구(250m, OA-22784)로 만드는 두 파일.

1. `congestion.json`: 2026년 잠실 경기 날마다 장소별·시간별 혼잡 단계(R-DATA-03).
2. `street_flow.json`: 달별 골목 흐름(R-RPT-05).

입력은 생활인구 원본에서 구역별·시간별로 합한 집계 파일이다.
하루 단위 값이 들어 있어 저장소에 넣지 않는다(R-DATA-07). 형식은 다음과 같고,
0~9시는 집계에서 빠져 0으로 들어 있다.

    {"zones": {구역: [격자...]}, "days": {"YYYYMMDD": {구역: [0~23시 인구 24개]}}}

넘기는 값에는 경기 하루의 인구 숫자가 없다. 혼잡은 단계 이름만, 골목 흐름은 달 평균만 넘긴다.
"""

import datetime as dt
import json
from collections.abc import Iterable
from pathlib import Path
from statistics import mean, median

import numpy as np
import pandas as pd

from golmok_ai.forecast import VENUE_CAPACITY

# 장소 이름(실시간 도시데이터) → 집계 파일의 구역.
# 잠실새내는 상권 '잠실새내역(신천)'(OA-15560)의 격자에서 경기장 격자를 뺀 골목 구역이다.
PLACES = {"잠실새내역": "잠실새내", "잠실종합운동장": "경기장"}
LEVELS = ("여유", "보통", "약간 붐빔", "붐빔")
LEVEL_PERCENTILES = (50, 90, 99)  # 시즌 10~23시 분포에서 이 백분위 이하면 앞 단계
HOURS = range(10, 24)

ALLEY = "잠실새내"
STADIUM = "경기장"
CONTROLS = ("건대입구역", "왕십리역", "천호역")  # 비교 상권(주요 121장소 영역)
EVENING = (19, 20, 21)  # 저녁 7~10시
MIN_DAYS = 3
# 2026년 평일 공휴일과 대체공휴일. 평일 비교에서 뺀다.
HOLIDAYS = {
    "2026-05-01", "2026-05-05", "2026-05-25", "2026-06-03", "2026-07-17", "2026-08-17",
    "2026-09-24", "2026-09-25", "2026-09-28", "2026-10-05", "2026-10-09",
}  # fmt: skip

FLOW_LABEL = "저녁 7~10시 골목 인구"


def load_days(path: Path) -> dict[str, dict[str, list[float]]]:
    """집계 파일을 읽어 날짜(YYYY-MM-DD)를 열쇠로 돌려준다."""
    days = json.loads(path.read_text(encoding="utf-8"))["days"]
    return {f"{d[:4]}-{d[4:6]}-{d[6:]}": zones for d, zones in days.items()}


# ---------- 혼잡 단계 ----------


def level_cuts(days: dict, zone: str) -> list[float]:
    values = [z[zone][h] for z in days.values() for h in HOURS if z[zone][h] > 0]
    return [float(np.percentile(values, q)) for q in LEVEL_PERCENTILES]


def level_of(value: float, cuts: list[float]) -> str:
    for name, cut in zip(LEVELS, cuts, strict=False):
        if value <= cut:
            return name
    return LEVELS[-1]


def congestion(days: dict, game_days: Iterable[str]) -> list[dict]:
    """경기 날마다 장소별·시간별 단계. 시각마다 그 시각부터 다음 시각까지의 단계다.

    재생 경기 날뿐 아니라 화면에 보이는 다른 경기 날에도 쓰게 경기 날을 모두 받는다.
    단계를 가르는 경계는 집계 전체에서 장소마다 한 번 정하므로 날마다 같다.
    """
    cuts = {zone: level_cuts(days, zone) for zone in PLACES.values()}
    points = []
    for day in sorted(set(game_days)):
        for place, zone in PLACES.items():
            for h in HOURS:
                value = days[day][zone][h]
                if value > 0:
                    at = f"{day}T{h:02d}:00:00+09:00"
                    points.append({"place": place, "at": at, "level": level_of(value, cuts[zone])})
    return points


# ---------- 달별 골목 흐름 ----------


def _evening(days: dict, day: str, zones: tuple[str, ...]) -> float:
    return sum(mean(days[day][z][h] for h in EVENING) for z in zones)


def classify_days(days: dict, season_games: pd.DataFrame) -> tuple[list[str], list[str]]:
    """경기 날과 경기 없는 날.

    경기 날: 화~금(공휴일 제외)에 18시 이후 시작한 잠실 경기가 있는 날.
    경기 없는 날: 월~금(공휴일 제외)에 잠실 경기가 없는 날.
    다만 경기장에 사람이 모인 날(다른 행사, 취소 전 입장)은 뺀다.
    기준은 경기 없는 월요일 경기장 저녁 인구의 중앙값 + 5 × 강건 표준편차(1.4826 × MAD)다.
    """
    starts = dict(zip(season_games["date"], season_games["start_time"], strict=True))
    first, last = min(starts), max(starts)
    game, no_game = [], []
    for day in sorted(days):
        weekday = dt.date.fromisoformat(day).weekday()
        if not first <= day <= last or day in HOLIDAYS or weekday > 4:
            continue
        if day in starts:
            if weekday >= 1 and starts[day] >= "18:00":
                game.append(day)
        else:
            no_game.append(day)

    mondays = [
        _evening(days, d, (STADIUM,)) for d in no_game if dt.date.fromisoformat(d).weekday() == 0
    ]
    center = median(mondays)
    spread = 1.4826 * median(abs(v - center) for v in mondays)
    no_game = [d for d in no_game if _evening(days, d, (STADIUM,)) <= center + 5 * spread]
    return game, no_game


def _comparison(days, label, picked, base_label, base) -> dict | None:
    if len(picked) < MIN_DAYS or len(base) < MIN_DAYS:
        return None
    value = mean(_evening(days, d, (ALLEY,)) for d in picked)
    base_value = mean(_evening(days, d, (ALLEY,)) for d in base)
    control = mean(_evening(days, d, CONTROLS) for d in picked)
    control_base = mean(_evening(days, d, CONTROLS) for d in base)
    difference = ((value / base_value) / (control / control_base) - 1) * 100
    return {
        "label": label,
        "value": int(round(value, -1)),
        "base_label": base_label,
        "base_value": int(round(base_value, -1)),
        "difference": round(difference, 1),
    }


def street_flow(days: dict, season_games: pd.DataFrame) -> list[dict]:
    """달마다 골목 저녁 인구를 견준다. 비교 상권이 변한 비율만큼을 빼고 골목만의 차이(%)를 낸다.

    개막이 3월 말이라 3월의 며칠은 4월에 합친다.
    어느 쪽이든 날이 `MIN_DAYS`보다 적은 비교는 내지 않는다.
    """
    game, no_game = classify_days(days, season_games)
    attendance = dict(zip(season_games["date"], season_games["attendance"], strict=True))

    def month_of(day: str) -> str:
        return max(day[:7], f"{day[:4]}-04")

    months = sorted({month_of(d) for d in game + no_game})
    flow = []
    for month in months:
        g = [d for d in game if month_of(d) == month]
        k = [d for d in no_game if month_of(d) == month]
        sellout = [d for d in g if attendance[d] >= VENUE_CAPACITY]
        other = [d for d in g if attendance[d] < VENUE_CAPACITY]
        comparisons = [
            c
            for c in (
                _comparison(days, "경기 날", g, "경기 없는 날", k),
                _comparison(days, "매진 날", sellout, "비매진 날", other),
            )
            if c is not None
        ]
        if comparisons:
            measure = {"label": FLOW_LABEL, "unit": "명", "comparisons": comparisons}
            flow.append({"month": month, "measures": [measure]})
    return flow
