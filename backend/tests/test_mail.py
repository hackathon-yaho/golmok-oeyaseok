"""메일 주소 저장과 메일 보내기. 바깥으로 나가는 요청은 모두 가짜 전송으로 막는다."""

import asyncio
import base64
import json
import logging
from dataclasses import replace
from datetime import date, datetime, timedelta
from email import message_from_bytes, policy
from urllib.parse import parse_qs

import httpx
import pytest
from helpers import GAME, REPLAY, device_in, move, offer, refused, reserve

from app import rules
from app.config import Settings
from app.services import mail
from app.services.mail import Mailer
from app.services.records import DemoState

INVALID = "입력한 내용을 확인해 주세요."


def put(client, email, shop_id="s01"):
    return client.put("/api/mail", json={"email": email, "shop_id": shop_id})


def saved(app, client):
    """저장된 주소. 시연의 기록에서 직접 읽는다."""
    from sqlmodel import Session

    from app.models import Demo

    with Session(app.state.engine) as session:
        demo = session.get(Demo, client.cookies["golmok_demo"])
        return DemoState.model_validate_json(demo.state).mails


def test_주소를_저장하면_넣은_주소만_돌려준다(app, client):
    response = put(client, "owner@example.kr")
    assert (response.status_code, response.json()) == (200, {"email": "owner@example.kr"})
    assert saved(app, client) == {"s01": "owner@example.kr"}


def test_앞뒤_빈칸은_뺀다(app, client):
    assert put(client, "  owner@example.kr \n").json() == {"email": "owner@example.kr"}


def test_서울시_화면은_가게_없이_넣고_한_곳에_하나만_둔다(app, client):
    assert put(client, "a@example.kr", None).is_success
    assert put(client, "b@example.kr", None).is_success
    assert put(client, "c@example.kr", "s02").is_success
    assert saved(app, client) == {"city": "b@example.kr", "s02": "c@example.kr"}


def test_없는_가게는_404(client):
    refused(put(client, "a@example.kr", "none"), 404, "찾을 수 없습니다.")


@pytest.mark.parametrize(
    "email", ["", "plain", "a@", "a@b.kr\r\nBcc: x@y.kr", "a@b.kr\nBcc: x@y.kr", "a b@example.kr"]
)
def test_메일_모양이_아니면_422(app, client, email):
    refused(put(client, email), 422, INVALID)
    assert saved(app, client) == {}


def test_저장한_주소는_다른_응답에_나오지_않고_초기화하면_지워진다(app, client):
    put(client, "secret@example.kr")
    for path in ("/api/demo", "/api/shops", "/api/shops/s01/today", "/api/reports"):
        assert "secret@example.kr" not in client.get(path).text
    client.post("/api/demo/reset")
    assert saved(app, client) == {}


# ---- 보내기 ----

CONFIG = {
    "gmail_client_id": "client-id-value",
    "gmail_client_secret": "client-secret-value",
    "gmail_refresh_token": "refresh-token-value",
    "mail_from": "from@example.kr",
}
SECRETS = ["client-secret-value", "refresh-token-value", "access-token-value", "body-secret-value"]
FORBIDDEN = ("시연", "가상", "모의")


class Gmail:
    """토큰 요청과 보내기 요청을 받아 적는 가짜 서버. `fail`로 어느 단계를 망칠지 정한다."""

    def __init__(self) -> None:
        self.fail: str | None = None
        self.calls: list[httpx.Request] = []
        self.messages = []
        self.on_send = None

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.calls.append(request)
        if self.fail == "connect":
            raise httpx.ConnectError("a@example.kr client-secret-value")
        if self.fail == "boom":  # httpx의 예외가 아닌 것
            raise RuntimeError("a@example.kr client-secret-value")
        if request.url.host == "oauth2.googleapis.com":
            if self.fail == "token":
                return httpx.Response(401, json={"error": "body-secret-value"})
            if self.fail == "no-token":
                return httpx.Response(200, text="<html>body-secret-value")
            return httpx.Response(200, json={"access_token": "access-token-value"})
        assert request.headers["authorization"] == "Bearer access-token-value"
        failing = self.fail == "send"
        if self.on_send:
            self.on_send()
        if failing:
            return httpx.Response(500, json={"error": "body-secret-value"})
        raw = json.loads(request.content)["raw"]
        data = base64.urlsafe_b64decode(raw + "=" * (-len(raw) % 4))
        self.messages.append(message_from_bytes(data, policy=policy.default))
        return httpx.Response(200, json={"id": "m1"})

    def subjects(self) -> list[str]:
        return [message["Subject"] for message in self.messages]


def configured(app, fake: Gmail, **change) -> None:
    """서버가 켜진 뒤에 설정을 채운 메일 보내기와 가짜 전송을 끼운다."""
    settings = Settings(_env_file=None, **{**CONFIG, **change})
    app.state.mailer = Mailer(settings, httpx.MockTransport(fake))


@pytest.fixture
def gmail(app, client) -> Gmail:
    fake = Gmail()
    configured(app, fake)
    return fake


def raw_state(app, client) -> str:
    from sqlmodel import Session

    from app.models import Demo

    with Session(app.state.engine) as session:
        return session.get(Demo, client.cookies["golmok_demo"]).state


def mail_count(app, client) -> int:
    return DemoState.model_validate_json(raw_state(app, client)).mail_count


def body_of(message, kind) -> str:
    return message.get_body((kind,)).get_content()


def shop_name(client, shop_id) -> str:
    return next(shop["name"] for shop in client.get("/api/shops").json() if shop["id"] == shop_id)


DATE = f"{GAME.start_at.month}월 {GAME.start_at.day}일"
FORECAST = f"[골목 외야석] {DATE} {GAME.home} 대 {GAME.away} 예보"
CITY_REPORT = f"[골목 외야석] {DATE} {GAME.home} 대 {GAME.away} 경기별 리포트"


def test_장면마다_한_통씩_보내고_같은_메일은_다시_보내지_않는다(client, gmail):
    put(client, "a@example.kr")
    assert len(gmail.messages) == 1
    put(client, "a@example.kr")
    assert len(gmail.messages) == 1
    move(client, "day_before")
    assert len(gmail.messages) == 2
    move(client, "next_day")
    assert len(gmail.messages) == 3
    for scene in ("week_before", "day_before", "next_day"):
        move(client, scene)
    assert gmail.subjects() == [
        FORECAST,
        FORECAST,
        f"[골목 외야석] {shop_name(client, 's01')} {DATE} 리포트",
    ]


def test_건너뛴_장면의_메일은_보내지_않는다(client, gmail):
    put(client, "a@example.kr")
    move(client, "next_day")
    assert gmail.subjects() == [FORECAST, f"[골목 외야석] {shop_name(client, 's01')} {DATE} 리포트"]


def test_사장님은_입장과_경기_중에는_받지_않는다(client, gmail):
    move(client, "entry")
    put(client, "a@example.kr")
    move(client, "in_game")
    assert gmail.messages == []


def test_서울시는_다음_날에만_받는다(client, gmail):
    put(client, "city@example.kr", None)
    for scene in ("day_before", "entry", "in_game"):
        move(client, scene)
    assert gmail.messages == []
    move(client, "next_day")
    assert gmail.subjects() == [CITY_REPORT]
    assert gmail.messages[0]["To"] == "city@example.kr"
    put(client, "city@example.kr", None)
    assert len(gmail.messages) == 1


def test_주소를_바꿔_넣으면_새_주소로_보낸다(client, gmail):
    put(client, "a@example.kr")
    put(client, "b@example.kr")
    assert [message["To"] for message in gmail.messages] == ["a@example.kr", "b@example.kr"]


def test_보낸_요청의_모양(client, gmail):
    put(client, "to@example.kr")
    token, send = gmail.calls
    assert token.url == "https://oauth2.googleapis.com/token"
    assert parse_qs(token.content.decode()) == {
        "client_id": ["client-id-value"],
        "client_secret": ["client-secret-value"],
        "refresh_token": ["refresh-token-value"],
        "grant_type": ["refresh_token"],
    }
    assert send.url == "https://gmail.googleapis.com/gmail/v1/users/me/messages/send"
    message = gmail.messages[0]
    sender = message["From"].addresses[0]
    assert (sender.display_name, sender.addr_spec) == ("골목 외야석", "from@example.kr")
    assert (message["To"], message["Subject"]) == ("to@example.kr", FORECAST)
    assert message.get_body(("plain",)) and message.get_body(("html",))


@pytest.mark.parametrize("scene", ["week_before", "day_before"])
def in_order(text, *pieces):
    """`pieces`가 이 차례로 `text`에 들어 있다."""
    at = 0
    for piece in pieces:
        at = text.index(piece, at) + len(piece)


@pytest.mark.parametrize("scene", ["week_before", "day_before"])
def test_예보의_숫자는_예보_API와_같다(client, gmail, scene):
    move(client, scene)
    put(client, "a@example.kr", "s05")
    forecasts = client.get("/api/shops/s05/forecasts").json()
    forecast = next(item["forecast"] for item in forecasts if item["is_replay"])
    assert forecast["is_overflow"]
    for kind in ("plain", "html"):
        text = body_of(gmail.messages[0], kind)
        for value in (
            f"{forecast['attendance']:,}명",
            f"{forecast['overflow']:,}명쯤 표를 못 구할",
            f"{forecast['recommended_seats']:,}자리",
            f"{forecast['shop_recommended_seats']}자리",
            f"{shop_name(client, 's05')} 사장님, 안녕하세요.",
            "자리는 경기가 시작하기 전까지 내놓거나 고칠 수 있어요.",
        ):
            assert value in text
    in_order(
        body_of(gmail.messages[0], "plain"),
        "사장님, 안녕하세요.",
        "예보를 보내 드려요.",
        f"우리 가게에 알맞은 자리: {forecast['shop_recommended_seats']}자리",
        f"골목 전체에 필요한 자리: {forecast['recommended_seats']:,}자리",
        f"예상 관중: {forecast['attendance']:,}명",
        "자리는 경기가 시작하기 전까지",
        "골목 외야석 드림",
    )


def calm_forecast(app):
    """모든 예보가 넘침이 아니다."""
    games = app.state.data.games
    calm = {"is_overflow": False, "overflow": 0}
    replay = games.replay_game.model_copy(
        update={
            "week_before": games.replay_game.week_before.model_copy(update=calm),
            "day_before": games.replay_game.day_before.model_copy(update=calm),
        }
    )
    others = [replay if game.id == REPLAY else game for game in games.games]
    app.state.data = replace(app.state.data, games=games.model_copy(update={"games": others}))


def test_넘침이_아니면_표_여유를_말하고_예상_관중만_보인다(app, client, gmail):
    calm_forecast(app)
    put(client, "a@example.kr")
    for kind in ("plain", "html"):
        text = body_of(gmail.messages[0], kind)
        assert "이날은 표에 여유가 있을 것으로 보여요." in text
        assert "표를 못 구할" not in text and "골목 전체에 필요한 자리" not in text
        assert "우리 가게에 알맞은 자리" not in text
        assert "예상 관중" in text
        assert "자리는 경기가 시작하기 전까지 내놓거나 고칠 수 있어요." in text


def test_예보_문장은_있으면_넣고_없으면_뺀다(app, client, gmail):
    put(client, "a@example.kr")
    assert "문장입니다" not in body_of(gmail.messages[0], "plain")
    games = app.state.data.games
    week = games.replay_game.week_before.model_copy(update={"sentence": "문장입니다 <b>"})
    replay = games.replay_game.model_copy(update={"week_before": week})
    others = [replay if game.id == REPLAY else game for game in games.games]
    app.state.data = replace(app.state.data, games=games.model_copy(update={"games": others}))
    put(client, "b@example.kr")
    assert "문장입니다 <b>" in body_of(gmail.messages[1], "plain")
    assert "문장입니다 &lt;b&gt;" in body_of(gmail.messages[1], "html")


def test_가게_리포트의_숫자는_리포트_API와_같다(client, gmail):
    offer(client, 2, 2, 1)
    reserve(client, 3)
    move(client, "next_day")
    put(client, "a@example.kr")
    numbers = client.get("/api/shops/s01/reports").json()[0]["numbers"]
    name = shop_name(client, "s01")
    assert gmail.messages[-1]["Subject"] == f"[골목 외야석] {name} {DATE} 리포트"
    for kind in ("plain", "html"):
        text = body_of(gmail.messages[-1], kind)
        assert f"내놓은 {numbers['offered']:,}자리에 {numbers['seated']:,}명이 앉아" in text
        assert f"자리가 {numbers['occupancy']}% 찼어요." in text
        assert f"{numbers['payment_amount']:,}원" in text
    in_order(
        body_of(gmail.messages[-1], "plain"),
        f"{name} 사장님, 안녕하세요.",
        "리포트를 보내 드려요.",
        f"예약: {numbers['reserved']:,}명",
        f"앉은 손님: {numbers['seated']:,}명",
        f"결제: {numbers['payment_count']:,}건",
        f"음식값: {numbers['payment_amount']:,}원",
        "골목 외야석 드림",
    )


def test_내놓은_자리가_없으면_말하고_표를_보이지_않는다(client, gmail):
    move(client, "next_day")
    put(client, "a@example.kr")
    for kind in ("plain", "html"):
        text = body_of(gmail.messages[-1], kind)
        assert "이날은 자리를 내놓지 않았어요." in text
        assert "음식값" not in text and "찼어요" not in text


def city_mail(client, gmail):
    move(client, "next_day")
    put(client, "city@example.kr", None)
    return client.get(f"/api/reports/{REPLAY}").json(), gmail.messages[0]


def test_서울시_리포트의_숫자와_표는_리포트_API와_같다(client, gmail):
    report, message = city_mail(client, gmail)
    total = report["total"]
    offering = [row for row in report["shops"] if row["occupancy"] is not None]
    plain, html = (body_of(message, kind) for kind in ("plain", "html"))
    for text in (plain, html):
        assert f"골목 가게 {len(offering)}곳이 {total['offered']:,}자리를 내놓았고" in text
        assert f"{total['seated']:,}명이 앉아 음식값 {total['payment_amount']:,}원" in text
    assert html.count("<th") == 5
    for row in offering:
        line = " | ".join(
            [
                row["shop"]["name"],
                f"{row['occupancy']}%",
                f"{row['reserved']:,}명",
                f"{row['seated']:,}명",
                f"{row['payment_amount']:,}원",
            ]
        )
        assert line in plain
        assert row["shop"]["name"] in html
    assert f"합계 | {total['occupancy']}% | {total['reserved']:,}명" in plain
    assert "가게 | 찬 비율 | 예약 | 앉은 손님 | 음식값" in plain


def test_서울시_리포트는_자리를_내놓지_않은_가게를_이름으로_적고_모두_내놓았으면_없다(
    client, gmail
):
    report, message = city_mail(client, gmail)
    empty = [row["shop"]["name"] for row in report["shops"] if row["occupancy"] is None]
    assert empty
    for kind in ("plain", "html"):
        assert f"자리를 내놓지 않은 가게: {', '.join(empty)}" in body_of(message, kind)
    assert "이에요" not in body_of(message, "plain")


def test_모두_내놓았으면_내놓지_않은_가게_문단이_없다(client, gmail):
    for number in range(1, 5):
        offer(client, 1, 0, 0, shop=f"s{number:02d}")
    _report, message = city_mail(client, gmail)
    assert "내놓지 않은" not in body_of(message, "plain")


def test_가게_이름의_꺾쇠는_그대로_새지_않는다(app, client, gmail):
    app.state.shops[1] = app.state.shops[1].model_copy(update={"name": "<b>가게</b> & '둘'"})
    move(client, "next_day")
    put(client, "a@example.kr", "s02")
    put(client, "city@example.kr", None)
    assert len(gmail.messages) == 2
    for message in gmail.messages:
        assert "<b>가게" not in body_of(message, "html")
        assert "&lt;b&gt;가게&lt;/b&gt;" in body_of(message, "html")
    assert "<b>가게</b> & '둘'" in gmail.messages[0]["Subject"]


def test_제목과_본문에_금지어와_링크와_그림이_없다(client, gmail):
    put(client, "a@example.kr")
    move(client, "day_before")
    move(client, "next_day")
    put(client, "city@example.kr", None)
    assert len(gmail.messages) == 4
    for message in gmail.messages:
        for text in (message["Subject"], body_of(message, "plain"), body_of(message, "html")):
            assert not any(word in text for word in FORBIDDEN)
        html = body_of(message, "html")
        assert "http" not in html and "<img" not in html and "<style" not in html
        assert "<a " not in html


# ---- 수의 제한 ----


def test_한_시연에_열_통까지이고_초기화해도_이어_센다(app, client, gmail):
    assert rules.MAILS_PER_DEMO == 10
    for number in range(12):
        assert put(client, f"a{number}@example.kr").status_code == 200
    assert len(gmail.messages) == 10
    client.post("/api/demo/reset")
    assert put(client, "again@example.kr").status_code == 200
    assert len(gmail.messages) == 10
    assert mail_count(app, client) == 10


def test_초기화하면_보낸_기록에도_주소가_남지_않는다(app, client, gmail):
    put(client, "kept@example.kr")
    assert "kept@example.kr" in raw_state(app, client)
    client.post("/api/demo/reset")
    assert "example.kr" not in raw_state(app, client)


def test_서버_전체로_하루_정해진_수까지이고_날짜가_바뀌면_다시_센다(
    monkeypatch, new_visitor, app, client, gmail
):
    monkeypatch.setattr(rules, "MAILS_PER_DAY", 3)
    other = new_visitor()
    other.get("/api/demo")
    put(client, "a@example.kr")
    put(client, "b@example.kr")
    put(other, "c@example.kr")
    assert put(other, "d@example.kr").status_code == 200
    assert len(gmail.messages) == 3
    tomorrow = mail.today() + timedelta(days=1)
    monkeypatch.setattr(mail, "today", lambda: tomorrow)
    put(other, "d@example.kr")
    assert len(gmail.messages) == 4


def test_하루_수는_진짜_시계의_서울_날짜로_센다():
    assert rules.MAILS_PER_DAY == 300
    assert isinstance(mail.today(), date)
    assert abs(datetime.now(mail.SEOUL).date() - mail.today()) <= timedelta(days=1)


def test_동시에_보내도_하루_수를_넘지_않는다(monkeypatch, app):
    monkeypatch.setattr(rules, "MAILS_PER_DAY", 5)
    fake = Gmail()

    async def visit(number: int) -> None:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as visitor:
            await visitor.get("/api/demo")
            body = {"email": f"v{number}@example.kr", "shop_id": "s01"}
            assert (await visitor.put("/api/mail", json=body)).status_code == 200

    async def vote() -> None:
        async with app.router.lifespan_context(app):
            configured(app, fake)
            await asyncio.gather(*(visit(number) for number in range(30)))

    asyncio.run(vote())
    assert len(fake.messages) == 5


# ---- 실패 ----


@pytest.mark.parametrize("fail", ["token", "no-token", "send", "connect", "boom"])
def test_보내지_못해도_화면은_그대로이고_다시_넣으면_다시_보낸다(app, client, gmail, caplog, fail):
    caplog.set_level(logging.DEBUG)
    gmail.fail = fail
    response = put(client, "a@example.kr")
    assert (response.status_code, response.json()) == (200, {"email": "a@example.kr"})
    assert gmail.messages == []
    assert mail_count(app, client) == 0
    assert app.state.mailer.count == 0
    records = [record for record in caplog.records if record.name == "app.services.mail"]
    assert len(records) == 1
    for secret in ["a@example.kr", "example.kr", *SECRETS, GAME.id, client.cookies["golmok_demo"]]:
        assert secret not in caplog.text
    gmail.fail = None
    put(client, "a@example.kr")
    assert len(gmail.messages) == 1


def test_실패를_되돌릴_때_그_사이_초기화됐으면_건드리지_않는다(app, client, gmail):
    other = device_in(app, client)
    gmail.fail = "send"
    gmail.on_send = lambda: other.post("/api/demo/reset")
    put(client, "a@example.kr")
    assert (mail_count(app, client), "a@example.kr" in raw_state(app, client)) == (1, False)


def test_되돌릴_때_초기화_뒤_같은_메일을_다시_보냈으면_그것은_남긴다(app, client, gmail):
    other = device_in(app, client)

    def reset_and_send_again():
        gmail.fail, gmail.on_send = None, None
        other.post("/api/demo/reset")
        put(other, "a@example.kr")

    gmail.fail = "send"
    gmail.on_send = reset_and_send_again
    put(client, "a@example.kr")
    assert len(gmail.messages) == 1
    assert mail_count(app, client) == 2
    assert put(client, "a@example.kr").status_code == 200
    assert len(gmail.messages) == 1


# ---- 설정이 없을 때 ----


@pytest.mark.parametrize("blank", list(CONFIG))
def test_설정이_하나라도_비면_보내지도_세지도_않는다(app, client, caplog, blank):
    fake = Gmail()
    configured(app, fake, **{blank: ""})
    put(client, "a@example.kr")
    move(client, "next_day")
    assert fake.calls == [] and caplog.records == []  # 보내려다 실패한 것도 아니다
    assert mail_count(app, client) == 0
    configured(app, fake)
    put(client, "a@example.kr")
    assert len(fake.messages) == 1


def test_기본_설정은_비어_있어_바깥으로_나가지_않는다(client):
    assert not client.app.state.mailer.is_ready
    assert put(client, "a@example.kr").status_code == 200
