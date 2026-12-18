"""외야석: 자리 내놓기, 예약, 취소. 시연에서는 재생 경기에만 연다."""

import random
import uuid
from datetime import datetime

from app import rules
from app.handoff import Game, GameData
from app.refusal import Refusal, not_found
from app.services import congestion
from app.services.guests import forget_later, status_of
from app.services.penalty import check_not_suspended
from app.services.records import Reservation, ReservationStatus, new_code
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


def is_accepting(visit: Visit, game: Game) -> bool:
    """자리를 내놓고 예약을 받는 때. 경기가 끝날 때까지다."""
    return is_open(game, visit.data.games, visit.now) and visit.now <= game.end_at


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


def people_offered(offers: dict[int, int]) -> int:
    return sum(size * count for size, count in offers.items())


def save_offer(visit: Visit, shop: Shop, game: Game, seats: dict[int, int]) -> None:
    if not is_accepting(visit, game):
        raise Refusal("지금은 자리를 내놓을 수 없는 경기입니다.")
    if any(seats.get(size, 0) < count for size, count in taken_seats(visit, shop).items()):
        raise Refusal("이미 예약된 좌석보다 적게 줄일 수 없습니다.")
    if people_offered(seats) > shop.max_people:
        raise Refusal("가게에 앉을 수 있는 인원보다 많습니다.")
    # 경기 중에 줄여 착석률을 높이지 못하게, 리포트는 가장 많이 내놓은 자리를 쓴다.
    if visit.now >= game.start_at:
        before = people_offered(visit.state.offers.get(shop.id, {}))
        visit.state.most_offered[shop.id] = max(visit.state.most_offered.get(shop.id, 0), before)
    else:
        visit.state.most_offered.pop(shop.id, None)
    visit.state.offers[shop.id] = seats


def my_reservations(visit: Visit) -> list[Reservation]:
    """이 기기가 한 예약. 먼저 한 것이 앞에 온다."""
    return [item for item in visit.state.reservations if item.device_id == visit.device_id]


def is_reserved(visit: Visit, game: Game) -> bool:
    """이 기기에 아직 입장하지 않은 예약이 있는지."""
    return game.id == visit.game.id and any(
        status_of(visit, record) == ReservationStatus.RESERVED for record in my_reservations(visit)
    )


def reserve(
    visit: Visit, game: Game, shop: Shop, party_size: int, seat_size: int | None = None
) -> Reservation:
    check_not_suspended(visit)
    if not is_accepting(visit, game):
        raise Refusal("이 경기는 예약을 받지 않습니다.")
    if congestion.is_paused(visit):
        raise Refusal("역이 붐벼 잠시 예약을 받지 않습니다.")
    if is_reserved(visit, game):
        raise Refusal("아직 입장하지 않은 예약이 있습니다.")
    seats = open_seats(visit, shop)
    if seat_size is None:
        seat_size = smallest_seat(seats, party_size)
    elif seat_size < party_size:
        raise Refusal("일행보다 작은 좌석은 고를 수 없습니다.")
    elif not seats[seat_size]:
        seat_size = None
    if seat_size is None:
        raise Refusal("방금 자리가 찼습니다. 다른 가게를 골라 주세요.")
    reservations = visit.state.reservations
    record = Reservation(
        id=uuid.uuid4().hex,
        code=new_code({item.code for item in reservations}, random.SystemRandom()),
        number=1 + sum(item.shop_id == shop.id for item in reservations),
        shop_id=shop.id,
        party_size=party_size,
        seat_size=seat_size,
        device_id=visit.device_id,
    )
    reservations.append(record)
    return record


def cancel(visit: Visit, reservation_id: str) -> Reservation:
    record = next((item for item in my_reservations(visit) if item.id == reservation_id), None)
    if record is None:
        raise not_found()
    if status_of(visit, record) != ReservationStatus.RESERVED:
        raise Refusal("취소할 수 없는 예약입니다.")
    forget_later(visit, record)
    record.canceled_at = visit.now
    return record
