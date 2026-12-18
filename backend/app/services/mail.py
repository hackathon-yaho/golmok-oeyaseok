"""예보와 리포트 메일. 고르고 적는 일은 시연을 잠근 안에서, 바깥으로 보내는 일은 잠금 밖에서."""

import base64
import html
import logging
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from email.headerregistry import Address
from email.message import EmailMessage
from uuid import uuid4

import httpx

from app import rules
from app.config import Settings
from app.models import Scene
from app.services import reports
from app.services.forecast import recommended_seats, released_forecast, shop_share
from app.visitor import Visit, Visitor

logger = logging.getLogger(__name__)

CITY = "city"  # 서울시 화면에서 넣은 주소의 열쇠
SEOUL = timezone(timedelta(hours=9))  # 서울에는 서머타임이 없다
TOKEN_URL = "https://oauth2.googleapis.com/token"
SEND_URL = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send"
SERVICE = "골목 외야석"


class SendFailed(Exception):
    """메시지는 단계와 상태나 예외의 이름뿐이라 그대로 로그에 남겨도 된다."""


@dataclass
class Outgoing:
    key: str  # 같은 메일인지 가르는 열쇠: 넣은 곳, 종류, 주소
    token: str  # 이 한 통의 표. 실패해서 되돌릴 때 그 사이 초기화됐는지 가린다
    to: str
    subject: str
    text: str
    html: str
    day: date


def today() -> date:
    """하루 수를 세는 날짜. 시연 시계가 아니라 진짜 시계의 서울 날짜다."""
    return datetime.now(SEOUL).date()


def kind_of(scene: Scene, target: str) -> str | None:
    """이 장면에서 이곳에 보낼 메일의 종류. 없으면 None이다."""
    match scene:
        case Scene.WEEK_BEFORE if target != CITY:
            return "week"
        case Scene.DAY_BEFORE if target != CITY:
            return "day"
        case Scene.NEXT_DAY:
            return "report"
    return None


class Mailer:
    """서버가 켜질 때 하나 만든다. 하루 수는 서버 메모리에서 센다."""

    def __init__(self, settings: Settings, transport: httpx.BaseTransport | None = None) -> None:
        self.settings = settings
        self.transport = transport  # 시험에서 바깥으로 나가는 요청을 가로챌 때 쓴다
        self.day: date | None = None
        self.count = 0

    @property
    def is_ready(self) -> bool:
        s = self.settings
        return all(
            (
                s.gmail_client_id,
                s.gmail_client_secret.get_secret_value(),
                s.gmail_refresh_token.get_secret_value(),
                s.mail_from,
            )
        )

    def take_day(self) -> date | None:
        """오늘 몫에서 한 통을 센다. 다 썼으면 None이다. 시연을 잠근 안에서만 부른다."""
        now = today()
        if self.day != now:
            self.day, self.count = now, 0
        if self.count >= rules.MAILS_PER_DAY:
            return None
        self.count += 1
        return now

    def give_back_day(self, day: date) -> None:
        if self.day == day and self.count > 0:
            self.count -= 1

    def pick(self, visit: Visit, targets: Iterable[str]) -> list[Outgoing]:
        """`visitor.write()` 안에서 부른다. 지금 장면에 보낼 것을 골라 보냄으로 적고 센다."""
        if not self.is_ready:
            return []
        state = visit.state
        picked = []
        for target in targets:
            address, kind = state.mails.get(target), kind_of(visit.scene, target)
            if address is None or kind is None:
                continue
            key = f"{target}|{kind}|{address}"
            if key in state.mails_sent or state.mail_count >= rules.MAILS_PER_DEMO:
                continue
            subject, text, body = compose(visit, target, kind)
            if (day := self.take_day()) is None:
                continue
            token = uuid4().hex
            state.mails_sent[key] = token
            state.mail_count += 1
            picked.append(Outgoing(key, token, address, subject, text, body, day))
        return picked

    def deliver(self, visitor: Visitor, outgoing: list[Outgoing]) -> None:
        """응답이 나간 뒤에 부른다. 실패하면 보냄 표시를 되돌려 다시 넣을 때 다시 보내게 한다."""
        for item in outgoing:
            try:
                self.send(item)
            except Exception as error:
                # 예외 문장에 주소나 토큰이 들어 있을 수 있어 단계와 이름만 남긴다.
                why = str(error) if isinstance(error, SendFailed) else type(error).__name__
                logger.warning("메일 보내기 실패: %s", why)
                self.undo(visitor, item)

    def undo(self, visitor: Visitor, item: Outgoing) -> None:
        try:
            with visitor.write() as visit:
                # 그 사이 초기화됐으면 표가 없거나 다르다. 그때는 건드리지 않는다.
                if visit.state.mails_sent.get(item.key) == item.token:
                    del visit.state.mails_sent[item.key]
                    visit.state.mail_count -= 1
                self.give_back_day(item.day)
        except Exception as error:
            logger.warning("메일 보냄 표시 되돌리기 실패: %s", type(error).__name__)

    def send(self, item: Outgoing) -> None:
        s = self.settings
        message = EmailMessage()
        message["From"] = Address(display_name=SERVICE, addr_spec=s.mail_from)
        message["To"] = item.to
        message["Subject"] = item.subject
        message.set_content(item.text)
        message.add_alternative(item.html, subtype="html")
        raw = base64.urlsafe_b64encode(message.as_bytes()).decode()
        with httpx.Client(timeout=rules.MAIL_WAIT.total_seconds(), transport=self.transport) as web:
            form = {
                "client_id": s.gmail_client_id,
                "client_secret": s.gmail_client_secret.get_secret_value(),
                "refresh_token": s.gmail_refresh_token.get_secret_value(),
                "grant_type": "refresh_token",
            }
            access = post(web, "토큰", TOKEN_URL, data=form).get("access_token")
            if not isinstance(access, str) or not access:
                raise SendFailed("토큰 이상한 응답")
            headers = {"Authorization": f"Bearer {access}"}
            post(web, "보내기", SEND_URL, headers=headers, json={"raw": raw})


def post(web: httpx.Client, step: str, url: str, **options) -> dict:
    try:
        response = web.post(url, **options)
    except httpx.HTTPError as error:
        raise SendFailed(f"{step} {type(error).__name__}") from None
    if not response.is_success:
        raise SendFailed(f"{step} HTTP {response.status_code}")
    try:
        body = response.json()
    except ValueError:
        body = None
    if not isinstance(body, dict):
        raise SendFailed(f"{step} 이상한 응답")
    return body


# ---- 내용 ----


def won(value: int) -> str:
    return f"{value:,}원"


def people(value: int) -> str:
    return f"{value:,}명"


def seats(value: int) -> str:
    return f"{value:,}자리"


def percent(numbers: reports.ReportNumbers, none: str) -> str:
    return none if numbers.occupancy is None else f"{numbers.occupancy}%"


def compose(visit: Visit, target: str, kind: str) -> tuple[str, str, str]:
    """제목, 글자 본문, HTML 본문."""
    game = visit.game
    start = game.start_at.astimezone(SEOUL)
    day, teams = f"{start.month}월 {start.day}일", f"{game.home} 대 {game.away}"
    if kind != "report":
        heading, header, rows = f"{day} {teams} 예보", [], forecast_rows(visit, target)
    elif target == CITY:
        heading = f"{day} {teams} 경기별 리포트"
        header, rows = city_rows(visit)
    else:
        shop = visit.shop(target)
        heading, header, rows = f"{shop.name} {day} 리포트", [], shop_rows(visit, target)
    return " ".join(f"[{SERVICE}] {heading}".split()), *render(heading, header, rows)


def forecast_rows(visit: Visit, shop_id: str) -> list[list[str]]:
    forecast = released_forecast(visit.game, visit.now)
    assert forecast is not None  # 일주일 전과 전날 장면에는 늘 예보가 나와 있다
    rows = [
        ["예상 관중", people(forecast.attendance)],
        ["넘침", "넘쳐요" if forecast.is_overflow else "표 여유"],
        ["넘치는 인원", people(forecast.overflow)],
        ["골목 전체에 필요한 자리", seats(recommended_seats(forecast.overflow))],
        ["우리 가게에 알맞은 자리", seats(shop_share(visit, visit.shop(shop_id), visit.game))],
    ]
    if forecast.sentence:
        rows.append(["예보", forecast.sentence])
    return rows


def shop_rows(visit: Visit, shop_id: str) -> list[list[str]]:
    n = reports.shop_numbers(visit, visit.shop(shop_id))
    rows = [["자리가 찬 비율", percent(n, "내놓은 자리가 없어요")]]
    if n.occupancy is not None:
        rows += [["내놓은 자리", seats(n.offered)], ["앉은 손님", people(n.seated)]]
    return [
        *rows,
        ["예약하고 온 손님"],
        ["예약", people(n.reserved)],
        ["결제", f"{n.payment_count:,}건"],
        ["음식값", won(n.payment_amount)],
        ["경기 중에 바로 온 손님"],
        ["안내한 손님", people(n.walk_in_assigned)],
        ["앉은 손님", people(n.walk_in_seated)],
        ["음식값", won(n.walk_in_payment_amount)],
    ]


def city_rows(visit: Visit) -> tuple[list[str], list[list[str]]]:
    numbers = [reports.shop_numbers(visit, shop) for shop in visit.shops]
    names = [shop.name for shop in visit.shops] + ["합계"]
    header = [
        "가게",
        "자리가 찬 비율",
        "예약",
        "앉은 손님",
        "음식값",
        "바로 온 손님",
        "바로 온 음식값",
    ]
    return header, [
        [
            name,
            percent(n, "내놓지 않음"),
            people(n.reserved),
            people(n.seated),
            won(n.payment_amount),
            people(n.walk_in_assigned),
            won(n.walk_in_payment_amount),
        ]
        for name, n in zip(names, [*numbers, reports.total_numbers(numbers)], strict=True)
    ]


def render(heading: str, header: list[str], rows: list[list[str]]) -> tuple[str, str]:
    """제목 한 줄과 표 하나. 칸이 하나뿐인 줄은 묶음의 이름이다. 색과 그림과 링크가 없다."""
    columns = max(len(row) for row in rows)

    def line(cells: list[str], tag: str) -> str:
        if len(cells) == 1:
            return f'<tr><th colspan="{columns}" align="left">{html.escape(cells[0])}</th></tr>'
        sides = ("left", *["right"] * (len(cells) - 1))
        tds = "".join(
            f'<{tag} align="{side}">{html.escape(cell)}</{tag}>'
            for side, cell in zip(sides, cells, strict=True)
        )
        return f"<tr>{tds}</tr>"

    table = "".join([*([line(header, "th")] if header else []), *(line(row, "td") for row in rows)])
    page = (
        f'<html><body><h1 style="font-size:18px">{html.escape(heading)}</h1>'
        f'<table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse">'
        f"{table}</table></body></html>"
    )
    return "\n".join([heading, *(" | ".join(row) for row in [header, *rows] if row)]), page
