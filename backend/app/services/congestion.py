"""경기 날의 혼잡. 시연 자료에서 읽는다."""

from app.visitor import Visit

# 혼잡을 보이는 순서
PLACES = ("잠실새내역", "잠실종합운동장")


def game_day_congestion(visit: Visit) -> list[tuple[str, str]]:
    """경기 날에 지금까지 나온 장소별 마지막 단계. 나온 값이 없는 장소는 뺀다."""
    if visit.now.date() != visit.game.start_at.date():
        return []
    levels = ((place, visit.data.congestion_level(place, visit.now)) for place in PLACES)
    return [(place, level) for place, level in levels if level is not None]
