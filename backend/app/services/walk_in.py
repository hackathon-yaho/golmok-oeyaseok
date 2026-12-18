"""바로 앉을 자리: 경기 중에 일행 수를 받아 가게 한 곳을 배정한다. 시연에서는 재생 경기에만 연다."""

import random
import uuid
from datetime import datetime
from enum import StrEnum

from app import rules
from app.handoff import Game
from app.refusal import Refusal
from app.services.guests import change_vacancy
from app.services.penalty import check_not_suspended
from app.services.records import (
    ASSIGNMENT_CODE,
    Assignment,
    AssignmentStatus,
    assignment_status,
    hold_until,
    new_code,
)
from app.services.shops import Shop
from app.visitor import Visit

# 혼잡을 보이는 순서
PLACES = ("잠실새내역", "잠실종합운동장")


class WalkInStatus(StrEnum):
    BEFORE = "before"
    OPEN = "open"
    PAUSED = "paused"
    AFTER = "after"


def walk_in_status(visit: Visit) -> WalkInStatus:
    game, now = visit.game, visit.now
    closing = datetime.combine(game.start_at, rules.CLOSING_TIME, game.start_at.tzinfo)
    if now < game.start_at:
        return WalkInStatus.BEFORE
    if now > game.end_at or now >= closing:
        return WalkInStatus.AFTER
    if visit.data.congestion_level(rules.PAUSE_PLACE, now) == rules.PAUSE_LEVEL:
        return WalkInStatus.PAUSED
    return WalkInStatus.OPEN


def my_assignments(visit: Visit) -> list[Assignment]:
    """이 기기가 받은 배정. 먼저 받은 것이 앞에 오고, 아직 생기지 않은 것은 뺀다."""
    return [
        item
        for item in visit.state.assignments
        if item.device_id == visit.device_id and assignment_status(item, visit.now) is not None
    ]


def pick_shop(visit: Visit, party_size: int) -> Shop | None:
    """일행이 앉을 수 있고 가장 많이 남은 가게. 같으면 목록에서 앞에 있는 가게."""
    fits = [shop for shop in visit.shops if visit.state.vacancy.get(shop.id, 0) >= party_size]
    return max(fits, key=lambda shop: visit.state.vacancy[shop.id], default=None)


def assign(visit: Visit, game: Game, party_size: int) -> Assignment:
    check_not_suspended(visit)
    status = walk_in_status(visit)
    if game.id != visit.game.id or status in (WalkInStatus.BEFORE, WalkInStatus.AFTER):
        raise Refusal("지금은 자리를 받는 시간이 아닙니다.")
    if status == WalkInStatus.PAUSED:
        raise Refusal("역이 붐벼 잠시 자리를 드리지 않습니다.")
    if any(
        assignment_status(item, visit.now) != AssignmentStatus.RELEASED
        for item in my_assignments(visit)
    ):
        raise Refusal("이미 받은 자리가 있습니다.")
    if (shop := pick_shop(visit, party_size)) is None:
        raise Refusal("지금은 빈자리가 있는 가게가 없습니다.")
    record = Assignment(
        id=uuid.uuid4().hex,
        code=new_code(
            ASSIGNMENT_CODE,
            {item.code for item in visit.state.assignments},
            random.SystemRandom(),
        ),
        shop_id=shop.id,
        party_size=party_size,
        device_id=visit.device_id,
        created_at=visit.now,
        hold_until=hold_until(game),
    )
    visit.state.assignments.append(record)
    change_vacancy(visit, shop.id, -party_size)
    return record


def game_day_congestion(visit: Visit) -> list[tuple[str, str]]:
    """경기 날에 지금까지 나온 장소별 마지막 단계. 나온 값이 없는 장소는 뺀다."""
    if visit.now.date() != visit.game.start_at.date():
        return []
    levels = ((place, visit.data.congestion_level(place, visit.now)) for place in PLACES)
    return [(place, level) for place, level in levels if level is not None]
