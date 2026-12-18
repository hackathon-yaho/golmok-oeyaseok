from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict

from app.api.deps import VisitorDep
from app.services.shops import Side

router = APIRouter(prefix="/shops", tags=["shops"])


class ShopOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    category: str
    address: str
    lat: float
    lng: float
    side: Side


@router.get("")
def list_shops(visitor: VisitorDep) -> list[ShopOut]:
    return visitor.server.shops
