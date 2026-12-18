"""예약의 기록, 그리고 지금의 상태.

기록에는 일이 일어난 시각만 적고, 상태는 볼 때마다 `now`로 계산한다. 그래서 장면을 앞뒤로
옮겨도 따로 처리할 것이 없다. 노쇼는 시스템이 정하지 않는다. 사장님이 눌러 `no_show_at`이
적힌 예약만 노쇼이고, 누르지 않은 예약은 경기가 끝난 뒤에도 예약됨이다.
"""

import random
from datetime import datetime
from enum import StrEnum
from typing import Literal

from pydantic import BaseModel

from app import rules
from app.handoff import Game
from app.services.shops import Side

# 헷갈리는 0과 O, 1과 I는 쓰지 않는다.
CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
CODE_LENGTH = 4


class ReservationStatus(StrEnum):
    RESERVED = "reserved"
    CANCELED = "canceled"
    SEATED = "seated"
    PAID = "paid"
    NO_SHOW = "no_show"


class Reservation(BaseModel):
    id: str
    code: str
    number: int  # 가게마다 1번부터 예약이 들어온 순서. 취소한 번호도 다시 쓰지 않는다
    shop_id: str
    party_size: int
    seat_size: int
    device_id: str | None = None  # 미리 넣은 기록에는 없다
    game_id: str | None = None  # 재생 경기의 예약과 옛 기록에는 없다
    # 이 시연에서 예약한 차례. 장면을 되돌려 예약하면 `reserved_at`의 순서가 뒤집힌다
    turn: int = 0
    cheering: Side | None = None  # 응원팀. 안 고른 예약과 옛 기록에는 없다
    reserved_at: datetime | None = None  # 예약한 때. 미리 넣은 기록과 옛 기록에는 없다
    food_amount: int | None = None
    seated_at: datetime | None = None
    paid_at: datetime | None = None
    no_show_at: datetime | None = None  # 오지 않아 사장님이 취소한 때
    canceled_at: datetime | None = None  # 팬이 취소한 때


class ChatMessage(BaseModel):
    """채팅 글. 미리 넣은 반응도 같은 모양으로 만들어 쓰고 `device_id`가 없다."""

    id: str
    name: str  # 쓸 때의 이름(번호표 또는 '팬')
    text: str
    number: int
    half: Literal["top", "bottom"]
    device_id: str | None = None


class WrittenPost(BaseModel):
    """방문자가 쓴 글. `at`은 쓴 때의 시연 시계다."""

    id: str
    title: str
    body: str
    at: datetime
    device_id: str


class WrittenComment(BaseModel):
    """방문자가 쓴 댓글이나 답글. 미리 넣은 글에도 달 수 있어 `post_id`로 찾는다."""

    id: str
    post_id: str
    parent_id: str | None
    body: str
    at: datetime
    device_id: str


class GameRecords(BaseModel):
    """경기 하나의 자리와 예약."""

    offers: dict[str, dict[int, int]] = {}  # 가게 id → 내놓은 좌석(몇 인석인지 → 개수)
    reservations: list[Reservation] = []


class DemoState(GameRecords):
    """시연 하나의 기록. 자리와 예약은 재생 경기의 것이고 다른 경기의 것은 `others`에 둔다."""

    others: dict[str, GameRecords] = {}  # 경기 id → 기록. 손댄 경기만 있다
    mails: dict[str, str] = {}  # 넣은 곳(가게 id, 서울시는 city) → 메일 주소
    mails_sent: dict[str, str] = {}  # 보낸 메일(넣은 곳, 종류, 주소) → 보낸 때마다 새로 만든 표
    mail_count: int = 0  # 이 시연이 보낸 메일 수. 초기화해도 이어 센다
    chat: list[ChatMessage] = []  # 쓴 차례. 미리 넣은 반응은 자료에서 읽어 함께 준다
    posts: list[WrittenPost] = []  # 쓴 차례. 미리 넣은 글은 자료에서 읽어 함께 준다
    comments: list[WrittenComment] = []  # 쓴 차례
    likes: dict[str, list[str]] = {}  # 글 id → 좋아요를 누른 기기들. 미리 넣은 수는 자료에 있다


def arrive_by(game: Game, reserved_at: datetime | None) -> datetime:
    """입장해야 하는 때. 경기 시작과 예약한 때에 입장 유예를 더한 때 가운데 늦은 쪽이다."""
    if reserved_at is None:
        return game.start_at
    return max(game.start_at, reserved_at + rules.ENTRY_GRACE)


def reservation_status(record: Reservation, now: datetime) -> ReservationStatus:
    def is_done(at: datetime | None) -> bool:
        return at is not None and at <= now

    # 취소는 앞 장면으로 돌아가도 남는다. 되살리면 그 뒤에 한 예약과 좌석이 겹친다.
    if record.canceled_at is not None:
        return ReservationStatus.CANCELED
    if is_done(record.no_show_at):
        return ReservationStatus.NO_SHOW
    if is_done(record.paid_at):
        return ReservationStatus.PAID
    if is_done(record.seated_at):
        return ReservationStatus.SEATED
    return ReservationStatus.RESERVED


def new_code(used: set[str], rng: random.Random) -> str:
    """`used`에 없는 새 예약 코드."""
    while (code := "".join(rng.choice(CODE_CHARS) for _ in range(CODE_LENGTH))) in used:
        pass
    used.add(code)
    return code
