"""실제 자료가 오기 전까지 쓰는 샘플 경기 기록.

관중 수는 만들어 낸 값이고 팀 이름도 자리표시다. 실제 자료를 넣으면 쓰지 않는다.
"""

import random
from datetime import date, timedelta

import pandas as pd

HOME_TEAMS = ["홈A", "홈B"]
AWAY_TEAMS = ["원정1", "원정2", "원정3", "원정4"]

# 요일(월=0)마다 다른 관중 수준. 모델이 배울 차이를 만들려는 값이다.
BASE_ATTENDANCE = {1: 15_000, 2: 15_500, 3: 16_000, 4: 20_500, 5: 23_000, 6: 20_000}
START_TIME = {5: "17:00", 6: "14:00"}


def make_sample_games(seasons: tuple[int, ...] = (2025, 2026), seed: int = 7) -> pd.DataFrame:
    rng = random.Random(seed)
    rows = []
    for season in seasons:
        day = date(season, 4, 1)
        while day < date(season, 10, 1):
            # 월요일은 쉬고, 한 주 걸러 한 주씩 잠실에서 경기가 있다고 본다.
            if day.weekday() != 0 and day.isocalendar().week % 2 == 0:
                start = START_TIME.get(day.weekday(), "18:30")
                end_hour = int(start[:2]) + 3
                rows.append(
                    {
                        "date": day.isoformat(),
                        "start_time": start,
                        "end_time": f"{end_hour:02d}:{start[3:]}",
                        "home": HOME_TEAMS[day.isocalendar().week // 2 % 2],
                        "away": rng.choice(AWAY_TEAMS),
                        "attendance": BASE_ATTENDANCE[day.weekday()] + rng.randint(-2_000, 2_000),
                    }
                )
            day += timedelta(days=1)
    return pd.DataFrame(rows)
