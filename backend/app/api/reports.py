"""경기 다음 날 리포트와 달별 골목 흐름."""

from fastapi import APIRouter
from pydantic import BaseModel

from app.api.deps import VisitorDep
from app.api.schemas import GameRefOut, ShopOut
from app.handoff import StreetFlow
from app.refusal import not_found
from app.services import reports
from app.services.reports import ReportNumbers

router = APIRouter(tags=["reports"])


class ShopReportRow(ReportNumbers):
    shop: ShopOut


class GameReportOut(BaseModel):
    game: GameRefOut
    shops: list[ShopReportRow]
    total: ReportNumbers


class ShopReportOut(BaseModel):
    game: GameRefOut
    numbers: ReportNumbers


@router.get("/reports")
def list_reports(visitor: VisitorDep) -> list[GameRefOut]:
    visit = visitor.read()
    return [GameRefOut.model_validate(visit.game)] if reports.is_out(visit) else []


@router.get("/reports/{game_id}")
def read_report(game_id: str, visitor: VisitorDep) -> GameReportOut:
    visit = visitor.read()
    if game_id != visit.game.id or not reports.is_out(visit):
        raise not_found()
    rows = [reports.shop_numbers(visit, shop) for shop in visit.shops]
    return GameReportOut(
        game=GameRefOut.model_validate(visit.game),
        shops=[
            ShopReportRow(**row.model_dump(), shop=ShopOut.model_validate(shop))
            for shop, row in zip(visit.shops, rows, strict=True)
        ],
        total=reports.total_numbers(rows),
    )


@router.get("/shops/{shop_id}/reports")
def list_shop_reports(shop_id: str, visitor: VisitorDep) -> list[ShopReportOut]:
    visit = visitor.read()
    shop = visit.shop(shop_id)
    if not reports.is_out(visit):
        return []
    return [
        ShopReportOut(
            game=GameRefOut.model_validate(visit.game),
            numbers=reports.shop_numbers(visit, shop),
        )
    ]


@router.get("/street-flow")
def list_months(visitor: VisitorDep) -> list[str]:
    return [flow.month for flow in visitor.server.data.street_flow]


@router.get("/street-flow/{month}")
def read_street_flow(month: str, visitor: VisitorDep) -> StreetFlow:
    for flow in visitor.server.data.street_flow:
        if flow.month == month:
            return flow
    raise not_found()
