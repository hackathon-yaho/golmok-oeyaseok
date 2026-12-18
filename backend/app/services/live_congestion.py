"""서울시 실시간 도시데이터의 혼잡. 화면 위쪽 띠에만 쓰고 예약이나 배정에는 쓰지 않는다."""

import asyncio
import logging
import time
from urllib.parse import quote

import httpx

from app import rules
from app.services.walk_in import PLACES

log = logging.getLogger(__name__)

URL = "http://openapi.seoul.go.kr:8088/{key}/json/citydata_ppltn/1/5/{place}"  # https가 없다
LEVELS = ("여유", "보통", "약간 붐빔", "붐빔")

# 시연 시계와 상관없다. 시험에서 바꿔 끼운다.
clock = time.monotonic
transport: httpx.AsyncBaseTransport | None = None


class LiveCongestion:
    def __init__(self) -> None:
        self.seen: dict[str, tuple[str, float]] = {}  # 장소 -> (단계, 받은 때)

    def levels(self) -> list[tuple[str, str]]:
        limit = rules.LIVE_STALE_AFTER.total_seconds()
        seen = [(place, self.seen[place]) for place in PLACES if place in self.seen]
        return [(place, level) for place, (level, at) in seen if clock() - at <= limit]


async def fetch_level(http: httpx.AsyncClient, key: str, place: str) -> str | None:
    # 요청 주소에 키가 있어 예외 문장을 남기지 않는다. 장소와 예외 이름만 적는다.
    try:
        async with asyncio.timeout(rules.LIVE_TIMEOUT.total_seconds()):
            response = await http.get(URL.format(key=key, place=quote(place)))
        response.raise_for_status()
        row = response.json()["SeoulRtd.citydata_ppltn"][0]
        if row["AREA_NM"] == place and row["AREA_CONGEST_LVL"] in LEVELS:
            return row["AREA_CONGEST_LVL"]
        log.warning("실시간 혼잡 %s: 받은 값을 쓸 수 없습니다", place)
    except httpx.HTTPStatusError as error:
        log.warning("실시간 혼잡 %s: 상태 코드 %s", place, error.response.status_code)
    except Exception as error:
        log.warning("실시간 혼잡 %s: %s", place, type(error).__name__)
    return None


async def poll_forever(live: LiveCongestion, key: str) -> None:
    async with httpx.AsyncClient(transport=transport) as http:
        while True:
            for place in PLACES:
                if level := await fetch_level(http, key, place):
                    live.seen[place] = (level, clock())
            await asyncio.sleep(rules.LIVE_EVERY.total_seconds())


def start(live: LiveCongestion, key: str) -> asyncio.Task[None] | None:
    """키가 없으면 띄우지 않는다."""
    if not key:
        return None
    # httpx는 INFO에 요청 주소(키가 들어 있다)를 찍는다.
    for name in ("httpx", "httpcore"):
        logging.getLogger(name).setLevel(logging.WARNING)
    return asyncio.create_task(poll_forever(live, key))
