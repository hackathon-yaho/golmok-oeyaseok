"""경기 다음 날 리포트. 기록에서 볼 때 계산한다."""

from pydantic import BaseModel

from app.models import Scene
from app.services import guests
from app.services.clock import scene_time
from app.services.records import ReservationStatus
from app.services.shops import Shop
from app.visitor import Visit


class ReportNumbers(BaseModel):
    offered: int = 0
    reserved: int = 0
    seated: int = 0
    occupancy: int | None = None
    payment_count: int = 0
    payment_amount: int = 0
    walk_in_assigned: int = 0
    walk_in_seated: int = 0
    walk_in_payment_count: int = 0
    walk_in_payment_amount: int = 0


def is_out(visit: Visit) -> bool:
    return visit.now >= scene_time(Scene.NEXT_DAY, visit.game)


def shop_numbers(visit: Visit, shop: Shop) -> ReportNumbers:
    state = visit.state
    offers = state.offers_at_start.get(shop.id, state.offers.get(shop.id, {}))
    result = ReportNumbers(offered=sum(size * count for size, count in offers.items()))
    for item in state.reservations:
        status = guests.status_of(visit, item)
        if item.shop_id != shop.id or status == ReservationStatus.CANCELED:
            continue
        result.reserved += item.party_size
        if status in guests.HERE:
            result.seated += item.party_size
        if status in guests.PAID:
            result.payment_count += 1
            result.payment_amount += item.food_amount or 0
    for item in state.assignments:
        status = guests.status_of(visit, item)
        if item.shop_id != shop.id or status is None:
            continue
        result.walk_in_assigned += item.party_size
        if status in guests.HERE:
            result.walk_in_seated += item.party_size
        if status in guests.PAID:
            result.walk_in_payment_count += 1
            result.walk_in_payment_amount += item.food_amount or 0
    return with_occupancy(result)


def with_occupancy(numbers: ReportNumbers) -> ReportNumbers:
    # 0.5는 올린다(round는 짝수로 가른다).
    if numbers.offered:
        numbers.occupancy = (200 * numbers.seated + numbers.offered) // (2 * numbers.offered)
    return numbers


def total_numbers(rows: list[ReportNumbers]) -> ReportNumbers:
    total = ReportNumbers()
    for row in rows:
        for name in ReportNumbers.model_fields:
            if name != "occupancy":
                setattr(total, name, getattr(total, name) + getattr(row, name))
    return with_occupancy(total)
