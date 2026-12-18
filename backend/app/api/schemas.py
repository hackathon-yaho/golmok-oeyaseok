"""여러 API가 함께 쓰는 모양. 화면 쪽은 `frontend/src/api/types.ts`에 있다."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.services.shops import Side


class SourceOut(BaseModel):
    """서버가 가진 것에서 보일 칸만 골라 담는다."""

    model_config = ConfigDict(from_attributes=True)


class GameRefOut(SourceOut):
    id: str
    start_at: datetime
    home: str
    away: str


class ShopOut(SourceOut):
    id: str
    name: str
    category: str
    address: str
    lat: float
    lng: float
    side: Side


class SeatCountOut(BaseModel):
    size: int
    count: int


class RangeOut(BaseModel):
    min: int
    max: int
