"""서비스의 설정값. 금액, 시간, 비율, 개수는 여기에서만 정한다.

값을 바꾸려면 `결정` 이슈에서 팀이 정한 뒤 이 파일을 고친다.
기능을 만들면서 필요한 값을 이 파일에 더한다.
"""

from datetime import timedelta

# 넘침 예보
SEATED_SHARE_PERCENT = 5  # 넘치는 인원 가운데 골목 외야석에 앉는 몫. 팀의 가정이다.
TARGET_OCCUPANCY_PERCENT = 60  # 목표 착석률. 팀의 가정이다.
WEEK_BEFORE = timedelta(days=7)
GAME_LIST_RANGE = timedelta(weeks=2)

# 외야석
ENTRY_OPENS_BEFORE = timedelta(minutes=30)

# 아래는 정해지지 않은 값이다. 틀을 돌려 보려고 임시로 넣었다.
DAY_BEFORE = timedelta(days=1)  # 전날 예보가 나온 것으로 보는 때
EIGHTH_INNING_AFTER = timedelta(hours=2, minutes=20)  # 8회 장면의 시각. 경기 시작부터 잰다
REPORT_HOUR = 9  # 다음 날 리포트가 나온 것으로 보는 시각
