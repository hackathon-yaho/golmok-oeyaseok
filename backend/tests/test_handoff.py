"""AI가 넘긴 파일이 잘못되면 서버가 뜨지 않고, 어느 파일인지 알려 준다."""

import json
import shutil

import pytest

from app.config import settings
from app.handoff import load_handoff


@pytest.fixture
def data_dir(tmp_path):
    return shutil.copytree(settings.data_dir, tmp_path / "data")


def edit(data_dir, name, change):
    path = data_dir / name
    value = json.loads(path.read_text(encoding="utf-8"))
    path.write_text(json.dumps(change(value) or value), encoding="utf-8")


def replay(data):
    return next(game for game in data["games"] if game["id"] == data["replay_game_id"])


def test_저장소의_자료로_서버가_뜬다():
    data = load_handoff(settings.data_dir)
    assert len(data.shops) == 20
    assert all(shop.category for shop in data.shops)


def swap_lat_lng(shops):
    shops[3]["lat"], shops[3]["lng"] = shops[3]["lng"], shops[3]["lat"]


@pytest.mark.parametrize(
    "change",
    [
        pytest.param(lambda shops: shops[:19], id="가게가 19곳"),
        pytest.param(lambda shops: shops[1].update(id=shops[0]["id"]), id="겹친 id"),
        pytest.param(lambda shops: shops[0].update(category=" "), id="빈 업종"),
        pytest.param(lambda shops: shops[0].update(lng=206980, lat=445300), id="바꾸지 않은 좌표"),
        pytest.param(swap_lat_lng, id="위도와 경도가 뒤바뀜"),
        pytest.param(lambda shops: shops[0].pop("lat") and None, id="좌표가 없음"),
    ],
)
def test_가게_자료가_틀리면_뜨지_않는다(data_dir, change):
    edit(data_dir, "shops.json", change)
    with pytest.raises(ValueError, match="shops.json"):
        load_handoff(data_dir)


def all_crowded(points):
    for point in points:
        point["level"] = "붐빔"


@pytest.mark.parametrize(
    "change",
    [
        pytest.param(lambda points: points[0].update(level="매우 붐빔"), id="모르는 단계"),
        pytest.param(lambda points: points[0].update(place="강남역"), id="모르는 장소"),
        pytest.param(all_crowded, id="경기 진행 중에 붐빔이라 예약이 멈춤"),
    ],
)
def test_혼잡_자료가_틀리면_뜨지_않는다(data_dir, change):
    edit(data_dir, "congestion.json", change)
    with pytest.raises(ValueError, match="congestion.json"):
        load_handoff(data_dir)


def test_혼잡은_그_시각까지_나온_마지막_단계다():
    data = load_handoff(settings.data_dir)
    first, last = sorted(
        (point for point in data.congestion if point.place == "잠실새내역"),
        key=lambda point: point.at,
    )
    assert data.congestion_level("잠실새내역", first.at) == first.level
    assert data.congestion_level("잠실새내역", last.at) == last.level
    assert data.congestion_level("잠실새내역", first.at.replace(hour=1)) is None


@pytest.mark.parametrize(
    "change",
    [
        pytest.param(
            lambda data: replay(data)["week_before"].update(is_overflow=False), id="넘치지 않음"
        ),
        pytest.param(
            lambda data: replay(data).update(start_at="2026-04-03T14:00:00+09:00"), id="낮 경기"
        ),
        pytest.param(
            lambda data: replay(data).update(end_at="2026-04-03T20:30:00+09:00"),
            id="경기 진행 중 장면보다 먼저 끝남",
        ),
        pytest.param(
            lambda data: data["games"][0].update(end_at=data["games"][0]["start_at"]),
            id="종료가 시작보다 늦지 않음",
        ),
    ],
)
def test_경기_자료가_틀리면_뜨지_않는다(data_dir, change):
    edit(data_dir, "games.json", lambda data: change(data) and None)
    with pytest.raises(ValueError, match="games.json"):
        load_handoff(data_dir)


def test_재생_경기는_요일을_가리지_않는다(data_dir):
    edit(
        data_dir,
        "games.json",
        lambda data: replay(data).update(
            start_at="2026-04-04T18:30:00+09:00", end_at="2026-04-04T21:30:00+09:00"
        ),
    )
    assert load_handoff(data_dir).games.replay_game.start_at.weekday() == 5
