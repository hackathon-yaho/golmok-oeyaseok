"""서울시 실시간 혼잡. 바깥으로 나가지 않고 `httpx.MockTransport`로 받는다."""

import asyncio
import logging
import time
import warnings
from contextlib import ExitStack
from datetime import timedelta
from urllib.parse import unquote

import httpx
import pytest
from fastapi.testclient import TestClient
from helpers import TEST_DATA_DIR

from app import rules
from app.config import Settings
from app.main import create_app
from app.services import live_congestion

KEY = "SECRET-KEY-123"
NEW, STADIUM = "잠실새내역", "잠실종합운동장"


def body(place, level):
    return {"SeoulRtd.citydata_ppltn": [{"AREA_NM": place, "AREA_CONGEST_LVL": level}]}


class Api:
    """장소마다 답을 정해 두는 가짜 API. 부른 장소를 적어 둔다."""

    def __init__(self):
        self.answers = {NEW: ("보통", 200), STADIUM: ("붐빔", 200)}
        self.calls = []
        self.urls = []

    def __call__(self, request):
        place = unquote(request.url.path.rsplit("/", 1)[-1])
        self.calls.append(place)
        self.urls.append(str(request.url))
        what, status = self.answers[place]
        if what == "refuse":
            raise httpx.ConnectError(f"실패 {request.url}")
        if what == "notjson":
            return httpx.Response(status, text="<html>")
        if isinstance(what, dict):
            return httpx.Response(status, json=what)
        return httpx.Response(status, json=body(place, what))


@pytest.fixture
def api(monkeypatch):
    api = Api()
    monkeypatch.setattr(live_congestion, "transport", httpx.MockTransport(api))
    monkeypatch.setattr(rules, "LIVE_EVERY", timedelta(milliseconds=10))
    return api


def make_app(tmp_path, key=KEY):
    return create_app(
        Settings(
            _env_file=None,
            database_path=tmp_path / "t.db",
            data_dir=TEST_DATA_DIR,
            frontend_dist=tmp_path / "no-dist",
            seoul_api_key=key,
        )
    )


def live_of(client):
    return client.get("/api/congestion").json()["live"]


def wait_for(client, expected, seconds=3):
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        if live_of(client) == expected:
            return
        time.sleep(0.01)
    assert live_of(client) == expected


def entries(*pairs):
    return [{"place": place, "level": level} for place, level in pairs]


@pytest.fixture
def start(api, tmp_path):
    """서버를 띄운다. 가짜 API의 답은 띄우기 전에 정해 둔다."""
    with ExitStack() as stack:

        def start():
            client = stack.enter_context(TestClient(make_app(tmp_path)))
            client.get("/api/demo")
            return client

        yield start


def test_두_곳의_단계가_순서대로_나온다(api, start):
    live_client = start()
    wait_for(live_client, entries((NEW, "보통"), (STADIUM, "붐빔")))
    assert api.urls[0] == (
        f"http://openapi.seoul.go.kr:8088/{KEY}/json/citydata_ppltn/1/5/"
        "%EC%9E%A0%EC%8B%A4%EC%83%88%EB%82%B4%EC%97%AD"
    )


BAD = [
    (
        "다른 이름",
        {"SeoulRtd.citydata_ppltn": [{"AREA_NM": "강남역", "AREA_CONGEST_LVL": "보통"}]},
        200,
    ),
    ("모르는 단계", "아주 붐빔", 200),
    ("오류 응답", {"RESULT": {"CODE": "INFO-200"}}, 200),
    ("500", "보통", 500),
    ("JSON이 아님", "notjson", 200),
    ("연결 실패", "refuse", 200),
]


@pytest.mark.parametrize(("name", "what", "status"), BAD, ids=[b[0] for b in BAD])
def test_한_곳이_틀리면_그_곳만_빠진다(api, start, name, what, status):
    api.answers[NEW] = (what, status)
    live_client = start()
    wait_for(live_client, entries((STADIUM, "붐빔")))


def test_받은_뒤_실패하면_앞의_값이_남고_삼십분이_지나면_빠진다(api, start, monkeypatch):
    live_client = start()
    wait_for(live_client, entries((NEW, "보통"), (STADIUM, "붐빔")))
    now = time.monotonic()
    monkeypatch.setattr(live_congestion, "clock", lambda: now)
    api.answers[NEW] = ("refuse", 200)
    time.sleep(0.1)
    wait_for(live_client, entries((NEW, "보통"), (STADIUM, "붐빔")))  # 시계가 멈춰 있다
    # 시계를 30분 넘게 옮기면 못 받는 곳만 빠진다. 받는 곳은 계속 새로 받는다.
    monkeypatch.setattr(live_congestion, "clock", lambda: now + 30 * 60 + 1)
    wait_for(live_client, entries((STADIUM, "붐빔")))


def test_삼십분_바로_안에서는_남는다(api, start, monkeypatch):
    live_client = start()
    wait_for(live_client, entries((NEW, "보통"), (STADIUM, "붐빔")))
    api.answers[NEW] = ("refuse", 200)
    api.answers[STADIUM] = ("refuse", 200)
    time.sleep(0.1)
    times = [at for _, at in live_client.app.state.live.seen.values()]
    first, last = min(times), max(times)
    monkeypatch.setattr(live_congestion, "clock", lambda: first + 30 * 60)
    assert len(live_of(live_client)) == 2
    monkeypatch.setattr(live_congestion, "clock", lambda: last + 30 * 60 + 1)
    assert live_of(live_client) == []


def test_실패한_다음에도_다시_받는다(api, start):
    api.answers[NEW] = ("refuse", 200)
    live_client = start()
    wait_for(live_client, entries((STADIUM, "붐빔")))
    api.answers[NEW] = ("여유", 200)
    wait_for(live_client, entries((NEW, "여유"), (STADIUM, "붐빔")))


def test_키가_없으면_바깥으로_나가지_않는다(api, tmp_path):
    with TestClient(make_app(tmp_path, key="")) as client:
        client.get("/api/demo")
        time.sleep(0.1)
        assert live_of(client) == []
    assert api.calls == []


def test_키가_로그에_남지_않는다(api, tmp_path, caplog):
    caplog.set_level(logging.INFO)
    api.answers[NEW] = ("refuse", 200)
    api.answers[STADIUM] = ("notjson", 500)
    with TestClient(make_app(tmp_path)) as client:
        client.get("/api/demo")
        time.sleep(0.1)
    assert api.calls
    assert KEY not in caplog.text
    assert "실시간 혼잡" in caplog.text  # 실패는 남는다


def test_꺼질_때_작업이_경고_없이_끝난다(api, tmp_path):
    with warnings.catch_warnings():
        warnings.simplefilter("error")
        app = make_app(tmp_path)
        with TestClient(app) as client:
            client.get("/api/demo")
            wait_for(client, entries((NEW, "보통"), (STADIUM, "붐빔")))
            task = app.state.live_task
        assert task.done()
        assert task.cancelled()


def test_느린_API를_기다리는_동안에도_서버가_뜬다(tmp_path, monkeypatch):
    async def slow(request):
        await asyncio.sleep(30)

    monkeypatch.setattr(live_congestion, "transport", httpx.MockTransport(slow))
    started = time.monotonic()
    with TestClient(make_app(tmp_path)) as client:
        assert client.get("/api/health").status_code == 200
        client.get("/api/demo")
        assert live_of(client) == []
    assert time.monotonic() - started < 3


def test_다섯_초를_넘기면_그_곳만_뺀다(tmp_path, monkeypatch):
    async def handler(request):
        place = unquote(request.url.path.rsplit("/", 1)[-1])
        if place == NEW:
            await asyncio.sleep(30)
        return httpx.Response(200, json=body(place, "붐빔"))

    monkeypatch.setattr(live_congestion, "transport", httpx.MockTransport(handler))
    monkeypatch.setattr(rules, "LIVE_TIMEOUT", timedelta(milliseconds=50))
    with TestClient(make_app(tmp_path)) as client:
        client.get("/api/demo")
        wait_for(client, entries((STADIUM, "붐빔")))
