"""모든 시연이 똑같이 갖고 시작하는 기록(R-DATA-05).

방문자가 혼자 써도 가게에 손님이 있고 리포트에 숫자가 있게 한다. 방문자가 만든 기록과 똑같이 다룬다.
"""

import random
from datetime import timedelta
from itertools import cycle

from app import rules
from app.handoff import Game
from app.services.records import (
    ASSIGNMENT_CODE,
    RESERVATION_CODE,
    Assignment,
    DemoState,
    Reservation,
    hold_until,
    new_code,
)
from app.services.shops import Shop

NICKNAMES = [
    "외야지기",
    "치맥한잔",
    "직관요정",
    "막내삼촌",
    "퇴근후야구",
    "파울볼",
    "구회말투아웃",
    "주말엔야구",
    "응원봉",
    "야구장가자",
]

# 가게의 좌석(`rules.SHOP_SEATS`)과 같은 순서로 돌려 쓴다.
# 내놓은 2·4·6인석, 예약(좌석, 인원), 남은 빈자리, 배정(인원). 인원이 음수면 오지 않은 손님이다.
SEEDS = [
    ((2, 2, 1), [(2, 2), (2, 2), (4, 4), (4, 3)], 8, [3]),
    ((3, 3, 0), [(2, 2), (2, 2), (4, 4), (4, 3)], 6, [2, -4]),
    ((2, 3, 1), [(2, 2), (2, -2), (4, 4), (4, 4), (6, 5)], 4, [2]),
    ((3, 3, 2), [(2, 2), (2, 2), (4, 3), (4, 4), (6, 6)], 10, [4, 2]),
    ((2, 3, 2), [(2, 2), (2, -2), (4, 4), (6, 5), (6, 6)], 4, [5]),
]


def minutes(count: int) -> timedelta:
    return timedelta(minutes=count)


def first_state(shops: list[Shop], game: Game) -> DemoState:
    rng = random.Random(0)  # 모든 시연의 코드가 같다
    used: set[str] = set()
    nicknames = cycle(NICKNAMES)
    after_game = game.end_at + minutes(10)
    state = DemoState()

    for index, shop in enumerate(shops):
        if index < rules.EMPTY_SHOP_COUNT:
            continue
        offered, reservations, vacancy, assignments = SEEDS[index % len(SEEDS)]
        state.offers[shop.id] = dict(zip(rules.SEAT_SIZES, offered, strict=True))
        state.vacancy[shop.id] = vacancy

        for order, (seat_size, party) in enumerate(reservations):
            record = Reservation(
                id=f"seed-r-{shop.id}-{order}",
                code=new_code(RESERVATION_CODE, used, rng),
                shop_id=shop.id,
                nickname=next(nicknames),
                party_size=abs(party),
                seat_size=seat_size,
            )
            if party > 0:
                record.seated_at = game.start_at + minutes(15 * order - 30)
                record.paid_at = after_game if order % 2 else game.start_at + minutes(120)
                record.food_amount = party * 21_000 - order * 1_000
            state.reservations.append(record)

        for order, party in enumerate(assignments):
            created_at = game.start_at + minutes(60 + 10 * order)
            record = Assignment(
                id=f"seed-a-{shop.id}-{order}",
                code=new_code(ASSIGNMENT_CODE, used, rng),
                shop_id=shop.id,
                party_size=abs(party),
                created_at=created_at,
                hold_until=hold_until(game),
            )
            if party > 0:
                record.seated_at = created_at + minutes(15)
                record.paid_at = after_game
                record.food_amount = party * 19_000
            state.assignments.append(record)

    return state
