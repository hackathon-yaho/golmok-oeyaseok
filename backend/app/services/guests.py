"""오늘 손님: 입장 확인, 결제, 오지 않은 손님."""

import re
from datetime import datetime

from app import rules
from app.handoff import Game
from app.refusal import Refusal, not_found
from app.services.records import Reservation, ReservationStatus, arrive_by, reservation_status
from app.services.shops import Shop
from app.visitor import Visit

HERE = (ReservationStatus.SEATED, ReservationStatus.PAID)


def wrong_code() -> Refusal:
    return Refusal("이 가게의 코드가 아닙니다. 다시 확인해 주세요.", 404)


def status_of(visit: Visit, record: Reservation) -> ReservationStatus:
    return reservation_status(record, visit.now)


def is_game_day(visit: Visit) -> bool:
    return visit.now.date() == visit.game.start_at.date()


def today_game(visit: Visit) -> Game | None:
    """오늘 열리는 경기. 재생 경기가 아니면 손님은 없다."""
    if is_game_day(visit):
        return visit.game
    today = visit.now.date()
    return next((g for g in visit.data.games.games if g.start_at.date() == today), None)


def arrive_by_of(visit: Visit, record: Reservation) -> datetime:
    return arrive_by(visit.game, record.reserved_at)


def can_check_in(visit: Visit, record: Reservation) -> bool:
    """노쇼로 처리하기 전이면 때가 지나도 확인한다. 경기 날이 지나면 오늘 손님이 비므로 못 한다."""
    return (
        is_game_day(visit)
        and status_of(visit, record) == ReservationStatus.RESERVED
        and visit.now >= visit.game.start_at - rules.ENTRY_OPENS_BEFORE
    )


def seated_count(visit: Visit, shop: Shop) -> int:
    """지금 이 가게에 앉아 있는 손님 수(명)."""
    return sum(
        record.party_size
        for record in visit.state.reservations
        if record.shop_id == shop.id and status_of(visit, record) in HERE
    )


def can_pay(visit: Visit, record: Reservation) -> bool:
    """이미 넣은 음식값도 경기 날에는 고칠 수 있다."""
    return is_game_day(visit) and status_of(visit, record) in HERE


def can_cancel(visit: Visit, record: Reservation) -> bool:
    """사장님의 노쇼 버튼. 입장해야 하는 때가 되어야 켜진다."""
    return status_of(visit, record) == ReservationStatus.RESERVED and visit.now >= arrive_by_of(
        visit, record
    )


def today_reservations(visit: Visit, shop: Shop) -> list[Reservation]:
    """오늘 올 손님. 팬이 취소한 예약은 빠진다."""
    if not is_game_day(visit):
        return []
    return [
        item
        for item in visit.state.reservations
        if item.shop_id == shop.id and status_of(visit, item) != ReservationStatus.CANCELED
    ]


def split_qr(text: str) -> tuple[str | None, str]:
    """넣은 글자를 시연의 ID와 코드로 나눈다. 코드만 넣었으면 시연은 None이다."""
    if qr := re.fullmatch(r"golmok:([0-9a-f]{32}):(\w+)", text.strip()):
        return qr[1], qr[2]
    return None, re.sub(r"[^0-9A-Za-z]", "", text).upper()


def find_by_code(visit: Visit, shop: Shop, code: str) -> Reservation:
    for record in visit.state.reservations:
        if record.shop_id == shop.id and record.code == code:
            return record
    raise wrong_code()


def find_by_id(visit: Visit, shop: Shop, reservation_id: str) -> Reservation:
    for record in visit.state.reservations:
        if record.shop_id == shop.id and record.id == reservation_id:
            return record
    raise not_found()


def check_in(visit: Visit, record: Reservation) -> None:
    if not can_check_in(visit, record):
        raise Refusal("지금은 확인할 수 없는 손님입니다.")
    forget_later(visit, record)
    record.seated_at = visit.now


def pay(visit: Visit, record: Reservation, food_amount: int) -> None:
    if not is_game_day(visit):
        raise Refusal("지금은 음식값을 넣을 수 없습니다.")
    if not can_pay(visit, record):
        raise Refusal("먼저 입장을 확인해 주세요.")
    forget_later(visit, record)
    record.paid_at = record.paid_at or visit.now  # 고칠 때는 처음 낸 시각을 둔다
    record.food_amount = food_amount


def mark_no_show(visit: Visit, record: Reservation) -> None:
    if not can_cancel(visit, record):
        raise Refusal("지금은 취소할 수 없는 손님입니다.")
    forget_later(visit, record)
    record.no_show_at = visit.now


def forget_later(visit: Visit, record: Reservation) -> None:
    """앞 장면으로 돌아와 손님을 새로 처리할 때, 그보다 뒤에 한 일을 지운다."""
    if record.no_show_at and record.no_show_at > visit.now:
        record.no_show_at = None
    if record.paid_at and record.paid_at > visit.now:
        record.paid_at = record.food_amount = None
    if record.seated_at and record.seated_at > visit.now:
        record.seated_at = None
