from typing import Annotated

from fastapi import APIRouter
from pydantic import BaseModel, StringConstraints

from app import rules
from app.api.deps import VisitorDep
from app.services import posts
from app.services.posts import PostView
from app.visitor import Visit

router = APIRouter(prefix="/posts", tags=["posts"])


def stripped(max_length: int, min_length: int) -> StringConstraints:
    return StringConstraints(strip_whitespace=True, min_length=min_length, max_length=max_length)


class WriteIn(BaseModel):
    title: Annotated[str, stripped(rules.POST_TITLE_MAX, 1)]
    body: Annotated[str, stripped(rules.POST_BODY_MAX, 0)]


class LikeIn(BaseModel):
    is_liked: bool


class CommentIn(BaseModel):
    body: Annotated[str, stripped(rules.COMMENT_TEXT_MAX, 1)]
    parent_id: str | None = None


class PostSummaryOut(BaseModel):
    id: str
    title: str
    body: str
    created_at: str
    like_count: int
    is_liked: bool
    comment_count: int


class CommentBaseOut(BaseModel):
    id: str
    author: str
    body: str
    created_at: str


class CommentOut(CommentBaseOut):
    replies: list[CommentBaseOut]


class PostOut(PostSummaryOut):
    comments: list[CommentOut]


def summary_out(visit: Visit, post: PostView) -> dict:
    return {
        "id": post.id,
        "title": post.title,
        "body": post.body,
        "created_at": post.at.isoformat(),
        "like_count": posts.like_count(visit, post),
        "is_liked": posts.is_liked(visit, post),
        "comment_count": len(post.comments),
    }


def post_out(visit: Visit, post: PostView) -> PostOut:
    names = posts.names(post)

    def base(item) -> CommentBaseOut:
        return CommentBaseOut(
            id=item.id, author=names[item.person], body=item.body, created_at=item.at.isoformat()
        )

    return PostOut(
        **summary_out(visit, post),
        comments=[
            CommentOut(
                **base(item).model_dump(),
                replies=[base(reply) for reply in post.comments if reply.parent_id == item.id],
            )
            for item in post.comments
            if item.parent_id is None
        ],
    )


@router.get("")
def read_posts(visitor: VisitorDep) -> list[PostSummaryOut]:
    visit = visitor.read()
    return [PostSummaryOut(**summary_out(visit, post)) for post in posts.visible(visit)]


@router.post("")
def write_post(body: WriteIn, visitor: VisitorDep) -> PostOut:
    with visitor.write() as visit:
        post_id = posts.write(visit, body.title, body.body)
        return post_out(visit, posts.find(visit, post_id))


@router.get("/{post_id}")
def read_post(post_id: str, visitor: VisitorDep) -> PostOut:
    visit = visitor.read()
    return post_out(visit, posts.find(visit, post_id))


@router.put("/{post_id}/like")
def like_post(post_id: str, body: LikeIn, visitor: VisitorDep) -> PostOut:
    with visitor.write() as visit:
        posts.set_like(visit, post_id, body.is_liked)
        return post_out(visit, posts.find(visit, post_id))


@router.post("/{post_id}/comments")
def comment_post(post_id: str, body: CommentIn, visitor: VisitorDep) -> PostOut:
    with visitor.write() as visit:
        posts.comment(visit, post_id, body.body, body.parent_id)
        return post_out(visit, posts.find(visit, post_id))
