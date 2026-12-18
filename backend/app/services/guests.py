"""오늘 손님: 입장 확인, 결제, 오지 않은 손님, 빈자리. 예약 손님과 바로 온 손님을 똑같이 다룬다."""

import re

from app import rules
from app.handoff import Game
from app.refusal import Refusal, not_found
from app.services.records import (
    Assignment,
    AssignmentStatus,
    Guest,
    Reservation,
    ReservationStatus,
    assignment_status,
    reservation_status,
)
from app.services.shops import Shop
from app.visitor import Visit

WAITING = (ReservationStatus.RESERVED, AssignmentStatus.ASSIGNED)
PAID = (ReservationStatus.PAID, AssignmentStatus.PAID)
HERE = (ReservationStatus.SEATED, AssignmentStatus.SEATED, *PAID)


def wrong_code() -> Refusal:
    return Refusal("이 가게의 코드가 아닙니다. 다시 확인해 주세요.", 404)


def status_of(visit: Visit, guest: Guest) -> ReservationStatus | AssignmentStatus | None:
    if isinstance(guest, Reservation):
        return reservation_status(guest, visit.game, visit.now)
    return assignment_status(guest, visit.now)


def is_game_day(visit: Visit) -> bool:
    return visit.now.date() == visit.game.start_at.date()


def today_game(visit: Visit) -> Game | None:
    """오늘 열리는 경기. 재생 경기가 아니면 손님은 없다."""
    if is_game_day(visit):
        return visit.game
    today = visit.now.date()
    return next((g for g in visit.data.games.games if g.start_at.date() == today), None)


def can_check_in(visit: Visit, guest: Guest) -> bool:
    if status_of(visit, guest) not in WAITING:
        return False
    return (
        isinstance(guest, Assignment) or visit.now >= visit.game.start_at - rules.ENTRY_OPENS_BEFORE
    )


def can_pay(visit: Visit, guest: Guest) -> bool:
    """이미 넣은 음식값도 경기 날에는 고칠 수 있다."""
    return is_game_day(visit) and status_of(visit, guest) in HERE


def can_cancel(visit: Visit, guest: Guest) -> bool:
    return status_of(visit, guest) in WAITING and (
        isinstance(guest, Assignment) or visit.now >= visit.game.start_at
    )


def can_set_vacancy(visit: Visit) -> bool:
    return is_game_day(visit) and visit.now <= visit.game.end_at


def today_reservations(visit: Visit, shop: Shop) -> list[Reservation]:
    """오늘 올 예약 손님. 팬이 취소한 예약은 빠진다."""
    if not is_game_day(visit):
        return []
    return [
        item
        for item in visit.state.reservations
        if item.shop_id == shop.id and status_of(visit, item) != ReservationStatus.CANCELED
    ]


def today_assignments(visit: Visit, shop: Shop) -> list[Assignment]:
    if not is_game_day(visit):
        return []
    return [
        item
        for item in visit.state.assignments
        if item.shop_id == shop.id and status_of(visit, item) is not None
    ]


def split_qr(text: str) -> tuple[str | None, str]:
    """넣은 글자를 시연의 ID와 코드로 나눈다. 코드만 넣었으면 시연은 None이다."""
    if qr := re.fullmatch(r"golmok:([0-9a-f]{32}):(\w+)", text.strip()):
        return qr[1], qr[2]
    return None, re.sub(r"[^0-9A-Za-z]", "", text).upper()


def find_by_code(guests: list[Guest], shop: Shop, code: str) -> Guest:
    for guest in guests:
        if guest.shop_id == shop.id and guest.code == code:
            return guest
    raise wrong_code()


def find_by_id(guests: list[Guest], shop: Shop, guest_id: str) -> Guest:
    for guest in guests:
        if guest.shop_id == shop.id and guest.id == guest_id:
            return guest
    raise not_found()


def check_in(visit: Visit, guest: Guest) -> None:
    if not can_check_in(visit, guest):
        raise Refusal("지금은 확인할 수 없는 손님입니다.")
    forget_later(visit, guest)
    guest.seated_at = visit.now


def pay(visit: Visit, guest: Guest, food_amount: int) -> None:
    if not is_game_day(visit):
        raise Refusal("지금은 음식값을 넣을 수 없습니다.")
    if not can_pay(visit, guest):
        raise Refusal("먼저 입장을 확인해 주세요.")
    forget_later(visit, guest)
    guest.paid_at = guest.paid_at or visit.now  # 고칠 때는 처음 낸 시각을 둔다
    guest.food_amount = food_amount


def mark_no_show(visit: Visit, guest: Guest) -> None:
    if not can_cancel(visit, guest):
        raise Refusal("지금은 취소할 수 없는 손님입니다.")
    forget_later(visit, guest)
    guest.no_show_at = visit.now
    before = visit.state.vacancy.get(guest.shop_id, 0)
    change_vacancy(visit, guest.shop_id, guest.seats)
    guest.freed = visit.state.vacancy[guest.shop_id] - before


def set_vacancy(visit: Visit, shop: Shop, game: Game, count: int) -> None:
    if game.id != visit.game.id or not can_set_vacancy(visit):
        raise Refusal("지금은 빈자리를 넣을 수 없습니다.")
    if count > shop.max_people:
        raise Refusal("가게에 앉을 수 있는 인원보다 많습니다.")
    visit.state.vacancy[shop.id] = count
    # 뒤 장면에서 늘린 빈자리는 새로 넣은 수에 들어 있지 않으므로 나중에 빼지 않는다.
    for guest in [*visit.state.reservations, *visit.state.assignments]:
        if guest.shop_id == shop.id and guest.no_show_at and guest.no_show_at > visit.now:
            guest.freed = 0


def change_vacancy(visit: Visit, shop_id: str, people: int) -> None:
    """경기가 시작한 뒤에 빈 자리는 바로 앉을 자리로 쓴다."""
    vacancy = visit.state.vacancy.get(shop_id, 0) + people
    visit.state.vacancy[shop_id] = max(0, min(vacancy, visit.shop(shop_id).max_people))


def forget_later(visit: Visit, guest: Guest) -> None:
    """앞 장면으로 돌아와 손님을 새로 처리할 때, 그보다 뒤에 한 일을 지운다."""
    if guest.no_show_at and guest.no_show_at > visit.now:
        guest.no_show_at = None
        change_vacancy(visit, guest.shop_id, -guest.freed)
        guest.freed = 0
    if guest.paid_at and guest.paid_at > visit.now:
        guest.paid_at = guest.food_amount = None
    if guest.seated_at and guest.seated_at > visit.now:
        guest.seated_at = None
