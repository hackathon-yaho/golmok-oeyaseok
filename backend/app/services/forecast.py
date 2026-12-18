"""예보를 보이는 규칙과 권장 좌석 수. 예보 숫자 자체는 AI 파트가 낸 것을 그대로 쓴다."""

from datetime import datetime

from app import rules
from app.handoff import Forecast, Game
from app.services.shops import Shop
from app.visitor import Visit


def released_forecast(game: Game, now: datetime) -> Forecast | None:
    """`now`까지 나온 예보 가운데 가장 나중 것. 아직 없으면 None이다."""
    if now >= game.start_at - rules.DAY_BEFORE:
        return game.day_before
    if now >= game.start_at - rules.WEEK_BEFORE:
        return game.week_before
    return None


def recommended_seats(overflow: int) -> int:
    """골목 전체 권장 좌석 수. 끝수는 버린다."""
    return overflow * rules.SEATED_SHARE_PERCENT // rules.TARGET_OCCUPANCY_PERCENT


def shop_recommended_seats(total: int, shop: Shop, shops: list[Shop]) -> int:
    """골목 전체 권장 좌석 수를 최대 좌석에 비례해 나눈 이 가게의 몫. 끝수는 버린다."""
    return total * shop.max_people // sum(item.max_people for item in shops)


def shop_share(visit: Visit, shop: Shop, game: Game) -> int:
    """`visit.now`까지 나온 예보로 낸 이 가게의 권장 좌석 수. 예보가 없으면 0이다."""
    forecast = released_forecast(game, visit.now)
    total = recommended_seats(forecast.overflow) if forecast else 0
    return shop_recommended_seats(total, shop, visit.shops)


def listed_games(games: list[Game], now: datetime) -> list[Game]:
    """`now`부터 정해 둔 범위 안에 시작하는 경기. 이미 시작한 경기도 그날이 지날 때까지 둔다."""
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    until = now + rules.GAME_LIST_RANGE
    listed = (game for game in games if today <= game.start_at <= until)
    return sorted(listed, key=lambda game: game.start_at)
