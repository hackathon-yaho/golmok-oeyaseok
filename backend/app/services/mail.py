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
from app.services.shops import Shop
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
# 받는 사람이 읽는 편지다. Gmail은 `<body>`와 `<style>`을 버려서 모든 꾸밈은 표의 칸에 직접 쓴다.

INK, MUTED, RULE, SOFT = "#1a1a1a", "#6b6b6b", "#e4e4e4", "#f6f6f6"
FONT = "font-family:'Apple SD Gothic Neo','Malgun Gothic',Roboto,sans-serif"
TABLE = 'width="100%" cellpadding="0" cellspacing="0" border="0"'
FOOTER = "골목 외야석에서 메일로 받기를 신청하셔서 보내 드렸어요."


def won(value: int) -> str:
    return f"{value:,}원"


def people(value: int) -> str:
    return f"{value:,}명"


def seats(value: int) -> str:
    return f"{value:,}자리"


class Bold(str):
    """문단에서 굵게 보일 부분."""


@dataclass
class Facts:
    """이름과 값의 표. `strong` 이름의 줄은 굵게 보인다."""

    rows: list[tuple[str, str]]
    strong: str | None = None


@dataclass
class Grid:
    """가게별 표. 마지막 줄은 합계다."""

    header: list[str]
    rows: list[list[str]]


Part = list[str] | Facts | Grid  # 문단은 글 조각의 목록이다


def paragraph_html(pieces: list[str], top: int = 0) -> str:
    text = "".join(
        f"<b>{html.escape(x)}</b>" if isinstance(x, Bold) else html.escape(x) for x in pieces
    )
    return f'<p style="margin:{top}px 0 14px;font-size:15px;line-height:1.75">{text}</p>'


def facts_html(facts: Facts) -> str:
    rows = ""
    for name, value in facts.rows:
        weight = "bold" if name == facts.strong else "normal"
        line = f"padding:11px 14px;border-bottom:1px solid {RULE}"
        rows += (
            f'<tr><td style="{line};background:{SOFT};font-size:14px;font-weight:{weight}">'
            f"{html.escape(name)}</td>"
            f'<td align="right" style="{line};font-size:15px;font-weight:{weight};'
            f'white-space:nowrap">{html.escape(value)}</td></tr>'
        )
    return f'<table {TABLE} style="margin:20px 0 22px;border-top:1px solid {INK}">{rows}</table>'


def grid_html(grid: Grid) -> str:
    def line(cells: list[str], tag: str, style: str) -> str:
        last = len(cells) - 1
        tds = "".join(
            f'<{tag} align="{"left" if i == 0 else "right"}" style="padding:9px '
            f"{0 if i == last else 4}px 9px {0 if i == 0 else 4}px;font-size:13px;"
            f'white-space:nowrap;{style}">{html.escape(cell)}</{tag}>'
            for i, cell in enumerate(cells)
        )
        return f"<tr>{tds}</tr>"

    head = line(
        grid.header, "th", f"border-bottom:1px solid {RULE};color:{MUTED};font-weight:normal"
    )
    body = "".join(line(row, "td", f"border-bottom:1px solid {RULE}") for row in grid.rows[:-1])
    total = line(grid.rows[-1], "td", "font-weight:bold")
    return (
        f'<table {TABLE} style="margin:8px 0 22px;border-top:1px solid {INK}">'
        f"{head}{body}{total}</table>"
    )


def letter(parts: list[Part]) -> tuple[str, str]:
    """글자 본문과 HTML 본문. 마지막에 맺음말과 받게 된 까닭을 붙인다."""
    closing = ["골목 외야석 드림"]
    texts, pages = [], []
    for part in [*parts, closing]:
        if isinstance(part, Facts):
            texts.append("\n".join(f"{name}: {value}" for name, value in part.rows))
            pages.append(facts_html(part))
        elif isinstance(part, Grid):
            texts.append("\n".join(" | ".join(row) for row in [part.header, *part.rows]))
            pages.append(grid_html(part))
        else:
            texts.append("".join(part))
            pages.append(paragraph_html(part, 22 if part is closing else 0))
    page = (
        '<!doctype html><html lang="ko"><head><meta charset="utf-8"></head><body style="margin:0">'
        f'<table role="presentation" {TABLE} style="background:#f1f1f1;color:{INK};{FONT};'
        'word-break:keep-all">'
        '<tr><td align="center" style="padding:24px 12px">'
        f'<table role="presentation" {TABLE} style="max-width:560px;background:#ffffff;'
        f'border:1px solid {RULE};text-align:left">'
        f'<tr><td style="padding:18px 24px;border-bottom:2px solid {INK};font-size:17px;'
        f'font-weight:bold">{SERVICE}</td></tr>'
        f'<tr><td style="padding:26px 24px 14px">{"".join(pages)}</td></tr>'
        f'<tr><td style="padding:14px 24px;background:{SOFT};font-size:12px;line-height:1.6;'
        f'color:{MUTED}">{FOOTER}</td></tr>'
        "</table></td></tr></table></body></html>"
    )
    return "\n\n".join([*texts, FOOTER]) + "\n", page


def compose(visit: Visit, target: str, kind: str) -> tuple[str, str, str]:
    """제목, 글자 본문, HTML 본문."""
    game = visit.game
    start = game.start_at.astimezone(SEOUL)
    day, teams = f"{start.month}월 {start.day}일", f"{game.home} 대 {game.away}"
    when = f"{day}({'월화수목금토일'[start.weekday()]})"
    if kind != "report":
        subject, parts = f"{day} {teams} 예보", forecast_parts(visit, target, when, start, teams)
    elif target == CITY:
        subject, parts = f"{day} {teams} 경기별 리포트", city_parts(visit, when, teams)
    else:
        shop = visit.shop(target)
        subject, parts = f"{shop.name} {day} 리포트", shop_parts(visit, shop, when, teams)
    text, page = letter(parts)
    return " ".join(f"[{SERVICE}] {subject}".split()), text, page


def forecast_parts(
    visit: Visit, shop_id: str, when: str, start: datetime, teams: str
) -> list[Part]:
    forecast = released_forecast(visit.game, visit.now)
    assert forecast is not None  # 일주일 전과 전날 장면에는 늘 예보가 나와 있다
    shop = visit.shop(shop_id)
    intro = f"{when} {start:%H:%M}에 시작하는 {teams} 경기의 예보를 보내 드려요."
    attendance = ("예상 관중", f"{forecast.attendance:,}명")
    if forecast.is_overflow:
        summary = [
            intro,
            " 이날 ",
            Bold(f"{forecast.overflow:,}명쯤 표를 못 구할"),
            " 것으로 보여요.",
        ]
        mine = ("우리 가게에 알맞은 자리", seats(shop_share(visit, shop, visit.game)))
        city = ("골목 전체에 필요한 자리", seats(recommended_seats(forecast.overflow)))
        facts = Facts([mine, city, attendance], mine[0])
    else:
        summary = [intro, " 이날은 표에 여유가 있을 것으로 보여요."]
        facts = Facts([attendance])
    return [
        [f"{shop.name} 사장님, 안녕하세요."],
        summary,
        *([[forecast.sentence]] if forecast.sentence else []),
        facts,
        ["자리는 경기가 시작하기 전까지 내놓거나 고칠 수 있어요."],
    ]


def shop_parts(visit: Visit, shop: Shop, when: str, teams: str) -> list[Part]:
    n = reports.shop_numbers(visit, shop)
    intro = f"{when} {teams} 경기 날의 리포트를 보내 드려요."
    if n.occupancy is None:
        summary, facts = [intro, " 이날은 자리를 내놓지 않았어요."], []
    else:
        summary = [
            intro,
            f" 내놓은 {seats(n.offered)}에 {people(n.seated)}이 앉아 ",
            Bold(f"자리가 {n.occupancy}% 찼어요."),
        ]
        facts = [
            Facts(
                [
                    ("예약", people(n.reserved)),
                    ("앉은 손님", people(n.seated)),
                    ("결제", f"{n.payment_count:,}건"),
                    ("음식값", won(n.payment_amount)),
                ],
                "음식값",
            )
        ]
    return [[f"{shop.name} 사장님, 안녕하세요."], summary, *facts]


def city_parts(visit: Visit, when: str, teams: str) -> list[Part]:
    each = [(shop, reports.shop_numbers(visit, shop)) for shop in visit.shops]
    total = reports.total_numbers([n for _, n in each])
    offering = [(shop, n) for shop, n in each if n.occupancy is not None]
    idle = [shop.name for shop, n in each if n.occupancy is None]

    def row(name: str, n: reports.ReportNumbers) -> list[str]:
        percent = "-" if n.occupancy is None else f"{n.occupancy}%"
        return [name, percent, people(n.reserved), people(n.seated), won(n.payment_amount)]

    summary = [
        f"{when} {teams} 경기의 리포트를 보내 드려요. 골목 가게 {len(offering)}곳이 "
        f"{seats(total.offered)}를 내놓았고 ",
        Bold(f"{people(total.seated)}이 앉아 음식값 {won(total.payment_amount)}"),
        "을 냈어요.",
    ]
    grid = Grid(
        ["가게", "찬 비율", "예약", "앉은 손님", "음식값"],
        [*(row(shop.name, n) for shop, n in offering), row("합계", total)],
    )
    return [
        ["안녕하세요."],
        summary,
        grid,
        *([[f"자리를 내놓지 않은 가게: {', '.join(idle)}"]] if idle else []),
    ]
