from typing import Annotated, Literal, Self

from fastapi import APIRouter, Response
from pydantic import BaseModel, Field, model_validator

from app import rules
from app.api.deps import DEMO_COOKIE, VisitorDep, set_id_cookie
from app.api.schemas import GameRefOut
from app.services import guests
from app.services.records import AssignmentStatus, Guest, Reservation, ReservationStatus
from app.services.shops import Shop
from app.visitor import Visit, Visitor

router = APIRouter(prefix="/shops/{shop_id}", tags=["guests"])

# 예약 손님과 바로 온 손님
Kind = Literal["reservations", "assignments"]


class GuestOut(BaseModel):
    id: str
    code: str
    status: ReservationStatus | AssignmentStatus
    party_size: int
    food_amount: int | None
    can_check_in: bool
    can_pay: bool
    can_cancel: bool


class ReservationGuestOut(GuestOut):
    nickname: str
    seat_size: int


AnyGuestOut = ReservationGuestOut | GuestOut


class TodayOut(BaseModel):
    game: GameRefOut | None
    reservations: list[ReservationGuestOut]
    assignments: list[GuestOut]
    vacancy: int | None
    can_set_vacancy: bool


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


class VacancyIn(BaseModel):
    game_id: str
    count: Annotated[int, Field(ge=0)]


def guest_out(visit: Visit, guest: Guest) -> AnyGuestOut:
    status = guests.status_of(visit, guest)
    values = {
        "id": guest.id,
        "code": guest.code,
        "status": status,
        "party_size": guest.party_size,
        "food_amount": guest.food_amount if status in guests.PAID else None,
        "can_check_in": guests.can_check_in(visit, guest),
        "can_pay": guests.can_pay(visit, guest),
        "can_cancel": guests.can_cancel(visit, guest),
    }
    if isinstance(guest, Reservation):
        return ReservationGuestOut(**values, nickname=guest.nickname, seat_size=guest.seat_size)
    return GuestOut(**values)


def today_out(visit: Visit, shop: Shop) -> TodayOut:
    game = guests.today_game(visit)
    return TodayOut(
        game=game and GameRefOut.model_validate(game),
        reservations=[guest_out(visit, item) for item in guests.today_reservations(visit, shop)],
        assignments=[guest_out(visit, item) for item in guests.today_assignments(visit, shop)],
        vacancy=visit.state.vacancy.get(shop.id) if guests.is_game_day(visit) else None,
        can_set_vacancy=guests.can_set_vacancy(visit),
    )


@router.get("/today")
def read_today(shop_id: str, visitor: VisitorDep) -> TodayOut:
    visit = visitor.read()
    return today_out(visit, visit.shop(shop_id))


@router.put("/vacancy")
def set_vacancy(shop_id: str, body: VacancyIn, visitor: VisitorDep) -> TodayOut:
    with visitor.write() as visit:
        shop = visit.shop(shop_id)
        guests.set_vacancy(visit, shop, visit.find_game(body.game_id), body.count)
        return today_out(visit, shop)


@router.post("/{kind}/check-in")
def check_in(
    shop_id: str, kind: Kind, body: CheckInIn, visitor: VisitorDep, response: Response
) -> AnyGuestOut:
    demo_id, code = guests.split_qr(body.code or "")
    if demo_id and demo_id != visitor.demo_id:
        # 다른 기기의 QR이다. 그 시연을 열어 확인하고, 확인된 뒤에만 이 기기를 그 시연에 잇는다.
        visitor = Visitor(visitor.server, demo_id, visitor.device_id)
        if not visitor.exists():
            raise guests.wrong_code()
    with visitor.write() as visit:
        shop, everyone = visit.shop(shop_id), getattr(visit.state, kind)
        guest = (
            guests.find_by_id(everyone, shop, body.id)
            if body.id is not None
            else guests.find_by_code(everyone, shop, code)
        )
        guests.check_in(visit, guest)
        result = guest_out(visit, guest)
    set_id_cookie(response, DEMO_COOKIE, visitor.demo_id, rules.DEMO_KEPT)
    return result


@router.post("/{kind}/{guest_id}/payment")
def pay(
    shop_id: str, kind: Kind, guest_id: str, body: PaymentIn, visitor: VisitorDep
) -> AnyGuestOut:
    with visitor.write() as visit:
        guest = guests.find_by_id(getattr(visit.state, kind), visit.shop(shop_id), guest_id)
        guests.pay(visit, guest, body.food_amount)
        return guest_out(visit, guest)


@router.post("/{kind}/{guest_id}/no-show")
def mark_no_show(shop_id: str, kind: Kind, guest_id: str, visitor: VisitorDep) -> AnyGuestOut:
    with visitor.write() as visit:
        guest = guests.find_by_id(getattr(visit.state, kind), visit.shop(shop_id), guest_id)
        guests.mark_no_show(visit, guest)
        return guest_out(visit, guest)
