# 골목 외야석

대체구장이 매진된 밤, 표를 못 구한 야구팬을 잠실새내 골목 가게의 외야석에 앉히는 서비스.

2026 서울 야간경제 활성화 해커톤 본선 프로젝트 · 팀 서울야호

지금은 **기초 틀**이다. AI가 만든 예보 파일을 서버가 읽고 화면이 보이는 데까지 한 줄로 이어져 있다. 예약, 배정, 리포트, 메일은 아직 없다.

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

**Mac, Linux** 또는 터미널에서 직접 켤 때:

```sh
npm run setup    # 처음 한 번, 그리고 패키지가 바뀌었을 때
npm start        # http://localhost:8000
```

개발 모드는 터미널 둘에서 `npm run dev:backend`와 `npm run dev:frontend`를 하나씩 켠다.

### 3. 끄기

실행은 터미널에서 `Ctrl+C`, 개발 모드는 열린 창 두 개를 닫는다.

### 폴더가 나뉘어 있는데 어떻게 함께 켜지나

`npm start`는 `frontend/`를 `frontend/dist/`로 빌드한 다음 Python 서버를 켠다. 서버는 켜질 때 그 폴더를 읽어 화면(`/`)과 데이터(`/api`)를 같은 주소에서 내보낸다. 파일을 옮길 필요가 없고 배포도 이 방식이다. 개발 모드에서만 화면 서버가 따로 뜨고, `/api` 요청을 8000번으로 넘긴다.

### 안 켜질 때

| 증상 | 할 일 |
| --- | --- |
| 8000번 포트를 이미 쓰고 있다 | 전에 켜 둔 서버 창을 닫는다 |
| 화면이 옛날 그대로다 | 서버를 끄고 다시 켠다. `npm start`가 화면을 새로 빌드한다 |
| `git pull` 뒤에 오류가 난다 | `npm run setup`을 다시 한다. `run.bat`은 켤 때마다 알아서 한다 |
| `npm` 또는 `uv`를 찾을 수 없다 | 설치한 뒤 터미널을 새로 연다 |

## 구조

```
ai/        경기별 넘침 예보를 미리 계산한다. 서버에서 돌지 않는다
  │
  ▼  data/games.json   (AI가 쓰고 서버가 읽는다. 저장소에 올린다)
backend/   시연 시계, 판정, 기록. 배포에서는 화면까지 함께 내보낸다
  │
  ▼  /api              (형식은 서버를 띄우고 /api/docs에서 본다)
frontend/  팬, 사장님, 서울시 화면. 웹 하나에서 역할을 고른다
```

| 폴더 | 스택 | 먼저 볼 파일 |
| --- | --- | --- |
| `frontend/` | React, TypeScript, Vite, Tailwind, React Router, TanStack Query | `src/router.tsx`, `src/api/` |
| `backend/` | Python, FastAPI, SQLModel, SQLite | `app/main.py`, `app/rules.py`, `app/api/` |
| `ai/` | Python, pandas, scikit-learn | `src/golmok_ai/forecast.py`, `src/golmok_ai/build.py` |

- 무엇을 만드는지: [docs/](docs/README.md)에 기획서, PRD, 기능명세서가 있다.
- 어떻게 일하는지: [AGENTS.md](AGENTS.md)에 있다. 할 일, 요청, 결정은 모두 GitHub 이슈로 다룬다. [GitHub CLI](https://cli.github.com)를 설치해 두면 터미널에서 쓸 수 있다.
- `data/games.json`이 무엇인지: [data/README.md](data/README.md)에 있다.

## 확인하고 테스트하기

### 틀이 이어졌는지 보는 법

1. 첫 화면에서 **사장님**을 고르면 앞으로 2주의 경기가 보인다. 재생 경기에는 초록 테두리가 있다.
2. 위쪽 띠에서 **전날**, **8회**를 누르면 시계와 경기 목록이 함께 바뀐다.
3. 시크릿 창으로 열면 시계가 따로 움직인다. 방문자마다 시연이 따로다.
4. `/check`에서 데이터베이스 연결, 자료가 샘플인지 실제인지, QR 표시와 읽기를 본다. 카메라는 `localhost`나 HTTPS 주소에서만 켜진다.

## 그 밖의 명령

| 명령 | 하는 일 |
| --- | --- |
| `npm test` | 세 파트의 테스트와 화면 린트 |
| `npm run forecast` | 샘플 자료로 `data/games.json`을 다시 만든다. 만든 뒤 서버를 다시 띄운다 |
| `uv run --directory ai golmok-ai --input data/games.csv` | 실제 자료로 만든다. 열은 [ai/data/README.md](ai/data/README.md)에 있다 |
| `uv run --directory backend ruff check` | 파이썬 린트. `ai`도 같다 |

서버의 환경 변수는 기본값으로 동작한다. 바꿀 것이 생기면 `backend/.env.example`을 `backend/.env`로 복사해 고친다.

## 임시로 넣은 것

틀을 돌려 보려고 넣었다. 하나씩 `결정` 이슈나 `작업` 이슈로 올려 바꾼다.

| 무엇 | 지금 | 있는 곳 |
| --- | --- | --- |
| 경기 자료 | 만들어 낸 샘플. 팀 이름도 `홈A`, `원정1` 같은 자리표시다 | `ai/src/golmok_ai/sample.py` |
| 재생 경기 | 조건에 맞는 첫 금요일 경기 | `ai/src/golmok_ai/build.py` |
| 전날 예보 | 일주일 전과 같은 방법에 하루 전까지의 기록을 쓴다 | `ai/src/golmok_ai/forecast.py` |
| 경기 id | 날짜. 하루에 두 경기가 있으면 쓸 수 없다 | `ai/src/golmok_ai/build.py` |
| 예보 문장 | 없음. 화면은 숫자만 보인다 | `ai/src/golmok_ai/build.py` |
| 전날 예보, 8회, 다음 날 리포트의 시각 | 임시값 셋 | `backend/app/rules.py` |
| 권장 좌석 수의 끝수 | 버린다 | `backend/app/services/forecast.py` |
| 방문자 구분 | 브라우저를 닫으면 사라지는 쿠키 | `backend/app/api/deps.py` |
| 점검 화면 `/check` | 제출하기 전에 지운다 | `frontend/src/pages/CheckPage.tsx` |
