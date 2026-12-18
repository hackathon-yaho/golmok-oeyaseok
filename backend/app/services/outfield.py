"""외야석: 자리 내놓기, 예약, 취소. 시연에서는 재생 경기에만 연다."""

import random
import uuid
from datetime import datetime

from app import rules
from app.handoff import Game, GameData
from app.refusal import Refusal, not_found
from app.services.guests import change_vacancy, forget_later
from app.services.penalty import check_not_suspended
from app.services.records import (
    RESERVATION_CODE,
    Reservation,
    ReservationStatus,
    new_code,
    reservation_status,
)
from app.services.shops import Shop
from app.visitor import Visit

# 좌석을 차지하지 않는 예약
GONE = {ReservationStatus.CANCELED, ReservationStatus.NO_SHOW}


def is_open(game: Game, games: GameData, now: datetime) -> bool:
    """나온 예보 가운데 하나라도 넘침이면 연다. 한번 열면 전날 예보가 바뀌어도 닫지 않는다."""
    if game.id != games.replay_game_id or game.start_at.time() < rules.OUTFIELD_OPENS_FROM:
        return False
    return (now >= game.start_at - rules.WEEK_BEFORE and game.week_before.is_overflow) or (
        now >= game.start_at - rules.DAY_BEFORE and game.day_before.is_overflow
    )


def can_offer(visit: Visit, game: Game) -> bool:
    return is_open(game, visit.data.games, visit.now) and visit.now <= game.end_at


def is_accepting(visit: Visit, game: Game) -> bool:
    return is_open(game, visit.data.games, visit.now) and visit.now < game.start_at


def status_of(visit: Visit, record: Reservation) -> ReservationStatus:
    return reservation_status(record, visit.game, visit.now)


def offered_seats(visit: Visit, shop: Shop) -> dict[int, int]:
    """내놓은 좌석. 내놓지 않은 종류는 0이다."""
    offered = visit.state.offers.get(shop.id, {})
    return {size: offered.get(size, 0) for size in rules.SEAT_SIZES}


def taken_seats(visit: Visit, shop: Shop) -> dict[int, int]:
    taken = dict.fromkeys(rules.SEAT_SIZES, 0)
    for record in visit.state.reservations:
        if record.shop_id == shop.id and status_of(visit, record) not in GONE:
            taken[record.seat_size] += 1
    return taken


def open_seats(visit: Visit, shop: Shop) -> dict[int, int]:
    taken = taken_seats(visit, shop)
    return {size: max(0, count - taken[size]) for size, count in offered_seats(visit, shop).items()}


def smallest_seat(seats: dict[int, int], party_size: int) -> int | None:
    """일행이 들어갈 수 있는 가장 작은 빈 좌석."""
    return min(
        (size for size, count in seats.items() if count and size >= party_size), default=None
    )


def save_offer(visit: Visit, shop: Shop, game: Game, seats: dict[int, int]) -> None:
    if not can_offer(visit, game):
        raise Refusal("지금은 자리를 내놓을 수 없는 경기입니다.")
    if any(seats.get(size, 0) < count for size, count in taken_seats(visit, shop).items()):
        raise Refusal("이미 예약된 좌석보다 적게 줄일 수 없습니다.")
    if sum(size * count for size, count in seats.items()) > shop.max_people:
        raise Refusal("가게에 앉을 수 있는 인원보다 많습니다.")
    # 경기 중에 줄여 착석률을 높이지 못하게, 리포트는 시작할 때의 값을 쓴다.
    if visit.now >= game.start_at:
        visit.state.offers_at_start.setdefault(shop.id, dict(visit.state.offers.get(shop.id, {})))
    else:
        visit.state.offers_at_start.pop(shop.id, None)
    visit.state.offers[shop.id] = seats


def my_reservations(visit: Visit) -> list[Reservation]:
    """이 기기가 한 예약. 먼저 한 것이 앞에 온다."""
    return [item for item in visit.state.reservations if item.device_id == visit.device_id]


def is_reserved(visit: Visit, game: Game) -> bool:
    """이 기기가 이 경기를 이미 예약했는지. 취소한 예약은 세지 않는다."""
    return game.id == visit.game.id and any(
        status_of(visit, record) != ReservationStatus.CANCELED for record in my_reservations(visit)
    )


def reserve(visit: Visit, game: Game, shop: Shop, party_size: int, nickname: str) -> Reservation:
    check_not_suspended(visit)
    if not is_accepting(visit, game):
        raise Refusal("이 경기는 예약을 받지 않습니다.")
    if is_reserved(visit, game):
        raise Refusal("이 경기는 이미 예약했습니다.")
    seat_size = smallest_seat(open_seats(visit, shop), party_size)
    if seat_size is None:
        raise Refusal("방금 자리가 찼습니다. 다른 가게를 골라 주세요.")
    record = Reservation(
        id=uuid.uuid4().hex,
        code=new_code(
            RESERVATION_CODE,
            {item.code for item in visit.state.reservations},
            random.SystemRandom(),
        ),
        shop_id=shop.id,
        nickname=nickname,
        party_size=party_size,
        seat_size=seat_size,
        device_id=visit.device_id,
    )
    visit.state.reservations.append(record)
    return record


def cancel(visit: Visit, reservation_id: str) -> Reservation:
    record = next((item for item in my_reservations(visit) if item.id == reservation_id), None)
    if record is None:
        raise not_found()
    if status_of(visit, record) != ReservationStatus.RESERVED:
        raise Refusal("취소할 수 없는 예약입니다.")
    forget_later(visit, record)
    record.canceled_at = visit.now
    if visit.now >= visit.game.start_at:
        change_vacancy(visit, record.shop_id, record.seats)
    return record
