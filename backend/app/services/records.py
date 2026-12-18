"""예약과 배정의 기록, 그리고 지금의 상태.

기록에는 일이 일어난 시각만 적고, 상태는 볼 때마다 `now`로 계산한다. 그래서 장면을 앞뒤로
옮겨도 노쇼나 자리 풀기를 따로 처리할 것이 없다.
"""

import random
from datetime import datetime
from enum import StrEnum

from pydantic import BaseModel

from app import rules
from app.handoff import Game

# 헷갈리는 0과 O, 1과 I는 쓰지 않는다.
LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ"
DIGITS = "23456789"


class ReservationStatus(StrEnum):
    RESERVED = "reserved"
    CANCELED = "canceled"
    SEATED = "seated"
    PAID = "paid"
    NO_SHOW = "no_show"


class AssignmentStatus(StrEnum):
    ASSIGNED = "assigned"
    SEATED = "seated"
    PAID = "paid"
    RELEASED = "released"


class Guest(BaseModel):
    """가게에 오는 손님. 예약 손님과 바로 온 손님에게 함께 있는 것이다."""

    id: str
    code: str
    shop_id: str
    party_size: int
    device_id: str | None = None  # 미리 넣은 기록에는 없다
    food_amount: int | None = None
    seated_at: datetime | None = None
    paid_at: datetime | None = None
    no_show_at: datetime | None = None  # 오지 않아 사장님이 취소한 때
    freed: int = 0  # 그때 실제로 늘린 빈자리(명)

    @property
    def seats(self) -> int:
        """오지 않으면 비는 자리(명)."""
        return self.party_size


class Reservation(Guest):
    """외야석 예약."""

    nickname: str
    seat_size: int
    canceled_at: datetime | None = None  # 팬이 취소한 때

    @property
    def seats(self) -> int:
        return self.seat_size


class Assignment(Guest):
    """바로 앉을 자리 배정."""

    created_at: datetime
    hold_until: datetime


class DemoState(BaseModel):
    """시연 하나의 기록. 모두 재생 경기의 것이고 앞의 셋은 가게 `id`로 찾는다."""

    offers: dict[str, dict[int, int]] = {}  # 내놓은 좌석. 몇 인석인지 → 개수
    vacancy: dict[str, int] = {}  # 남은 빈자리(명)
    reservations: list[Reservation] = []
    assignments: list[Assignment] = []
    offers_at_start: dict[str, dict[int, int]] = {}  # 경기가 시작할 때 내놓은 좌석. 리포트가 쓴다
    mails: dict[str, str] = {}  # 넣은 곳(가게 id, 서울시는 city) → 메일 주소
    mails_sent: dict[str, str] = {}  # 보낸 메일(넣은 곳, 종류, 주소) → 보낸 때마다 새로 만든 표
    mail_count: int = 0  # 이 시연이 보낸 메일 수. 초기화해도 이어 센다


def reservation_status(record: Reservation, game: Game, now: datetime) -> ReservationStatus:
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
    return ReservationStatus.NO_SHOW if now > game.end_at else ReservationStatus.RESERVED


def assignment_status(record: Assignment, now: datetime) -> AssignmentStatus | None:
    """아직 생기지 않은 배정이면 None이다."""

    def is_done(at: datetime | None) -> bool:
        return at is not None and at <= now

    if record.created_at > now:
        return None
    if is_done(record.no_show_at):
        return AssignmentStatus.RELEASED
    if is_done(record.paid_at):
        return AssignmentStatus.PAID
    if is_done(record.seated_at):
        return AssignmentStatus.SEATED
    return AssignmentStatus.RELEASED if now > record.hold_until else AssignmentStatus.ASSIGNED


def hold_until(game: Game) -> datetime:
    """배정한 자리를 잡아 두는 때."""
    closing = datetime.combine(game.start_at, rules.CLOSING_TIME, game.start_at.tzinfo)
    return min(game.end_at + rules.SEAT_HOLD_AFTER_END, closing)


def new_code(shape: str, used: set[str], rng: random.Random) -> str:
    """`shape`의 X는 글자나 숫자, A는 글자, 9는 숫자로 바꾼 코드. `used`에 없는 것을 낸다."""
    pools = {"X": LETTERS + DIGITS, "A": LETTERS, "9": DIGITS}
    while (code := "".join(rng.choice(pools[kind]) for kind in shape)) in used:
        pass
    used.add(code)
    return code


RESERVATION_CODE = "XXXX"
ASSIGNMENT_CODE = "A99"
