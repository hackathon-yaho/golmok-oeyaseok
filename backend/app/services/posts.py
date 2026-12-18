"""커뮤니티: 게시글, 댓글, 좋아요. 미리 넣은 글은 `data/posts.json`에서 읽는다."""

import uuid
from dataclasses import dataclass, field
from datetime import datetime, timedelta

from app import rules
from app.refusal import Refusal
from app.services.records import WrittenComment, WrittenPost
from app.visitor import Visit

OWNER = "op"  # 미리 넣은 글에서 글쓴이를 가리키는 이름


@dataclass
class CommentView:
    id: str
    parent_id: str | None
    person: str  # 같은 글 안에서 사람을 가르는 값
    body: str
    at: datetime


@dataclass
class PostView:
    id: str
    title: str
    body: str
    at: datetime
    seed_likes: int
    owner: str
    # 미리 넣은 댓글 다음에 방문자가 쓴 차례. 답글은 그 댓글 바로 뒤에 둔다
    comments: list[CommentView] = field(default_factory=list)


def person_of(device_id: str) -> str:
    return f"device:{device_id}"


def not_found_post() -> Refusal:
    return Refusal("없는 글입니다.", 404)


def visible(visit: Visit) -> list[PostView]:
    """지금 보이는 글. 새 글이 앞이고, 같은 시각이면 나중에 쓴 글이 앞이다."""
    now = visit.now
    # 경기가 시작한 뒤에는 그 뒤의 글을, 시작하기 전에는 그 전의 글을 보인다.
    phase = "game" if now >= visit.game.start_at else "before"
    ranked: list[tuple[datetime, int, PostView]] = []

    for index, seed in enumerate(visit.data.posts):
        if seed.phase != phase:
            continue
        comments: list[CommentView] = []
        for i, comment in enumerate(seed.comments):
            comment_id = f"{seed.id}-{i}"
            comments.append(_seed_comment(comment_id, None, comment, now))
            comments += [
                _seed_comment(f"{comment_id}-{j}", comment_id, reply, now)
                for j, reply in enumerate(comment.replies)
            ]
        view = PostView(
            id=seed.id,
            title=seed.title,
            body=seed.body,
            at=now - timedelta(minutes=seed.minutes_ago),
            seed_likes=seed.likes,
            owner=OWNER,
            comments=comments,
        )
        ranked.append((view.at, -1 - index, view))

    for index, written in enumerate(visit.state.posts):
        if written.at > now:
            continue
        view = PostView(
            id=written.id,
            title=written.title,
            body=written.body,
            at=written.at,
            seed_likes=0,
            owner=person_of(written.device_id),
        )
        ranked.append((view.at, index, view))

    by_id = {view.id: view for _, _, view in ranked}
    for item in visit.state.comments:
        if item.at <= now and item.post_id in by_id:
            by_id[item.post_id].comments.append(
                CommentView(item.id, item.parent_id, person_of(item.device_id), item.body, item.at)
            )
    return [view for _, _, view in sorted(ranked, key=lambda row: row[:2], reverse=True)]


def _seed_comment(comment_id: str, parent_id: str | None, seed, now: datetime) -> CommentView:
    return CommentView(
        comment_id, parent_id, seed.who, seed.text, now - timedelta(minutes=seed.minutes_ago)
    )


def find(visit: Visit, post_id: str) -> PostView:
    post = next((item for item in visible(visit) if item.id == post_id), None)
    if post is None:
        raise not_found_post()
    return post


def names(post: PostView) -> dict[str, str]:
    """사람마다 붙는 이름. 글쓴이가 아닌 사람은 댓글에 처음 나온 차례대로 번호를 붙인다."""
    result = {post.owner: "글쓴이"}
    for comment in post.comments:
        if comment.person not in result:
            result[comment.person] = f"익명{len(result)}"
    return result


def like_count(visit: Visit, post: PostView) -> int:
    return post.seed_likes + len(visit.state.likes.get(post.id, []))


def is_liked(visit: Visit, post: PostView) -> bool:
    return visit.device_id in visit.state.likes.get(post.id, [])


def write(visit: Visit, title: str, body: str) -> str:
    post = WrittenPost(
        id=uuid.uuid4().hex, title=title, body=body, at=visit.now, device_id=visit.device_id
    )
    state = visit.state
    state.posts = [*state.posts, post]
    for old in state.posts[: -rules.POSTS_MAX]:
        state.comments = [item for item in state.comments if item.post_id != old.id]
        state.likes.pop(old.id, None)
    state.posts = state.posts[-rules.POSTS_MAX :]
    return post.id


def set_like(visit: Visit, post_id: str, liked: bool) -> None:
    find(visit, post_id)
    devices = [item for item in visit.state.likes.get(post_id, []) if item != visit.device_id]
    visit.state.likes[post_id] = [*devices, visit.device_id] if liked else devices


def comment(visit: Visit, post_id: str, body: str, parent_id: str | None) -> None:
    post = find(visit, post_id)
    if parent_id is not None:
        parent = next((item for item in post.comments if item.id == parent_id), None)
        if parent is None:
            raise Refusal("없는 댓글입니다.", 404)
        if parent.parent_id is not None:
            raise Refusal("답글에는 답글을 달 수 없습니다.")
    state = visit.state
    state.comments = [
        *state.comments,
        WrittenComment(
            id=uuid.uuid4().hex,
            post_id=post_id,
            parent_id=parent_id,
            body=body,
            at=visit.now,
            device_id=visit.device_id,
        ),
    ]
    while len(state.comments) > rules.COMMENTS_MAX:
        oldest = state.comments[0].id  # 지우는 댓글의 답글도 함께 지운다
        state.comments = [
            item for item in state.comments if oldest not in (item.id, item.parent_id)
        ]
