from typing import Annotated, Literal

from fastapi import APIRouter
from pydantic import BaseModel, Field, StringConstraints

from app import rules
from app.api.deps import VisitorDep
from app.api.schemas import GameRefOut
from app.services import live
from app.services.records import ChatMessage
from app.visitor import Visit

router = APIRouter(prefix="/games/{game_id}", tags=["live"])


class InningOut(BaseModel):
    number: int
    away: int
    home: int | None  # 홈팀이 이겨 치르지 않은 회말은 null


class InningsOut(BaseModel):
    game: GameRefOut
    innings: list[InningOut]


class MessageOut(BaseModel):
    id: str
    name: str
    text: str
    is_mine: bool
    number: int
    half: Literal["top", "bottom"]


class ChatOut(BaseModel):
    is_open: bool
    messages: list[MessageOut]


class MessageIn(BaseModel):
    text: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=rules.CHAT_TEXT_MAX)
    ]
    number: Annotated[int, Field(ge=1, le=rules.INNING_MAX)]
    half: Literal["top", "bottom"]


def message_out(visit: Visit, message: ChatMessage) -> MessageOut:
    return MessageOut(
        **message.model_dump(exclude={"device_id"}),
        is_mine=message.device_id == visit.device_id,
    )


@router.get("/innings")
def read_innings(game_id: str, visitor: VisitorDep) -> InningsOut:
    visit = visitor.read()
    game = visit.find_game(game_id)
    return InningsOut(
        game=GameRefOut.model_validate(game),
        innings=[InningOut(**inning.model_dump()) for inning in live.shown_innings(visit, game)],
    )


@router.get("/chat")
def read_chat(game_id: str, visitor: VisitorDep) -> ChatOut:
    visit = visitor.read()
    game = visit.find_game(game_id)
    return ChatOut(
        is_open=live.is_open(visit, game),
        messages=[message_out(visit, item) for item in live.messages(visit, game)],
    )


@router.post("/chat")
def send_message(game_id: str, body: MessageIn, visitor: VisitorDep) -> MessageOut:
    with visitor.write() as visit:
        message = live.post(visit, visit.find_game(game_id), body.text, body.number, body.half)
        return message_out(visit, message)
