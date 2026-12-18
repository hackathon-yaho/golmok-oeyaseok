"""모든 시연이 똑같이 갖고 시작하는 기록(R-DATA-05).

방문자가 혼자 써도 가게에 손님이 있고 리포트에 숫자가 있게 한다. 방문자가 만든 기록과 똑같이 다룬다.
"""

import random
from datetime import timedelta

from app import rules
from app.handoff import Game
from app.services.records import DemoState, GameRecords, Reservation, new_code
from app.services.shops import Shop

# 가게의 좌석(`rules.SHOP_SEATS`)과 같은 순서로 돌려 쓴다.
# 내놓은 2·4·6인석, 예약(좌석, 인원). 인원이 음수면 오지 않은 손님이다.
SEEDS = [
    ((2, 2, 1), [(2, 2), (2, 2), (4, 4), (4, 3)]),
    ((2, 2, 0), [(2, 2), (2, 2), (4, 4), (4, 3)]),
    ((2, 3, 1), [(2, 2), (2, -2), (4, 4), (4, 4), (6, 5)]),
    ((3, 3, 2), [(2, 2), (2, 2), (4, 3), (4, 4), (6, 6)]),
    ((2, 3, 2), [(2, 2), (2, -2), (4, 4), (6, 5), (6, 6)]),
]


def minutes(count: int) -> timedelta:
    return timedelta(minutes=count)


def first_state(shops: list[Shop], game: Game) -> DemoState:
    """재생 경기의 기록만 담은 처음 상태."""
    state = DemoState()
    fill(state, shops, game, random.Random(0))  # 모든 시연의 코드가 같다
    return state


def other_records(shops: list[Shop], game: Game) -> GameRecords:
    """재생 경기가 아닌 경기의 처음 기록. 가게마다 뒤의 예약을 덜어 경기마다 다르게 한다."""
    rng = random.Random(game.id)  # 모든 시연에서 같고 경기마다 다르다
    full = GameRecords()
    fill(full, shops, game, rng)
    records = GameRecords(offers=full.offers)
    for shop in shops:
        mine = [item for item in full.reservations if item.shop_id == shop.id]
        for record in mine[: max(0, len(mine) - rng.randint(0, 2))]:
            record.id = f"{record.id}-{game.id}"
            record.game_id = game.id
            records.reservations.append(record)
    return records


def fill(records: GameRecords, shops: list[Shop], game: Game, rng: random.Random) -> None:
    used: set[str] = set()
    after_game = game.end_at + minutes(10)

    for index, shop in enumerate(shops):
        if index < rules.EMPTY_SHOP_COUNT:
            continue
        offered, reservations = SEEDS[index % len(SEEDS)]
        records.offers[shop.id] = dict(zip(rules.SEAT_SIZES, offered, strict=True))

        for order, (seat_size, party) in enumerate(reservations):
            record = Reservation(
                id=f"seed-r-{shop.id}-{order}",
                code=new_code(used, rng),
                number=order + 1,
                shop_id=shop.id,
                party_size=abs(party),
                seat_size=seat_size,
            )
            if party > 0:
                record.seated_at = game.start_at + minutes(15 * order - 30)
                record.paid_at = after_game if order % 2 else game.start_at + minutes(120)
                record.food_amount = party * 21_000 - order * 1_000
            records.reservations.append(record)
