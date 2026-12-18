"""시연 가게. 상호, 업종, 위치는 실제이고 구역과 좌석은 순서대로 붙인 값이다."""

from typing import Literal

from app import rules
from app.handoff import ShopInfo

Side = Literal["home", "away"]


class Shop(ShopInfo):
    side: Side
    seats: dict[int, int]  # 몇 인석인지 → 개수

    @property
    def max_people(self) -> int:
        return sum(size * count for size, count in self.seats.items())


def open_shops(infos: list[ShopInfo]) -> list[Shop]:
    return [
        Shop(
            **info.model_dump(),
            side="away" if index % 2 else "home",
            seats=dict(
                zip(
                    rules.SEAT_SIZES,
                    rules.SHOP_SEATS[index % len(rules.SHOP_SEATS)],
                    strict=True,
                )
            ),
        )
        for index, info in enumerate(infos)
    ]
