from datetime import datetime
from typing import Annotated, Literal

from fastapi import APIRouter
from pydantic import BaseModel, Field

from app import rules
from app.api.deps import VisitorDep
from app.api.schemas import GameRefOut, ShopOut
from app.services import guests, outfield
from app.services.penalty import penalty_of
from app.services.records import Reservation, ReservationStatus
from app.services.shops import Side
from app.visitor import Visit

router = APIRouter(prefix="/reservations", tags=["reservations"])


class ReservationIn(BaseModel):
    game_id: str
    shop_id: str
    party_size: Annotated[int, Field(ge=rules.PARTY_SIZE_MIN, le=rules.PARTY_SIZE_MAX)]
    # 아직 이 값을 보내지 않는 화면이 있어 비워 둘 수 있다. 비우면 서버가 고른다.
    seat_size: Literal[*rules.SEAT_SIZES] | None = None
    cheering: Side | None = None


class ReservationOut(BaseModel):
    id: str
    code: str
    qr_value: str
    status: ReservationStatus
    game: GameRefOut
    shop: ShopOut
    number: int
    party_size: int
    seat_size: int
    cheering: Side | None
    arrive_by: datetime
    can_cancel: bool


class PenaltyOut(BaseModel):
    no_show_count: int
    is_warned: bool
    suspended_until: datetime | None
    suspension_count: int
    suspension_days: int


class MyReservationsOut(BaseModel):
    reservations: list[ReservationOut]
    penalty: PenaltyOut


def to_out(visit: Visit, record: Reservation) -> ReservationOut:
    status = guests.status_of(visit, record)
    return ReservationOut(
        id=record.id,
        code=record.code,
        # 다른 기기가 읽어도 같은 시연에서 확인되도록 시연의 ID를 함께 담는다.
        qr_value=f"golmok:{visit.demo_id}:{record.code}",
        status=status,
        game=GameRefOut.model_validate(visit.game_of(record)),
        shop=ShopOut.model_validate(visit.shop(record.shop_id)),
        number=record.number,
        party_size=record.party_size,
        seat_size=record.seat_size,
        cheering=record.cheering,
        arrive_by=guests.arrive_by_of(visit, record),
        can_cancel=outfield.can_cancel(visit, record),
    )


@router.get("")
def list_reservations(visitor: VisitorDep) -> MyReservationsOut:
    visit = visitor.read()
    penalty = penalty_of(visit)
    return MyReservationsOut(
        reservations=[to_out(visit, record) for record in outfield.my_reservations(visit)],
        penalty=PenaltyOut(
            no_show_count=penalty.no_show_count,
            is_warned=penalty.is_warned,
            suspended_until=penalty.suspended_until,
            suspension_count=rules.SUSPENSION_COUNT,
            suspension_days=rules.SUSPENSION_PERIOD.days,
        ),
    )


@router.post("")
def reserve(body: ReservationIn, visitor: VisitorDep) -> ReservationOut:
    with visitor.write() as visit:
        game, shop = visit.find_game(body.game_id), visit.shop(body.shop_id)
        return to_out(
            visit,
            outfield.reserve(visit, game, shop, body.party_size, body.seat_size, body.cheering),
        )


@router.post("/{reservation_id}/cancel")
def cancel(reservation_id: str, visitor: VisitorDep) -> ReservationOut:
    with visitor.write() as visit:
        return to_out(visit, outfield.cancel(visit, reservation_id))
