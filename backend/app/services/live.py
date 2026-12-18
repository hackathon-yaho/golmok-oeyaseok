"""경기 중계: 이닝별 점수와 채팅. 점수와 미리 넣은 반응은 `data/innings.json`에서 읽는다."""

import uuid
from typing import Literal

from app import rules
from app.handoff import Game, Inning, InningsData
from app.refusal import Refusal
from app.services.guests import status_of
from app.services.outfield import my_reservations
from app.services.records import ChatMessage, ReservationStatus
from app.visitor import Visit


def record(visit: Visit, game: Game) -> InningsData | None:
    """점수와 반응이 있는 경기의 자료. 재생 경기가 아니거나 자료가 다른 경기이면 None이다."""
    data = visit.data.innings
    return data if game.id == visit.game.id == data.game_id else None


def is_started(visit: Visit, game: Game) -> bool:
    return game.id == visit.game.id and visit.now >= game.start_at


def is_open(visit: Visit, game: Game) -> bool:
    return is_started(visit, game) and visit.now <= game.end_at


def shown_innings(visit: Visit, game: Game) -> list[Inning]:
    data = record(visit, game)
    # 경기가 시작하기 전에는 결과를 먼저 알려 주지 않는다.
    return data.innings if data and is_started(visit, game) else []


def messages(visit: Visit, game: Game) -> list[ChatMessage]:
    """회, 초말, 반응, 쓴 차례 순서로 센 글."""
    if not is_started(visit, game):
        return []
    data = record(visit, game)
    reactions = [
        ChatMessage(id=f"reaction-{index}", **reaction.model_dump())
        for index, reaction in enumerate(data.reactions if data else [])
    ]
    # 정렬은 안정적이라 같은 때에는 앞에 둔 반응이 먼저고 글은 쓴 차례를 지킨다.
    return sorted(reactions + visit.state.chat, key=lambda m: (m.number, m.half == "bottom"))


def author(visit: Visit) -> str:
    """재생 경기에 한 예약 가운데 취소나 노쇼가 아닌 것의 가장 나중 번호표. 없으면 '팬'."""
    alive = [
        item
        for item in my_reservations(visit)
        if visit.game_of(item).id == visit.game.id
        and status_of(visit, item) not in (ReservationStatus.CANCELED, ReservationStatus.NO_SHOW)
    ]
    return f"{alive[-1].number}번" if alive else "팬"


def post(
    visit: Visit, game: Game, text: str, number: int, half: Literal["top", "bottom"]
) -> ChatMessage:
    if not is_open(visit, game):
        raise Refusal("지금은 글을 보낼 수 없습니다.")
    message = ChatMessage(
        id=uuid.uuid4().hex,
        name=author(visit),
        text=text,
        number=number,
        half=half,
        device_id=visit.device_id,
    )
    visit.state.chat = [*visit.state.chat, message][-rules.CHAT_MESSAGES_MAX :]
    return message
