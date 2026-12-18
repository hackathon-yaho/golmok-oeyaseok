"""경기 중계: 이닝별 점수와 채팅."""

import json
import shutil
from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace

import pytest
from helpers import OTHER_GAME, REPLAY, TEST_DATA_DIR, device_in, move, offer, refused, reserve

from app import rules
from app.handoff import load_handoff

NOT_OPEN = "지금은 글을 보낼 수 없습니다."


def innings(client, game=REPLAY):
    response = client.get(f"/api/games/{game}/innings")
    assert response.status_code == 200
    return response.json()


def chat(client, game=REPLAY):
    response = client.get(f"/api/games/{game}/chat")
    assert response.status_code == 200
    return response.json()


def say(client, text="안녕하세요", number=1, half="top", game=REPLAY, **extra):
    return client.post(
        f"/api/games/{game}/chat", json={"text": text, "number": number, "half": half, **extra}
    )


def mine(client):
    return [m for m in chat(client)["messages"] if m["is_mine"]]


# ---- 이닝 점수 ----


def test_시작_전에는_이닝이_비어_결과를_먼저_알리지_않는다(client):
    for scene in ("week_before", "day_before", "entry"):
        move(client, scene)
        body = innings(client)
        assert body["game"]["id"] == REPLAY
        assert body["innings"] == []


def test_경기가_시작하면_이닝별_점수를_준다(client):
    move(client, "in_game")
    rows = innings(client)["innings"]
    assert [row["number"] for row in rows] == list(range(1, 10))
    assert (rows[1]["away"], rows[1]["home"]) == (4, 0)
    assert sum(row["away"] for row in rows) == 11
    move(client, "next_day")
    assert len(innings(client)["innings"]) == 9


def test_재생_경기가_아니면_이닝과_채팅이_비고_없는_경기는_404(client):
    move(client, "in_game")
    assert innings(client, OTHER_GAME)["innings"] == []
    assert chat(client, OTHER_GAME) == {"is_open": False, "messages": []}
    refused(say(client, game=OTHER_GAME), 409, NOT_OPEN)
    refused(client.get("/api/games/nope/innings"), 404, "찾을 수 없습니다.")
    refused(client.get("/api/games/nope/chat"), 404, "찾을 수 없습니다.")
    refused(say(client, game="nope"), 404, "찾을 수 없습니다.")


# ---- 열고 닫기 ----


def test_시작_전에는_글도_비고_보낼_수도_없다(client):
    for scene in ("week_before", "entry"):
        move(client, scene)
        assert chat(client) == {"is_open": False, "messages": []}
        refused(say(client), 409, NOT_OPEN)


def test_경기_진행_중에_열리고_다음_날_닫히지만_글은_보인다(client):
    move(client, "in_game")
    assert chat(client)["is_open"] is True
    assert say(client, "응원합니다").status_code == 200
    move(client, "next_day")
    body = chat(client)
    assert body["is_open"] is False
    assert "응원합니다" in [m["text"] for m in body["messages"]]
    refused(say(client), 409, NOT_OPEN)
    move(client, "entry")  # 시작 전으로 돌아가면 다시 가린다
    assert chat(client)["messages"] == []


# ---- 글쓴이 이름 ----


def test_예약하지_않은_기기는_팬이다(client):
    move(client, "in_game")
    assert say(client).json()["name"] == "팬"


def test_예약한_기기는_번호표가_이름이다(client):
    offer(client, 2, 2, 1)
    reserve(client, 3)
    move(client, "in_game")
    sent = say(client).json()
    assert sent["name"] == "1번"
    assert mine(client)[0]["name"] == "1번"


def test_예약을_취소한_기기는_팬이다(client):
    offer(client, 2, 2, 1)
    made = reserve(client, 3).json()
    client.post(f"/api/reservations/{made['id']}/cancel")
    move(client, "in_game")
    assert say(client).json()["name"] == "팬"


def test_예약이_둘이면_나중_번호다(client):
    offer(client, 2, 2, 1)
    first = reserve(client, 3).json()
    move(client, "entry")
    assert (
        client.post(
            "/api/shops/s01/reservations/check-in", json={"code": first["code"]}
        ).status_code
        == 200
    )
    assert reserve(client, 2).json()["number"] == 2
    move(client, "in_game")
    assert say(client).json()["name"] == "2번"


def test_쓸_때의_이름을_저장한다(client):
    offer(client, 2, 2, 1)
    made = reserve(client, 3).json()
    move(client, "in_game")
    say(client, "먼저")
    client.post(f"/api/reservations/{made['id']}/cancel")
    say(client, "나중")
    assert [(m["text"], m["name"]) for m in mine(client)] == [("먼저", "1번"), ("나중", "팬")]


def test_닉네임을_보내도_쓰지_않는다(client):
    move(client, "in_game")
    sent = say(client, nickname="내멋대로", name="해커").json()
    assert sent["name"] == "팬"
    assert "내멋대로" not in json.dumps(chat(client), ensure_ascii=False)


# ---- 보내기 ----


def test_글_하나의_모양(client):
    move(client, "in_game")
    sent = say(client, "  좋아요  ", number=3, half="bottom").json()
    assert set(sent) == {"id", "name", "text", "is_mine", "number", "half"}
    assert (sent["text"], sent["number"], sent["half"], sent["is_mine"]) == (
        "좋아요",
        3,
        "bottom",
        True,
    )


@pytest.mark.parametrize(
    "body",
    [
        pytest.param({"text": "가" * 101, "number": 1, "half": "top"}, id="101자"),
        pytest.param({"text": "   ", "number": 1, "half": "top"}, id="빈칸만"),
        pytest.param({"text": "", "number": 1, "half": "top"}, id="빈 글"),
        pytest.param({"text": "가", "number": 0, "half": "top"}, id="0회"),
        pytest.param({"text": "가", "number": rules.INNING_MAX + 1, "half": "top"}, id="13회"),
        pytest.param({"text": "가", "number": 1, "half": "middle"}, id="모르는 초말"),
        pytest.param({"text": "가", "half": "top"}, id="회가 없음"),
    ],
)
def test_잘못된_글은_422다(client, body):
    move(client, "in_game")
    refused(
        client.post(f"/api/games/{REPLAY}/chat", json=body), 422, "입력한 내용을 확인해 주세요."
    )
    assert mine(client) == []


def test_백자는_되고_앞뒤_빈칸은_글자로_세지_않는다(client):
    move(client, "in_game")
    assert say(client, "가" * 100).status_code == 200
    assert say(client, " " + "가" * 100 + " ").status_code == 200
    assert say(client, "가", number=rules.INNING_MAX).status_code == 200


# ---- 보이는 범위 ----


def test_다른_시연에는_보이지_않는다(client, new_visitor):
    other = new_visitor()
    other.get("/api/demo")
    for visitor in (client, other):
        move(visitor, "in_game")
    say(client, "우리만 봄")
    assert "우리만 봄" not in [m["text"] for m in chat(other)["messages"]]


def test_QR로_이어진_두_기기가_서로의_글을_본다(app, client):
    device = device_in(app, client)
    move(client, "in_game")
    say(client, "첫째 기기", number=1)
    say(device, "둘째 기기", number=1)
    for me, other in ((client, device), (device, client)):
        by_text = {m["text"]: m for m in chat(me)["messages"]}
        assert by_text["첫째 기기"]["is_mine"] is (me is client)
        assert by_text["둘째 기기"]["is_mine"] is (me is device)
        assert by_text["첫째 기기"]["id"] == next(
            m["id"] for m in chat(other)["messages"] if m["text"] == "첫째 기기"
        )


def test_초기화하면_글은_지워지고_반응은_남는다(client):
    move(client, "in_game")
    say(client, "지울 글")
    before = [m for m in chat(client)["messages"] if not m["is_mine"]]
    assert before
    client.post("/api/demo/reset")
    move(client, "in_game")
    messages = chat(client)["messages"]
    assert messages == before
    assert not any(m["is_mine"] for m in messages)


# ---- 순서 ----


def test_회_초말_반응_쓴_차례_순으로_준다(client):
    move(client, "in_game")
    say(client, "나중 회", number=6, half="top")
    say(client, "같은 때 둘째", number=2, half="bottom")
    say(client, "같은 때 첫째", number=2, half="bottom")
    say(client, "초", number=2, half="top")
    texts = [m["text"] for m in chat(client)["messages"]]
    assert texts == [
        "초반에 4점이나",
        "초",
        "아직 모른다",
        "같은 때 둘째",
        "같은 때 첫째",
        "나중 회",
        "한 방에 따라붙었다",
    ]


def test_반응은_내_글이_아니고_id가_겹치지_않고_고정이다(client, new_visitor):
    move(client, "in_game")
    say(client, "하나")
    say(client, "둘")
    messages = chat(client)["messages"]
    assert len({m["id"] for m in messages}) == len(messages)
    reactions = [m for m in messages if not m["is_mine"]]
    assert [m["name"] for m in reactions] == ["팬", "3번", "7번"]
    other = new_visitor()
    other.get("/api/demo")
    move(other, "in_game")
    assert [m["id"] for m in chat(other)["messages"]] == [m["id"] for m in reactions]


# ---- 개수 ----


def test_이백_개를_넘으면_오래된_것부터_지운다(client):
    move(client, "in_game")
    for index in range(rules.CHAT_MESSAGES_MAX + 1):
        assert say(client, f"글 {index}", number=12, half="bottom").status_code == 200
    texts = [m["text"] for m in mine(client)]
    assert len(texts) == rules.CHAT_MESSAGES_MAX
    assert texts[0] == "글 1"
    assert texts[-1] == f"글 {rules.CHAT_MESSAGES_MAX}"
    assert len([m for m in chat(client)["messages"] if not m["is_mine"]]) == 3


def test_동시에_열_개를_보내도_하나도_사라지지_않는다(client):
    move(client, "in_game")
    with ThreadPoolExecutor(10) as pool:
        codes = list(pool.map(lambda i: say(client, f"동시 {i}").status_code, range(10)))
    assert codes == [200] * 10
    assert sorted(m["text"] for m in mine(client)) == sorted(f"동시 {i}" for i in range(10))


# ---- 자료 ----


@pytest.fixture
def data_dir(tmp_path):
    return shutil.copytree(TEST_DATA_DIR, tmp_path / "data")


def edit(data_dir, change):
    path = data_dir / "innings.json"
    value = json.loads(path.read_text(encoding="utf-8"))
    change(value)
    path.write_text(json.dumps(value), encoding="utf-8")


def null_home(data):
    data["innings"][3]["home"] = None


def drop_inning(data):
    del data["innings"][4]


def lose_a_run(data):
    data["innings"][1]["away"] = 3


def wrong_score(data):
    data["score"]["home"] = 7


def late_reaction(data):
    data["reactions"][0]["number"] = 10


def zero_reaction(data):
    data["reactions"][0]["number"] = 0


def last_null_but_sum_off(data):
    data["innings"][-1]["home"] = None


def extra_field(data):
    data["innings"][0]["hits"] = 3


@pytest.mark.parametrize(
    "change",
    [
        pytest.param(null_home, id="마지막이 아닌 회의 null"),
        pytest.param(drop_inning, id="회가 건너뜀"),
        pytest.param(lose_a_run, id="이닝 합이 점수와 다름"),
        pytest.param(wrong_score, id="홈 점수가 다름"),
        pytest.param(late_reaction, id="없는 회의 반응"),
        pytest.param(zero_reaction, id="0회의 반응"),
        pytest.param(last_null_but_sum_off, id="마지막 회말을 비웠는데 합이 다름"),
        pytest.param(extra_field, id="모르는 칸"),
    ],
)
def test_이닝_자료가_틀리면_뜨지_않는다(data_dir, change):
    edit(data_dir, change)
    with pytest.raises(ValueError, match="innings.json"):
        load_handoff(data_dir)


def test_마지막_회말이_null이어도_합이_맞으면_뜬다(data_dir):
    def home_wins_early(data):
        data["innings"][-1]["home"] = None
        data["score"]["home"] = 5

    edit(data_dir, home_wins_early)
    assert load_handoff(data_dir).innings.innings[-1].home is None


def test_자료의_경기가_재생_경기와_다르면_점수와_반응이_비고_오류는_아니다(app, client):
    data = app.state.data
    app.state.data = replace(
        data, innings=data.innings.model_copy(update={"game_id": "2026-07-31"})
    )
    move(client, "in_game")
    assert innings(client)["innings"] == []
    assert chat(client) == {"is_open": True, "messages": []}
    assert say(client, "그래도 쓸 수 있다").status_code == 200
    assert [m["text"] for m in chat(client)["messages"]] == ["그래도 쓸 수 있다"]


def test_사장님이_노쇼로_처리한_기기는_팬이다(client):
    offer(client, 2, 2, 1)
    made = reserve(client, 3).json()
    move(client, "in_game")
    assert say(client).json()["name"] == "1번"  # 누르기 전에는 번호표 그대로다
    no_show = client.post(f"/api/shops/s01/reservations/{made['id']}/no-show")
    assert no_show.status_code == 200
    assert say(client).json()["name"] == "팬"
