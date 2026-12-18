# AI가 서버에 넘기는 파일

`games.json`은 2026 시즌 잠실 경기와 **넘침 예보**의 목록이다. `ai/`가 계산해서 쓰고 `backend/`가 켜질 때 읽는다. 손으로 고치지 않고 `npm run forecast`로 다시 만든다.

**지금 들어 있는 값은 모두 샘플이다.** 실제 KBO 기록이 아니고, 파일 맨 위의 `source`가 `sample`이다. 실제 자료로 만들면 `real`이 된다.

| 항목 | 뜻 |
| --- | --- |
| `source` | `sample`이면 샘플, `real`이면 실제 자료 |
| `replay_game_id` | 시연에서 재생하는 경기의 `id` |
| `games[].start_at`, `end_at`, `home`, `away` | 시작과 종료 시각, 홈팀, 원정팀 |
| `games[].week_before` | 일주일 전 예보 |
| `games[].day_before` | 전날 예보 |
| 예보의 `attendance`, `is_overflow`, `overflow` | 예상 관중, 넘치는지, 넘치는 인원(1만 8천 석을 뺀 수) |
| 예보의 `sentence` | 사장님에게 보일 예보 문장. 아직 없어 `null`이다 |
