"""외야석: 자리 내놓기, 예약, 취소. 일주일 안에 시작하는 경기를 모두 연다."""

import random
import uuid
from datetime import datetime

from app import rules
from app.handoff import Game
from app.refusal import Refusal, not_found
from app.services.guests import forget_later, is_waiting, status_of
from app.services.penalty import check_not_suspended
from app.services.records import Reservation, ReservationStatus, new_code
from app.services.shops import Shop, Side
from app.visitor import Visit

# 좌석을 차지하지 않는 예약
GONE = {ReservationStatus.CANCELED, ReservationStatus.NO_SHOW}


def is_open(game: Game, now: datetime) -> bool:
    """예보와 시작 시각은 보지 않는다. 한번 열면 닫지 않는다."""
    return now >= game.start_at - rules.WEEK_BEFORE


def is_accepting(game: Game, now: datetime) -> bool:
    """자리를 내놓고 새 예약을 받는 때. 경기가 시작하기 전까지다."""
    return is_open(game, now) and now < game.start_at


def offered_seats(visit: Visit, shop: Shop, game: Game) -> dict[int, int]:
    """내놓은 좌석. 내놓지 않은 종류는 0이다."""
    offered = visit.records(game).offers.get(shop.id, {})
    return {size: offered.get(size, 0) for size in rules.SEAT_SIZES}


def taken_seats(visit: Visit, shop: Shop, game: Game) -> dict[int, int]:
    taken = dict.fromkeys(rules.SEAT_SIZES, 0)
    for record in visit.records(game).reservations:
        if record.shop_id == shop.id and status_of(visit, record) not in GONE:
            taken[record.seat_size] += 1
    return taken


def open_seats(visit: Visit, shop: Shop, game: Game) -> dict[int, int]:
    taken = taken_seats(visit, shop, game)
    offered = offered_seats(visit, shop, game)
    return {size: max(0, count - taken[size]) for size, count in offered.items()}


def smallest_seat(seats: dict[int, int], party_size: int) -> int | None:
    """일행이 들어갈 수 있는 가장 작은 빈 좌석."""
    return min(
        (size for size, count in seats.items() if count and size >= party_size), default=None
    )


def people_offered(offers: dict[int, int]) -> int:
    return sum(size * count for size, count in offers.items())


def save_offer(visit: Visit, shop: Shop, game: Game, seats: dict[int, int]) -> None:
    if not is_accepting(game, visit.now):
        raise Refusal("지금은 자리를 내놓을 수 없는 경기입니다.")
    if any(seats.get(size, 0) < count for size, count in taken_seats(visit, shop, game).items()):
        raise Refusal("이미 예약된 좌석보다 적게 줄일 수 없습니다.")
    if people_offered(seats) > shop.max_people:
        raise Refusal("가게에 앉을 수 있는 인원보다 많습니다.")
    visit.records(game).offers[shop.id] = seats


def my_reservations(visit: Visit) -> list[Reservation]:
    """이 기기가 모든 경기에 한 예약. 먼저 한 것이 앞에 온다."""
    mine = [item for item in visit.all_reservations() if item.device_id == visit.device_id]
    return sorted(mine, key=lambda item: item.turn)  # 차례가 없는 옛 기록은 있던 순서를 지킨다


def is_reserved(visit: Visit) -> bool:
    """이 기기에 아직 입장하지 않은 예약이 있는지. 어느 경기의 것이든 하나만 둔다.

    끝난 경기의 것은 세지 않는다. 입장도 취소도 못 해서, 세면 다시는 예약할 수 없다.
    """
    return any(is_waiting(visit, record) for record in my_reservations(visit))


def reserve(
    visit: Visit,
    game: Game,
    shop: Shop,
    party_size: int,
    seat_size: int | None = None,
    cheering: Side | None = None,
) -> Reservation:
    check_not_suspended(visit)
    if not is_accepting(game, visit.now):
        raise Refusal("이 경기는 예약을 받지 않습니다.")
    if is_reserved(visit):
        raise Refusal("아직 입장하지 않은 예약이 있습니다.")
    seats = open_seats(visit, shop, game)
    if seat_size is None:
        seat_size = smallest_seat(seats, party_size)
    elif seat_size < party_size:
        raise Refusal("일행보다 작은 좌석은 고를 수 없습니다.")
    elif not seats[seat_size]:
        seat_size = None
    if seat_size is None:
        raise Refusal("방금 자리가 찼습니다. 다른 가게를 골라 주세요.")
    reservations = visit.records(game).reservations
    every = visit.all_reservations()
    record = Reservation(
        id=uuid.uuid4().hex,
        code=new_code({item.code for item in every}, random.SystemRandom()),
        number=1 + sum(item.shop_id == shop.id for item in reservations),
        shop_id=shop.id,
        party_size=party_size,
        seat_size=seat_size,
        cheering=cheering,
        device_id=visit.device_id,
        game_id=None if game.id == visit.game.id else game.id,
        turn=1 + max((item.turn for item in every), default=0),
        reserved_at=visit.now,
    )
    reservations.append(record)
    return record


def can_cancel(visit: Visit, record: Reservation) -> bool:
    """팬이 취소할 수 있는지. 노쇼로 처리되기 전이고 경기가 끝나기 전이다."""
    return is_waiting(visit, record)


def cancel(visit: Visit, reservation_id: str) -> Reservation:
    record = next((item for item in my_reservations(visit) if item.id == reservation_id), None)
    if record is None:
        raise not_found()
    if not can_cancel(visit, record):
        raise Refusal("취소할 수 없는 예약입니다.")
    forget_later(visit, record)
    record.canceled_at = visit.now
    return record
