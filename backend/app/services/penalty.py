"""노쇼 벌칙: 예약의 노쇼와 바로 앉을 자리 배정의 풀림을 함께 세어 경고하고 정지한다.

수는 따로 저장하지 않고 볼 때마다 `visit.now`로 센다. 앞 장면으로 돌아가면 그때의 수로 보인다.
정지가 끝난 뒤 0부터 다시 세는 규칙은 시연의 시계가 8일을 넘지 않아 만들지 않았다.
"""

from dataclasses import dataclass
from datetime import datetime

from app import rules
from app.refusal import Refusal
from app.services.records import (
    AssignmentStatus,
    ReservationStatus,
    assignment_status,
    reservation_status,
)
from app.visitor import Visit


@dataclass
class Penalty:
    no_show_count: int
    is_warned: bool
    suspended_until: datetime | None


def no_show_times(visit: Visit) -> list[datetime]:
    """이 기기의 노쇼가 생긴 시각. 이른 것이 앞에 온다. 팬이 취소한 예약은 없다."""
    now, game = visit.now, visit.game
    times = []
    for item in visit.state.reservations:
        if item.device_id != visit.device_id:
            continue
        if reservation_status(item, game, now) == ReservationStatus.NO_SHOW:
            times.append(
                item.no_show_at if item.no_show_at and item.no_show_at <= now else game.end_at
            )
    for item in visit.state.assignments:
        if item.device_id != visit.device_id:
            continue
        if assignment_status(item, now) == AssignmentStatus.RELEASED:
            times.append(
                item.no_show_at if item.no_show_at and item.no_show_at <= now else item.hold_until
            )
    return sorted(times)


def penalty_of(visit: Visit) -> Penalty:
    times = no_show_times(visit)
    until = None
    if len(times) >= rules.SUSPENSION_COUNT:
        until = times[rules.SUSPENSION_COUNT - 1] + rules.SUSPENSION_PERIOD
    return Penalty(
        no_show_count=len(times),
        is_warned=len(times) >= rules.WARNING_COUNT,
        suspended_until=until if until and visit.now < until else None,
    )


def check_not_suspended(visit: Visit) -> None:
    until = penalty_of(visit).suspended_until
    if until is not None:
        # 풀리는 날은 서울 시각으로 말한다(경기의 시각이 서울 시각이다).
        day = until.astimezone(visit.game.start_at.tzinfo)
        raise Refusal(f"{day.month}월 {day.day}일까지 자리를 잡을 수 없습니다.", 403)
