# AI 파트의 입력 자료

`npm run forecast`가 읽는다. 다시 배포해도 되는 자료만 여기에 둔다.

## jamsil_games.csv

2024~2026 정규시즌 잠실 경기 432개(시즌마다 144개). 한 줄이 한 경기다. 인코딩은 UTF-8이다.

- 출처: KBO 기록실 일자별 관중 현황(https://www.koreabaseball.com/Record/Crowd/GraphDaily.aspx), KBO 경기 일정(https://www.koreabaseball.com/Schedule/Schedule.aspx)
- 수집일: 관중은 2026-12-02(2025·2026)와 2026-12-03(2024), 일정은 2026-12-03. 상용화할 때는 데이터 제휴로 바꾼다

| 열 | 예 | 뜻 |
| --- | --- | --- |
| `date` | `2026-07-31` | 경기 날짜. 2024·2025년에는 하루에 두 경기인 날이 있다 |
| `start_time` | `18:30` | 시작 시각(서울). 예보할 2026 시즌에만 넣었다 |
| `end_time` | | 종료 시각(서울). KBO 자료에 없어 비워 두고 `build.py`가 채운다 |
| `home`, `away` | `두산`, `LG` | 홈팀, 원정팀 |
| `attendance` | `23220` | 실제 관중 수 |

## jamsil_dong_restaurants.json

송파구 잠실동의 영업 중인 일반음식점 918곳. 시연 가게를 고르는 데 쓴다(`shops.py`).

- 출처: 서울시 일반음식점 인허가 정보 OA-16094(https://data.seoul.go.kr/dataList/OA-16094/S/1/datasetView.do). 이용허락범위 제한 없음
- 수집일: 2026-12-17(데이터 갱신일 2026-12-17)
- 원본의 열 이름 그대로다. 전화번호는 넣지 않았다. `X`, `Y`는 원본 좌표(EPSG:5174)다
