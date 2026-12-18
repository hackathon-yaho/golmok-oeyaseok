"""시연 가게 20곳(R-DATA-04).

서울시 일반음식점 인허가 정보(OA-16094)에서 잠실새내 먹자골목의 영업 중인 음식점을 고른다.

1. 영업상태가 `영업/정상`이다.
2. 도로명주소가 먹자골목 길(`ALLEY_ROADS`)에 있다.
3. 업태가 술과 안주를 파는 곳(`PUB_TYPES`)이다.
   가게가 평소 트는 TV 중계를 일행이 함께 보는 자리라서다. 업태가 `기타`인 가게는 고르지 않는다.
4. 상호로 보아 신고한 업태와 다른 음식을 파는 가게(`NOT_PUB_WORDS`)는 뺀다.
5. 좌표와 면적이 원본에 있다.
6. 면적이 큰 순으로 고르되, 지도에서 핀이 겹치지 않게 같은 건물에서는 하나만 고른다.

좌표는 원본의 X, Y(EPSG:5174)를 위도·경도(EPSG:4326)로 바꾼다.
고른 가게를 경도로 반씩 나눠 서쪽(야구장 쪽)을 홈팀 구역, 동쪽을 원정팀 구역으로 두고,
목록에는 두 구역을 번갈아 놓는다(홀수 번째가 홈팀 구역). 구역마다 면적이 큰 가게가 앞에 온다.
"""

import json
import re
from pathlib import Path

from pyproj import Transformer

SHOP_COUNT = 20
ALLEY_ROADS = ("백제고분로7길", "백제고분로9길", "올림픽로8길", "올림픽로10길", "올림픽로12길")
PUB_TYPES = ("호프/통닭", "정종/대포집/소주방", "통닭(치킨)", "식육(숯불구이)")
# 업태는 호프/통닭으로 신고했지만 상호로 보아 돈가스, 샤브샤브 같은 식사 전문점인 가게
NOT_PUB_WORDS = ("사보텐", "샤브샤브", "카츠", "마라탕", "보쌈")
ROAD_ADDRESS = re.compile(r"송파구 (\S+?(?:로|길))\s+(\d+(?:-\d+)?)")

_TO_WGS84 = Transformer.from_crs("EPSG:5174", "EPSG:4326", always_xy=True)


def load_licences(path: Path) -> list[dict]:
    return json.loads(path.read_text(encoding="utf-8"))["rows"]


def _area(row: dict) -> float:
    return float((row["SITEAREA"] or "0").replace(",", ""))


def _road_address(row: dict) -> tuple[str, str]:
    """도로명주소에서 (길 이름, '길 이름 건물번호')."""
    match = ROAD_ADDRESS.search(row["RDNWHLADDR"] or "")
    if not match:
        return "", ""
    return match.group(1), f"{match.group(1)} {match.group(2)}"


def to_lat_lng(x: float, y: float) -> tuple[float, float]:
    lng, lat = _TO_WGS84.transform(x, y)
    return round(lat, 6), round(lng, 6)


def candidates(rows: list[dict]) -> list[dict]:
    """조건 1~5를 채운 가게. 면적이 큰 순이다."""
    found = []
    for row in rows:
        road, address = _road_address(row)
        if (
            row["TRDSTATENM"] == "영업/정상"
            and road in ALLEY_ROADS
            and row["UPTAENM"] in PUB_TYPES
            and not any(word in row["BPLCNM"] for word in NOT_PUB_WORDS)
            and row["X"]
            and row["Y"]
            and _area(row) > 0
        ):
            lat, lng = to_lat_lng(float(row["X"]), float(row["Y"]))
            found.append(
                {
                    "name": row["BPLCNM"].strip(),
                    "category": row["UPTAENM"],
                    "address": address,
                    "lat": lat,
                    "lng": lng,
                    "area": _area(row),
                    "licence": row["MGTNO"],
                }
            )
    return sorted(found, key=lambda shop: (-shop["area"], shop["licence"]))


def pick(rows: list[dict], count: int = SHOP_COUNT) -> list[dict]:
    """`count`곳을 골라 구역을 번갈아 놓은 목록. 모양은 `data/shops.json` 그대로다."""
    picked, buildings, names = [], set(), set()
    for shop in candidates(rows):
        if shop["address"] in buildings or shop["name"] in names:
            continue
        buildings.add(shop["address"])
        names.add(shop["name"])
        picked.append(shop)
        if len(picked) == count:
            break
    if len(picked) < count:
        raise ValueError(f"조건에 맞는 가게가 {len(picked)}곳뿐이다")

    by_lng = sorted(picked, key=lambda shop: shop["lng"])
    home, away = by_lng[: count // 2], by_lng[count // 2 :]
    ordered = []
    for pair in zip(
        sorted(home, key=lambda shop: -shop["area"]),
        sorted(away, key=lambda shop: -shop["area"]),
        strict=True,
    ):
        ordered.extend(pair)
    return [
        {"id": f"s{i:02d}"} | {k: shop[k] for k in ("name", "category", "address", "lat", "lng")}
        for i, shop in enumerate(ordered, start=1)
    ]
