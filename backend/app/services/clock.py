"""시연 시계. 모든 판정은 이 시각을 '지금'으로 쓴다. 서버의 시각을 쓰지 않는다."""

from datetime import datetime, timedelta

from app import rules
from app.handoff import Game
from app.models import Scene


def scene_time(scene: Scene, replay_game: Game) -> datetime:
    start = replay_game.start_at
    match scene:
        case Scene.WEEK_BEFORE:
            return start - rules.WEEK_BEFORE
        case Scene.DAY_BEFORE:
            return start - rules.DAY_BEFORE
        case Scene.ENTRY:
            return start - rules.ENTRY_OPENS_BEFORE
        case Scene.EIGHTH_INNING:
            return start + rules.EIGHTH_INNING_AFTER
        case Scene.NEXT_DAY:
            next_day = start + timedelta(days=1)
            return next_day.replace(hour=rules.REPORT_HOUR, minute=0, second=0)
