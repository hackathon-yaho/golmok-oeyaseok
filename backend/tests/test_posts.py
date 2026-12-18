"""커뮤니티: 게시글, 댓글, 좋아요."""

import json
import logging
import shutil
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta

import pytest
from helpers import TEST_DATA_DIR, device_in, move, refused
from sqlmodel import Session

from app import rules
from app.handoff import load_handoff
from app.models import Demo

INVALID = "입력한 내용을 확인해 주세요."
NO_POST = "없는 글입니다."
NO_COMMENT = "없는 댓글입니다."
BEFORE = ["p1", "p2", "p3", "p4", "p5"]
GAME = ["g1", "g2", "g3", "g4"]


def posts(client):
    response = client.get("/api/posts")
    assert response.status_code == 200
    return response.json()


def ids(client):
    return [post["id"] for post in posts(client)]


def write(client, title="제목", body="본문"):
    return client.post("/api/posts", json={"title": title, "body": body})


def comment(client, post_id, body="댓글", parent_id=None):
    return client.post(
        f"/api/posts/{post_id}/comments", json={"body": body, "parent_id": parent_id}
    )


def like(client, post_id, is_liked=True):
    return client.put(f"/api/posts/{post_id}/like", json={"is_liked": is_liked})


def detail(client, post_id):
    response = client.get(f"/api/posts/{post_id}")
    assert response.status_code == 200
    return response.json()


def authors(post):
    return [
        (item["author"], [reply["author"] for reply in item["replies"]])
        for item in post["comments"]
    ]


def stored(app, client):
    with Session(app.state.engine) as session:
        return json.loads(session.get(Demo, client.cookies["golmok_demo"]).state)


# ---- 미리 넣은 글 ----


def test_경기_전에는_before_글이_새_글부터_보인다(client):
    for scene in ("week_before", "day_before", "entry"):
        move(client, scene)
        assert ids(client) == BEFORE


def test_경기가_시작하면_game_글이_보이고_장면을_옮기면_묶음이_바뀐다(client):
    move(client, "in_game")
    assert ids(client) == GAME
    move(client, "next_day")
    assert ids(client) == GAME
    move(client, "entry")
    assert ids(client) == BEFORE


def test_글의_모양과_시각은_시연_시계에서_뺀_것이다(client, scene_times):
    move(client, "day_before")
    first = posts(client)[0]
    assert set(first) == {
        "id",
        "title",
        "body",
        "created_at",
        "like_count",
        "is_liked",
        "comment_count",
    }
    assert datetime.fromisoformat(first["created_at"]) == scene_times["day_before"] - timedelta(
        minutes=6
    )
    assert (first["title"], first["like_count"], first["is_liked"]) == (
        "혼자 가도 괜찮을까요",
        14,
        False,
    )


def test_댓글_수는_답글까지_센다(client):
    summary = {post["id"]: post["comment_count"] for post in posts(client)}
    assert summary["p1"] == 4  # 댓글 둘, 답글 둘
    assert summary["p5"] == 1


def test_글_하나는_댓글_아래에_답글을_준다(client, scene_times):
    post = detail(client, "p1")
    assert post["comment_count"] == 4
    assert [(c["id"], [r["id"] for r in c["replies"]]) for c in post["comments"]] == [
        ("p1-0", ["p1-0-0", "p1-0-1"]),
        ("p1-1", []),
    ]
    reply = post["comments"][0]["replies"][0]
    assert set(reply) == {"id", "author", "body", "created_at"}
    assert datetime.fromisoformat(reply["created_at"]) == scene_times["week_before"] - timedelta(
        minutes=4
    )


def test_다른_때의_글은_없는_글이다(client):
    refused(client.get("/api/posts/g1"), 404, NO_POST)
    refused(client.get("/api/posts/nope"), 404, NO_POST)
    refused(like(client, "g1"), 404, NO_POST)
    refused(comment(client, "g1"), 404, NO_POST)
    move(client, "in_game")
    refused(client.get("/api/posts/p1"), 404, NO_POST)


# ---- 이름 ----


def test_글쓴이는_글쓴이고_나머지는_처음_나온_차례로_익명이다(client):
    assert authors(detail(client, "p1")) == [("익명1", ["글쓴이", "익명1"]), ("익명2", [])]
    # 같은 사람이 글마다 다시 센다
    assert authors(detail(client, "p3")) == [("익명1", []), ("익명2", ["익명3"])]


def test_방문자가_쓴_글은_그_기기가_글쓴이다(app, client):
    device = device_in(app, client)
    post_id = write(client).json()["id"]
    comment(device, post_id, "남의 댓글")
    comment(client, post_id, "내 댓글")
    comment(device, post_id, "남의 둘째")
    post = detail(client, post_id)
    assert [c["author"] for c in post["comments"]] == ["익명1", "글쓴이", "익명1"]
    assert detail(device, post_id) == {**post, "is_liked": False}


def test_미리_넣은_글에서_기기마다_이름이_다르고_같은_기기는_같다(app, client):
    device = device_in(app, client)
    comment(client, "p2", "하나")
    comment(device, "p2", "둘")
    comment(client, "p2", "셋")
    assert [c["author"] for c in detail(client, "p2")["comments"]] == [
        "익명1",
        "익명2",
        "익명3",
        "익명2",
    ]


# ---- 쓰기 ----


def test_쓴_글은_맨_앞에_오고_모양을_준다(client, scene_times):
    move(client, "entry")
    made = write(client, "  새 글  ", "  내용  ")
    assert made.status_code == 200
    body = made.json()
    assert (body["title"], body["body"], body["like_count"], body["is_liked"]) == (
        "새 글",
        "내용",
        0,
        False,
    )
    assert (body["comment_count"], body["comments"]) == (0, [])
    assert datetime.fromisoformat(body["created_at"]) == scene_times["entry"]
    assert ids(client) == [body["id"], *BEFORE]
    assert detail(client, body["id"]) == body


@pytest.mark.parametrize(
    "body",
    [
        pytest.param({"title": "", "body": ""}, id="제목 없음"),
        pytest.param({"title": "   ", "body": ""}, id="제목이 빈칸"),
        pytest.param({"title": "가" * 61, "body": ""}, id="제목 61자"),
        pytest.param({"title": "가", "body": "가" * 1001}, id="본문 1001자"),
        pytest.param({"body": "가"}, id="제목 칸 없음"),
    ],
)
def test_잘못된_글은_422다(client, body):
    refused(client.post("/api/posts", json=body), 422, INVALID)
    assert ids(client) == BEFORE


def test_글의_길이는_앞뒤_빈칸을_빼고_잰다(client):
    assert write(client, " " + "가" * 60 + " ", "").status_code == 200
    assert write(client, "가", " " + "가" * 1000 + " ").status_code == 200
    assert write(client, "가", "   ").json()["body"] == ""


@pytest.mark.parametrize("body", ["", "   ", "가" * 301])
def test_잘못된_댓글은_422다(client, body):
    refused(comment(client, "p1", body), 422, INVALID)
    assert detail(client, "p1")["comment_count"] == 4


def test_댓글은_삼백자까지_되고_빈칸은_세지_않는다(client):
    assert comment(client, "p1", " " + "가" * 300 + " ").status_code == 200
    assert detail(client, "p1")["comment_count"] == 5


def test_댓글과_답글을_달면_글을_돌려준다(client):
    made = comment(client, "p2", "새 댓글").json()
    assert made["comment_count"] == 3
    parent = made["comments"][-1]
    assert (parent["body"], parent["author"]) == ("새 댓글", "익명2")
    replied = comment(client, "p2", "새 답글", parent["id"]).json()
    assert replied["comment_count"] == 4
    assert [r["body"] for r in replied["comments"][-1]["replies"]] == ["새 답글"]
    seed_reply = comment(client, "p2", "씨앗에 답글", "p2-0").json()
    assert [r["body"] for r in seed_reply["comments"][0]["replies"]] == [
        "감사합니다",
        "씨앗에 답글",
    ]


def test_없는_댓글과_답글의_답글은_거절한다(client):
    other = comment(client, "p2", "다른 글의 댓글").json()["comments"][-1]["id"]
    refused(comment(client, "p1", "x", "nope"), 404, NO_COMMENT)
    refused(comment(client, "p1", "x", other), 404, NO_COMMENT)
    refused(comment(client, "p1", "x", "p1-0-0"), 409, "답글에는 답글을 달 수 없습니다.")
    mine = comment(client, "p1", "내 댓글").json()["comments"][-1]["id"]
    reply = comment(client, "p1", "내 답글", mine).json()["comments"][-1]["replies"][0]["id"]
    refused(comment(client, "p1", "x", reply), 409, "답글에는 답글을 달 수 없습니다.")
    assert detail(client, "p1")["comment_count"] == 6


# ---- 보이는 범위 ----


def test_다른_시연에는_보이지_않는다(client, new_visitor):
    other = new_visitor()
    other.get("/api/demo")
    mine = write(client).json()["id"]
    comment(client, "p1", "우리만 봄")
    like(client, "p1")
    assert mine not in ids(other)
    refused(other.get(f"/api/posts/{mine}"), 404, NO_POST)
    seen = detail(other, "p1")
    assert (seen["comment_count"], seen["like_count"], seen["is_liked"]) == (4, 14, False)


def test_초기화하면_방문자의_것이_사라지고_미리_넣은_글은_남는다(client):
    write(client)
    comment(client, "p1", "지울 댓글")
    like(client, "p1")
    client.post("/api/demo/reset")
    assert ids(client) == BEFORE
    seen = detail(client, "p1")
    assert (seen["comment_count"], seen["like_count"], seen["is_liked"]) == (4, 14, False)


def test_앞_장면으로_돌아가면_나중에_쓴_글과_댓글은_보이지_않는다(client):
    move(client, "entry")
    early = write(client, "이른 글").json()["id"]
    move(client, "in_game")
    before = detail(client, "g1")["comment_count"]
    late = write(client, "늦은 글").json()["id"]
    comment(client, "g1", "늦은 댓글")
    comment(client, late, "늦은 글의 댓글")
    comment(client, early, "이른 글의 늦은 댓글")
    assert ids(client) == [late, *GAME, early]  # 이른 글은 오래전에 쓴 글이다
    move(client, "entry")
    assert ids(client) == [early, *BEFORE]
    refused(client.get(f"/api/posts/{late}"), 404, NO_POST)
    assert detail(client, early)["comment_count"] == 0
    move(client, "day_before")
    assert ids(client) == BEFORE  # 이른 글은 entry에서 썼으니 아직 쓰지 않은 때다
    move(client, "in_game")
    assert detail(client, late)["comment_count"] == 1
    assert detail(client, early)["comment_count"] == 1
    assert detail(client, "g1")["comment_count"] == before + 1


def test_같은_시각이면_나중에_쓴_글이_앞이다(client):
    first = write(client, "먼저").json()["id"]
    second = write(client, "나중").json()["id"]
    assert ids(client)[:2] == [second, first]


def test_앞_장면에서_본_답글의_부모는_그_장면에서_보인다(client):
    mine = comment(client, "p1", "내 댓글").json()["comments"][-1]["id"]
    move(client, "in_game")
    move(client, "day_before")
    assert detail(client, "p1")["comment_count"] == 5
    assert comment(client, "p1", "답글", mine).status_code == 200


# ---- 좋아요 ----


def test_좋아요는_같은_값을_두_번_보내도_한_번이다(client):
    assert like(client, "p1").json()["like_count"] == 15
    again = like(client, "p1").json()
    assert (again["like_count"], again["is_liked"]) == (15, True)
    assert ids(client) == BEFORE
    assert posts(client)[0]["is_liked"] is True
    off = like(client, "p1", False).json()
    assert (off["like_count"], off["is_liked"]) == (14, False)
    assert like(client, "p1", False).json()["like_count"] == 14


def test_좋아요는_기기마다_하나다(app, client):
    device = device_in(app, client)
    like(client, "p1")
    like(device, "p1")
    like(device, "p1")
    for who, mine in ((client, True), (device, True)):
        seen = detail(who, "p1")
        assert (seen["like_count"], seen["is_liked"]) == (16, mine)
    like(client, "p1", False)
    assert (detail(client, "p1")["like_count"], detail(client, "p1")["is_liked"]) == (15, False)
    assert (detail(device, "p1")["like_count"], detail(device, "p1")["is_liked"]) == (15, True)


def test_내_글도_좋아요를_받는다(client):
    post_id = write(client).json()["id"]
    assert like(client, post_id).json()["like_count"] == 1
    assert posts(client)[0]["like_count"] == 1


# ---- 새 칸이 없는 옛 기록 ----


def test_새_칸이_없는_옛_시연도_초기화되지_않고_읽힌다(app, client):
    move(client, "in_game")
    state = stored(app, client)
    for key in ("posts", "comments", "likes"):
        del state[key]
    with Session(app.state.engine) as session:
        demo = session.get(Demo, client.cookies["golmok_demo"])
        demo.state = json.dumps(state)
        session.add(demo)
        session.commit()
    assert ids(client) == GAME
    assert client.get("/api/demo").json()["scene"] == "in_game"
    assert write(client).status_code == 200
    assert like(client, "g1").json()["like_count"] == 34


# ---- 개수 ----


def test_글은_쉰_개까지_두고_오래된_것부터_지운다(app, client):
    first = write(client, "글 0").json()["id"]
    comment(client, first, "지워질 댓글")
    like(client, first)
    kept = comment(client, "p1", "미리 넣은 글의 댓글").json()["id"]
    for index in range(1, rules.POSTS_MAX + 1):
        write(client, f"글 {index}")
    assert len(ids(client)) == rules.POSTS_MAX + len(BEFORE)
    assert first not in ids(client)
    refused(client.get(f"/api/posts/{first}"), 404, NO_POST)
    state = stored(app, client)
    assert len(state["posts"]) == rules.POSTS_MAX
    assert state["posts"][0]["title"] == "글 1"
    assert all(item["post_id"] != first for item in state["comments"])
    assert first not in state["likes"]
    assert kept == "p1"
    assert len(state["comments"]) == 1  # 미리 넣은 글의 댓글은 남는다


def test_댓글은_이백_개까지_두고_오래된_것부터_지우며_답글도_함께_지운다(app, client):
    old = comment(client, "p2", "가장 오래된").json()["comments"][-1]["id"]
    comment(client, "p2", "그 답글", old)
    for index in range(rules.COMMENTS_MAX - 2):
        comment(client, "p2", f"댓글 {index}")
    assert len(stored(app, client)["comments"]) == rules.COMMENTS_MAX
    comment(client, "p2", "하나 더")
    bodies = [item["body"] for item in stored(app, client)["comments"]]
    assert (
        len(bodies) == rules.COMMENTS_MAX - 1
    )  # 가장 오래된 것과 그 답글이 빠지고 하나가 들어왔다
    assert "가장 오래된" not in bodies
    assert "그 답글" not in bodies
    assert bodies[0] == "댓글 0"
    assert bodies[-1] == "하나 더"


# ---- 동시에 ----


def test_동시에_여러_기기가_댓글을_달아도_하나도_잃지_않는다(app, client):
    devices = [device_in(app, client) for _ in range(5)] + [client]
    with ThreadPoolExecutor(12) as pool:
        codes = list(
            pool.map(lambda i: comment(devices[i % 6], "p2", f"동시 {i}").status_code, range(24))
        )
        likes = list(pool.map(lambda i: like(devices[i % 6], "p4").status_code, range(12)))
    assert codes + likes == [200] * 36
    assert sorted(c["body"] for c in detail(client, "p2")["comments"][1:]) == sorted(
        f"동시 {i}" for i in range(24)
    )
    assert detail(client, "p4")["like_count"] == 7 + 6


# ---- 개인정보 ----


def test_응답에_기기_ID가_없고_로그에_글의_내용을_찍지_않는다(app, client, caplog):
    device = device_in(app, client)
    with caplog.at_level(logging.DEBUG):
        made = write(client, "비밀 제목", "비밀 본문").json()
        comment(device, made["id"], "비밀 댓글")
        like(device, made["id"])
        client.post(f"/api/posts/{made['id']}/comments", json={"body": "가" * 301})
    everything = json.dumps(
        [detail(client, made["id"]), detail(device, made["id"]), posts(client)], ensure_ascii=False
    )
    for cookie in (client.cookies["golmok_device"], device.cookies["golmok_device"]):
        assert cookie not in everything
    assert "device" not in everything
    assert not any(word in caplog.text for word in ("비밀 제목", "비밀 본문", "비밀 댓글"))


# ---- 자료 ----


@pytest.fixture
def data_dir(tmp_path):
    return shutil.copytree(TEST_DATA_DIR, tmp_path / "data")


def edit(data_dir, change):
    path = data_dir / "posts.json"
    value = json.loads(path.read_text(encoding="utf-8"))
    change(value)
    path.write_text(json.dumps(value), encoding="utf-8")


@pytest.mark.parametrize(
    "change",
    [
        pytest.param(lambda d: d[1].update(id="p1"), id="글 id가 겹침"),
        pytest.param(lambda d: d[0].update(phase="middle"), id="모르는 때"),
        pytest.param(lambda d: d[0].update(minutesAgo=-1), id="미래의 글"),
        pytest.param(lambda d: d[0].update(title=" "), id="빈 제목"),
        pytest.param(lambda d: d[0].update(likes=-1), id="음수 좋아요"),
        pytest.param(lambda d: d[0].update(extra=1), id="모르는 칸"),
        pytest.param(lambda d: d[0]["comments"][0].update(text=""), id="빈 댓글"),
        pytest.param(lambda d: d[0]["comments"][0].update(who=""), id="사람 이름이 없음"),
        pytest.param(lambda d: d[0]["comments"][0].pop("minutesAgo"), id="댓글의 시각이 없음"),
        pytest.param(
            lambda d: d[0]["comments"][0]["replies"][0].update(replies=[]), id="답글의 답글"
        ),
    ],
)
def test_글_자료가_틀리면_뜨지_않는다(data_dir, change):
    edit(data_dir, change)
    with pytest.raises(ValueError, match="posts.json"):
        load_handoff(data_dir)


def test_본문이_빈_글은_자료로_된다(data_dir):
    edit(data_dir, lambda d: d[0].update(body=""))
    assert load_handoff(data_dir).posts[0].body == ""
