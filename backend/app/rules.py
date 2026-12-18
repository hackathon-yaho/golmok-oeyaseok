"""서비스의 설정값. 금액, 시간, 비율, 개수는 여기에서만 정한다.

값을 바꾸려면 `결정` 이슈에서 팀이 정한 뒤 이 파일을 고친다.
기능을 만들면서 필요한 값을 이 파일에 더한다.
"""

from datetime import time, timedelta

# 넘침 예보
SEATED_SHARE_PERCENT = 5  # 넘치는 인원 가운데 골목 외야석에 앉는 몫. 팀의 가정이다.
TARGET_OCCUPANCY_PERCENT = 60  # 목표 착석률. 팀의 가정이다.
WEEK_BEFORE = timedelta(days=7)
DAY_BEFORE = timedelta(days=1)
GAME_LIST_RANGE = timedelta(weeks=2)

# 외야석
OUTFIELD_OPENS_FROM = time(17)  # 시연할 재생 경기는 이 시각부터 시작하는 경기여야 한다
ENTRY_OPENS_BEFORE = timedelta(minutes=30)
# 예약한 때부터 입장해야 하는 때까지. 경기장에서 골목까지 걸어서 약 15분이다
ENTRY_GRACE = timedelta(minutes=30)
SEAT_SIZES = (2, 4, 6)
PARTY_SIZE_MIN = 2
PARTY_SIZE_MAX = 6
FOOD_AMOUNT_MAX = 10_000_000  # 한 손님의 음식값. 자릿수를 잘못 넣은 것을 막는다

# 노쇼 벌칙
WARNING_COUNT = 1
SUSPENSION_COUNT = 2
SUSPENSION_PERIOD = timedelta(days=30)

# 서울시 실시간 도시데이터에서 받는 혼잡. 지난 값을 보여 주는 한도는 진짜 시계로 잰다.
LIVE_EVERY = timedelta(minutes=5)
LIVE_STALE_AFTER = timedelta(minutes=30)
LIVE_TIMEOUT = timedelta(seconds=5)

# 시연
# 경기 진행 중 장면의 시각. 끝나는 때는 미리 알 수 없어 시작에서 잰다.
IN_GAME_AFTER = timedelta(hours=2)
REPORT_HOUR = 9  # 다음 날 리포트가 나온 것으로 보는 시각
DEMO_KEPT = timedelta(hours=24)  # 마지막으로 온 뒤 시연의 기록을 두는 기간
DEVICE_KEPT = timedelta(days=365)

# 시연 가게. 좌석은 목록의 순서대로 돌려 쓴다(2인석, 4인석, 6인석의 수).
SHOP_COUNT = 20
SHOP_SEATS = [(2, 3, 1), (4, 4, 0), (3, 4, 1), (4, 4, 2), (2, 3, 2)]
EMPTY_SHOP_COUNT = 4  # 사장님으로 처음부터 해 볼 수 있게 기록을 넣지 않는 앞쪽 가게의 수

# 경기 중계
CHAT_TEXT_MAX = 100  # 채팅 글 길이
CHAT_MESSAGES_MAX = 200  # 한 시연이 두는 글. 넘으면 오래된 것부터 지운다
INNING_MAX = 12  # 연장을 넣은 가장 큰 회

# 커뮤니티
POST_TITLE_MAX = 60
POST_BODY_MAX = 1000
COMMENT_TEXT_MAX = 300
POSTS_MAX = 50  # 한 시연이 두는 글과 댓글. 넘으면 오래된 것부터 지운다
COMMENTS_MAX = 200

# 메일
MAILS_PER_DEMO = 10  # 한 시연이 받을 수 있는 메일. 초기화해도 이어 센다
MAILS_PER_DAY = 300  # 서버 전체가 하루(서울 날짜)에 보낼 수 있는 메일
MAIL_WAIT = timedelta(seconds=10)  # 바깥에 한 번 요청하고 기다리는 시간
