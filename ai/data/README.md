# AI 파트의 원본 자료

이 폴더에 넣은 자료는 저장소에 올라가지 않는다(`.gitignore`). 생활인구와 체류인구의 원본은 다시 배포할 수 없으므로, 강제로 올리지 않는다. 저장소에 올리는 입력은 [../input/](../input/README.md)에 있다.

`golmok-ai --population`이 받는 생활인구 구역 집계(JSON)는 서울 생활인구(250m) 원본에서 구역별·시간별로 합한 파일이다. 하루 단위 값이 들어 있어 이 폴더나 저장소 밖에 둔다. 형식은 `ai/src/golmok_ai/population.py` 맨 위에 있다.

`golmok-ai --input`으로 다른 경기 기록 CSV를 줄 수 있다. 열은 [../input/README.md](../input/README.md)의 `jamsil_games.csv`와 같다. 2026 시즌을 예보하려면 2025년이나 그 앞 시즌의 경기도 함께 들어 있어야 한다.
