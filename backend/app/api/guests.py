from datetime import datetime
from typing import Annotated, Self

from fastapi import APIRouter, Response
from pydantic import BaseModel, Field, model_validator

from app import rules
from app.api.deps import DEMO_COOKIE, VisitorDep, set_id_cookie
from app.api.schemas import GameRefOut
from app.services import guests
from app.services.records import Reservation, ReservationStatus
from app.services.shops import Shop
from app.visitor import Visit, Visitor

router = APIRouter(prefix="/shops/{shop_id}", tags=["guests"])


class GuestOut(BaseModel):
    id: str
    code: str
    number: int
    status: ReservationStatus
    party_size: int
    seat_size: int
    arrive_by: datetime
    food_amount: int | None
    can_check_in: bool
    can_pay: bool
    can_cancel: bool


class TodayOut(BaseModel):
    game: GameRefOut | None
    reservations: list[GuestOut]


class CheckInIn(BaseModel):
    code: Annotated[str | None, Field(max_length=2000)] = None
    id: str | None = None

    @model_validator(mode="after")
    def check_one_key(self) -> Self:
        if (self.code is None) == (self.id is None):
            raise ValueError("code와 id 가운데 하나만 보낸다")
        return self


class PaymentIn(BaseModel):
    food_amount: Annotated[int, Field(ge=1, le=rules.FOOD_AMOUNT_MAX)]


def guest_out(visit: Visit, record: Reservation) -> GuestOut:
    status = guests.status_of(visit, record)
    return GuestOut(
        id=record.id,
        code=record.code,
        number=record.number,
        status=status,
        party_size=record.party_size,
        seat_size=record.seat_size,
        arrive_by=guests.arrive_by_of(visit, record),
        food_amount=record.food_amount if status == ReservationStatus.PAID else None,
        can_check_in=guests.can_check_in(visit, record),
        can_pay=guests.can_pay(visit, record),
        can_cancel=guests.can_cancel(visit, record),
    )


def today_out(visit: Visit, shop: Shop) -> TodayOut:
    game = guests.today_game(visit)
    return TodayOut(
        game=game and GameRefOut.model_validate(game),
        reservations=[guest_out(visit, item) for item in guests.today_reservations(visit, shop)],
    )


@router.get("/today")
def read_today(shop_id: str, visitor: VisitorDep) -> TodayOut:
    visit = visitor.read()
    return today_out(visit, visit.shop(shop_id))


@router.post("/reservations/check-in")
def check_in(shop_id: str, body: CheckInIn, visitor: VisitorDep, response: Response) -> GuestOut:
    demo_id, code = guests.split_qr(body.code or "")
    if demo_id and demo_id != visitor.demo_id:
        # 다른 기기의 QR이다. 그 시연을 열어 확인하고, 확인된 뒤에만 이 기기를 그 시연에 잇는다.
        visitor = Visitor(visitor.server, demo_id, visitor.device_id)
        if not visitor.exists():
            raise guests.wrong_code()
    with visitor.write() as visit:
        shop = visit.shop(shop_id)
        record = (
            guests.find_by_id(visit, shop, body.id)
            if body.id is not None
            else guests.find_by_code(visit, shop, code)
        )
        guests.check_in(visit, record)
        result = guest_out(visit, record)
    set_id_cookie(response, DEMO_COOKIE, visitor.demo_id, rules.DEMO_KEPT)
    return result


@router.post("/reservations/{reservation_id}/payment")
def pay(shop_id: str, reservation_id: str, body: PaymentIn, visitor: VisitorDep) -> GuestOut:
    with visitor.write() as visit:
        record = guests.find_by_id(visit, visit.shop(shop_id), reservation_id)
        guests.pay(visit, record, body.food_amount)
        return guest_out(visit, record)


@router.post("/reservations/{reservation_id}/no-show")
def mark_no_show(shop_id: str, reservation_id: str, visitor: VisitorDep) -> GuestOut:
    with visitor.write() as visit:
        record = guests.find_by_id(visit, visit.shop(shop_id), reservation_id)
        guests.mark_no_show(visit, record)
        return guest_out(visit, record)
