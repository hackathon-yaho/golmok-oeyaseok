# 골목 외야석

대체구장이 매진된 밤, 표를 못 구한 야구팬을 잠실새내 골목 가게의 외야석에 앉히는 서비스.

2026 서울 야간경제 활성화 해커톤 본선 프로젝트 · 팀 서울야호

시연 주소: https://golmok.akotis.kr

화면은 모두 있고, 서버에는 시연 시계, 예보, 가게 목록, 자리 내놓기, 예약, 오늘 손님, 혼잡, 경기별 리포트, 경기 중계와 채팅, 게시글, 달별 골목 흐름, 예보와 리포트 메일까지 있다. **화면이 이 서버를 쓴다**(`frontend/src/api/ready.ts`). 커뮤니티의 오픈톡 방 목록과 응원만 서버에 없어 화면의 임시 자료로 움직인다. 메일과 실시간 혼잡은 `backend/.env`에 값을 넣어야 움직인다(`backend/.env.example`). 비어 있으면 그 기능만 쉰다.

## 켜는 법

### 1. 준비 (처음 한 번)

- [Node.js](https://nodejs.org) 22 이상
- [uv](https://docs.astral.sh/uv/getting-started/installation/). Python은 uv가 맞는 버전을 준비한다

```sh
git clone https://github.com/hackathon-yaho/golmok-oeyaseok.git
cd golmok-oeyaseok
```

### 2. 켜기

**Windows**: `run.bat`을 더블클릭하고 번호를 고른다. 패키지 설치, 빌드, 실행을 하고 브라우저까지 연다.

| 번호 | 언제 | 주소 |
| --- | --- | --- |
| 1. 실행 | 결과를 볼 때 | http://localhost:8000 |
| 2. 개발 모드 | 코드를 고칠 때. 저장하면 바로 바뀐다 | http://localhost:5173 |
| 3. 화면 데모 | 서버 없이 임시 자료로 흐름을 볼 때 | http://localhost:5174/demo |

**Mac, Linux** 또는 터미널에서 직접 켤 때:

```sh
npm run setup    # 처음 한 번, 그리고 패키지가 바뀌었을 때
npm start        # http://localhost:8000
```

개발 모드는 터미널 둘에서 `npm run dev:backend`를 먼저 켜고, 서버가 뜨면 `npm run dev:frontend`를 켠다.

### 3. 끄기

실행은 터미널에서 `Ctrl+C`, 개발 모드는 열린 창 두 개를 닫는다.

### 네이버 지도 키

예약 탭의 지도와 가게 앞 거리뷰에 쓴다. 키가 없거나 맞지 않으면 그 칸만 사라지고 가게 목록으로 고른다. 가게 사진과 리뷰를 주는 공개 API는 없어, 네이버 지도의 그 가게로 가는 링크를 둔다.

1. `frontend/.env`에 `NAVER_MAP_CLIENT_ID=발급받은 Client ID` 한 줄을 넣는다(`VITE_NAVER_MAP_KEY_ID`도 된다). Secret은 쓰지 않는다. 화면을 빌드하는 곳(배포 서버)에도 같은 이름의 환경 변수나 `frontend/.env`가 있어야 한다. **키는 빌드할 때 화면에 박히므로, 넣은 다음 `npm --prefix frontend run build`를 다시 해야 나온다.** 키 없이 빌드하면 빌드 기록에 `[지도]`로 시작하는 경고가 나온다.
2. 네이버 클라우드 플랫폼의 Maps Application에 화면을 여는 주소를 포트까지 등록한다. 등록하지 않은 주소에서는 지도가 나오지 않는다. 2026-12-18에 `http://localhost:5173`과 `http://localhost:8000`은 되고 화면 데모의 `http://localhost:5174`는 되지 않았다. 2026-12-19에 `https://golmok.akotis.kr`은 되고 `https://golmok-oeyaseok.onrender.com`은 되지 않았다. 경로(`/fan`)는 등록하지 않아도 된다.

### 안 켜질 때

| 증상 | 할 일 |
| --- | --- |
| 8000번 포트를 이미 쓰고 있다 | 전에 켜 둔 서버 창을 닫는다 |
| 화면이 옛날 그대로다 | 서버를 끄고 다시 켠다. `npm start`가 화면을 새로 빌드한다 |
| `git pull` 뒤에 오류가 난다 | `npm run setup`을 다시 한다. `run.bat`은 켤 때마다 알아서 한다 |
| 개발 모드에서 `ECONNREFUSED 127.0.0.1:8000`이 뜬다 | 백엔드가 아직 안 켜졌다. 백엔드 창을 확인하고, 켜졌으면 화면을 새로고침한다 |
| `npm` 또는 `uv`를 찾을 수 없다 | 설치한 뒤 터미널을 새로 연다 |

## 구조

```
ai/        경기별 넘침 예보를 미리 계산한다. 서버에서 돌지 않는다
  │
  ▼  data/*.json       (AI가 쓰고 서버가 읽는다. 저장소에 올린다)
backend/   시연 시계, 판정, 기록. 배포에서는 화면까지 함께 내보낸다
  │
  ▼  /api              (형식은 서버를 띄우고 /api/docs에서 본다)
frontend/  팬, 사장님, 서울시 화면. 웹 하나에서 역할을 고른다
```

| 폴더 | 스택 | 먼저 볼 파일 |
| --- | --- | --- |
| `frontend/` | React, TypeScript, Vite, Tailwind, React Router, TanStack Query | `src/router.tsx`, `src/api/`, `src/index.css`(색과 글꼴) |
| `backend/` | Python, FastAPI, SQLModel, SQLite | `app/main.py`, `app/rules.py`, `app/api/` |
| `ai/` | Python, pandas, scikit-learn, pyproj | `src/golmok_ai/forecast.py`, `src/golmok_ai/build.py`, `input/`(경기 기록과 인허가 정보) |

- 화면의 배치: 첫 화면과 팬 화면은 폰 화면이고 PC에서는 가운데에 폰 모양으로 놓는다(`AppFrame.tsx`). 아래 메뉴는 홈, 예약, 커뮤니티 셋이고 커뮤니티에는 게시글, 오픈톡, 응원이 있다. 사장님(`/owner`)과 서울시(`/city`)는 화면을 가득 쓰는 관리 화면이고 왼쪽에 메뉴가 있다(`ConsoleFrame.tsx`). 팬 화면의 오른쪽 위에서는 앞으로의 경기를 고르고, 시연 시계는 그 창 아래에 있다. 예약 탭에 처음 들어가거나 경기를 바꾸면 인원과 응원팀을 먼저 묻는다(`PlanDialog.tsx`, `lib/selected.ts`). 사장님과 서울시 화면은 오른쪽 위 단추가 시연 시계다. 로그인을 건너뛰고 사장님 계정 하나로 들어간다. 방금 예약한 가게(없으면 자리를 내놓은 첫 가게)가 열리고, 메뉴 위의 상호를 누르면 다른 가게로 바뀐다.
- 화면의 모양: 무채색에 잔디색 하나를 더했고 글꼴은 Pretendard 하나다(`src/index.css`). 단추와 목록 같은 부품은 `src/components/ui.tsx`와 `src/lib/button.ts`에 있다. 관리 화면의 그래프는 라이브러리 없이 `src/components/Charts.tsx`에 있다. 강조는 잔디색 하나로 하고 견주는 쪽은 회색이다.
- 무엇을 만드는지: [docs/](docs/README.md)에 기획서, PRD, 기능명세서가 있다.
- 어떻게 일하는지: [AGENTS.md](AGENTS.md)에 있다. 할 일, 요청, 결정은 모두 GitHub 이슈로 다룬다. [GitHub CLI](https://cli.github.com)를 설치해 두면 터미널에서 쓸 수 있다.
- `data/`의 파일이 무엇인지: [data/README.md](data/README.md)에 있다.

## 데이터 출처

| 데이터 | 출처 | 쓰는 곳 | 자료 기간, 수집일 |
| --- | --- | --- | --- |
| 서울시 실시간 도시데이터 OA-21285 | 서울 열린데이터광장 | 서버가 5분마다 불러 잠실새내역과 잠실종합운동장의 지금 혼잡을 보인다(`backend/app/services/live_congestion.py`) | 실시간 |
| 서울 생활인구(250m) OA-22784 | 서울 열린데이터광장 | 경기 날마다의 혼잡 단계와 달별 골목 흐름(`ai/src/golmok_ai/population.py`). 가공한 결과만 `data/`에 둔다. 원본은 다시 배포할 수 없어 저장소에 올리지 않는다 | 2026년 잠실 경기 날 144일의 10~23시, 2026년 4~9월 저녁 7~10시 |
| 서울시 상권분석서비스(영역-상권) OA-15560 | 서울 열린데이터광장 | 골목 구역. 상권 '잠실새내역(신천)'의 격자에서 경기장 격자를 뺐다 | |
| 서울시 일반음식점 인허가 정보 OA-16094 | 서울 열린데이터광장 | 시연 가게 20곳의 상호, 업종, 좌표(`ai/input/`) | 2026-12-17 수집 |
| KBO 일자별 관중 현황, 경기 일정 | KBO 기록실(koreabaseball.com) | 2024~2026 정규시즌 잠실 432경기로 넘침을 예보한다(`ai/input/`). 상용화할 때는 데이터 제휴로 바꾼다 | 관중 2026-12-02·03, 일정 2026-12-03 수집 |
| 경기 기록 | TheSportsDB | 재생 경기의 이닝별 점수(`data/innings.json`) | |
| 네이버 지도 API | 네이버 클라우드 플랫폼 | 가게 고르기 지도와 가게 앞 거리뷰(`frontend/src/lib/naver.ts`). 방문자의 브라우저가 부른다. 키가 있어야 나온다 | |
| 구단 로고 | KBO 리그 각 구단. 로고의 권리는 구단에 있다 | 대진, 응원팀(`frontend/public/logo/`) | |

실제 자료가 아닌 것도 있다. 예약, 손님, 결제 기록과 가게의 좌석 수, 커뮤니티의 글과 대화, 응원 수는 시연을 위해 지어낸 것이다. 야구장과 야구공 그림은 그림을 만드는 AI로 그렸다.

## 확인하고 테스트하기

### 틀이 이어졌는지 보는 법

1. 첫 화면에서 **자리 고르기**를 누르고 인원과 응원팀을 정하면 그 팀의 가게가 지도와 목록으로 보인다.
2. 첫 화면 오른쪽 위의 날짜를 누르고 **시간 옮기기**에서 **전날**, **경기 진행 중**을 누르면 시계와 첫 화면의 경기가 함께 바뀐다.
3. 시크릿 창으로 열면 시계가 따로 움직인다. 방문자마다 시연이 따로다.
4. `/api/health`에서 데이터베이스 연결과 자료가 실제인지(`data_source`가 `real`)를 본다.
5. 예약하면 나오는 티켓의 QR을 사장님 화면의 **QR 입장**에서 읽거나 폰의 기본 카메라로 찍는다. 카메라는 `localhost`나 HTTPS 주소에서만 켜진다. 카메라가 없으면 티켓의 QR을 눌러도 같은 확인 화면(`/qr/…`)이 열린다.

### 서버 없이 흐름을 보는 법

`run.bat`을 열고 **3. 화면 데모**를 고르거나, 터미널에서 켠다. 백엔드는 필요 없다.

```sh
npm --prefix frontend run dev:mock    # http://localhost:5174/demo
```

| 주소 | 무엇을 보나 |
| --- | --- |
| `/demo` | 팬 화면과 사장님 화면을 나란히 놓는다. **재생**을 누르면 자리 내놓기, 티켓 예약, 입장과 결제, 응원과 오픈톡, 리포트를 1분 40초쯤 동안 스스로 눌러 보여 준다. 두 화면을 직접 눌러도 서로 바로 바뀐다 |
| `/` | 서비스 화면 그대로. 모든 화면을 눌러 볼 수 있다 |

브라우저 안의 가짜 서버(`frontend/src/mocks/`)가 대신 답한다. 가게, 팀 대진, 기록은 지어낸 임시 자료다(`samples.ts`). 같은 공유기의 폰에서 보려면 명령 끝에 `-- --host`를 붙이고 터미널에 나온 주소를 연다.

## 그 밖의 명령

| 명령 | 하는 일 |
| --- | --- |
| `npm test` | 세 파트의 테스트와 화면 린트 |
| `npm run forecast` | 실제 KBO 기록과 인허가 정보(`ai/input/`)로 `data/games.json`, `data/shops.json`을 다시 만든다. 만든 뒤 서버를 다시 띄운다 |
| `uv run --directory ai golmok-ai --population <구역 집계>` | `data/congestion.json`, `data/street_flow.json`까지 다시 만든다. 생활인구 구역 집계는 다시 배포할 수 없어 저장소 밖에 있다([ai/data/README.md](ai/data/README.md)) |
| `uv run --directory ai golmok-ai --sample` | 샘플 경기로 `data/games.json`만 만든다 |
| `uv run --directory backend ruff check` | 파이썬 린트. `ai`도 같다 |

서버의 환경 변수는 기본값으로 동작한다. 바꿀 것이 생기면 `backend/.env.example`을 `backend/.env`로 복사해 고친다.

## 배포

제출하는 시연 주소는 https://golmok.akotis.kr 이다(결정 2026-12-19). Ubuntu 서버의 nginx 뒤에서 돈다. 다시 배포할 때마다 본다.

- 최신 `main`을 받은 다음 화면을 새로 빌드하고 서버를 다시 켠다. `frontend/.env`의 지도 키는 빌드하기 전에 있어야 한다
- `backend/.env`에 `COOKIE_SECURE=true`와 `SEOUL_API_KEY`를 넣는다. 나머지는 아래 환경 변수 표와 같다
- nginx는 `http`로 온 요청을 `https`로 넘기고, gzip으로 줄여 보낸다

Render의 무료 웹 서비스 하나로도 화면과 서버를 함께 내보낼 수 있다(https://golmok-oeyaseok.onrender.com). 이 주소는 네이버 클라우드에 등록해야 지도가 나온다.

| 항목 | 값 |
| --- | --- |
| Branch | `main` |
| Language, Region, Plan | Python 3, Singapore, Free |
| Root Directory | 비운다 |
| Build Command | `npm --prefix frontend ci && npm --prefix frontend run build && pip install uv && uv export --directory backend --frozen --no-dev -o requirements.txt && pip install -r backend/requirements.txt` |
| Start Command | `cd backend && fastapi run --port $PORT` |
| Health Check Path | `/api/health` |
| Auto-Deploy | Off |

| 환경 변수 | 값 |
| --- | --- |
| `PYTHON_VERSION` | `3.13.18`처럼 세 자리까지. 비우면 다른 버전이 깔린다 |
| `COOKIE_SECURE` | `true` |
| `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, `MAIL_FROM` | 메일. 비어 있으면 메일만 쉰다 |
| `SEOUL_API_KEY` | 실시간 혼잡(서울 열린데이터). 배포본에는 꼭 넣는다. 비어 있으면 그 칸만 빈다 |
| `NAVER_MAP_CLIENT_ID` | 지도. 화면을 빌드할 때 쓴다. 네이버 클라우드에 배포 주소도 등록한다 |

무료 서비스에는 지워지지 않는 디스크가 없다. **배포하거나 서버가 다시 시작하면 시연 기록이 모두 지워지고**, 방문자는 오류 없이 일주일 전 장면의 새 시연으로 돌아간다. 15분 동안 아무도 오지 않으면 잠들므로 바깥에서 `/api/health`를 주기적으로 부른다.

## 임시로 넣은 것

틀을 돌려 보려고 넣었다. 하나씩 `결정` 이슈나 `작업` 이슈로 올려 바꾼다.

| 무엇 | 지금 | 있는 곳 |
| --- | --- | --- |
| 경기 id | 날짜. 하루에 두 경기가 있으면 쓸 수 없다. 2026년 잠실에는 그런 날이 없다 | `ai/src/golmok_ai/build.py` |
| 경기 종료 시각 | KBO 자료에 없어 시작 시각 + 2026년 평균 경기시간(연장 포함 3시간 9분)으로 채운다(U-08) | `ai/src/golmok_ai/build.py` |
| 예보 문장 | 코드가 만든 틀 문장. 언어 모델로 다듬지 않았다(U-05) | `ai/src/golmok_ai/sentences.py` |
| 오픈톡 방 목록과 응원 | 서버에 아직 없다. 다른 구장의 경기와 대화, 접속 중인 사람, 다른 사람의 응원 수는 지어낸 것이다. 내 응원은 그 탭에만 남는다. 재생 경기의 이닝별 점수와 채팅은 서버의 것이다. 서버에 `/api/talks`나 `/api/cheers`가 생기면 그것을 쓴다 | `frontend/src/mocks/community.ts`, `community-samples.ts` |
| 입장 확인의 때와 열린 경기 | 화면은 예약하자마자 QR로 입장을 확인하고 일주일 안의 경기를 모두 여는 것으로 맞춰 두었다. 서버는 아직 경기 30분 전부터만 확인하고 재생 경기만 연다(#22). 서버가 바뀌면 화면은 고치지 않아도 된다 | `frontend/src/lib/selected.ts`, `backend/app/services/guests.py` |
| 가짜 서버와 데모 화면 | 화면 확인용. 서버에 연결되지 않거나, 시연을 열지 못하거나, API가 모자라면 배포본에서도 이것으로 움직인다. 규칙과 금액을 흉내 내고 좌석 수와 기록은 지어냈다. 서버에 API가 모두 생기면 지운다 | `frontend/src/mocks/`, `frontend/src/main.tsx` |
| 구단 이름 | 경기 자료가 샘플이라 `홈A`, `원정1`을 구단 이름으로 바꿔 보인다. 실제 자료가 오면 저절로 쉰다 | `frontend/src/lib/teams.ts` |
| 팀 로고 | 공개된 구단 로고 그림을 팀 이름으로 잇는다. 모르는 이름이면 첫 글자를 보인다. 팀별 색은 쓰지 않는다 | `frontend/src/lib/teams.ts`, `frontend/public/logo/` |
| 야구장 그림 | 그림을 만드는 AI로 그린 야구장과 야구공이다. 실제 구장이 아니다. 첫 화면 위쪽은 폰에서 야구장, PC에서는 배경과 겹치지 않게 야구공이다 | `frontend/public/bg-stadium.webp`, `hero-stadium.webp`, `hero-ball.webp` |
