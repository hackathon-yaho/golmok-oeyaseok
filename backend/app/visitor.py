"""방문자의 시연을 읽고 쓴다.

쓰기는 처리 함수 안의 `with visitor.write()` 하나로 끝낸다. 의존성의 뒤처리(`yield` 뒤)에서
저장하면 응답이 먼저 나가서, 화면이 곧바로 다시 받을 때 옛 값을 본다. 의존성에서 잠그면 기다리는
요청들이 스레드를 다 차지해 잠금을 쥔 요청이 끝나지 못한다.
"""

import logging
import time
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import datetime
from threading import Lock
from typing import Protocol

from pydantic import ValidationError
from sqlalchemy import Engine, text
from sqlmodel import Session, col, delete

from app import rules
from app.handoff import Game, Handoff
from app.models import Demo, Scene
from app.refusal import not_found
from app.services.clock import scene_time
from app.services.records import DemoState, GameRecords, Reservation
from app.services.seed import other_records
from app.services.shops import Shop

logger = logging.getLogger(__name__)


class ServerState(Protocol):
    """서버가 켜질 때 만들어 모든 요청이 함께 쓰는 것(`app.state`)."""

    engine: Engine
    data: Handoff
    shops: list[Shop]
    first_state: str
    write_lock: Lock


@dataclass
class Visit:
    """열어 놓은 시연 하나."""

    data: Handoff
    shops: list[Shop]
    demo_id: str
    device_id: str
    scene: Scene
    state: DemoState

    @property
    def now(self) -> datetime:
        return scene_time(self.scene, self.game)

    @property
    def game(self) -> Game:
        """재생 경기. 시연의 시계와 리포트는 이 경기를 따른다."""
        return self.data.games.replay_game

    def records(self, game: Game) -> GameRecords:
        """이 경기의 자리와 예약. 처음 여는 경기는 미리 넣는 기록으로 시작한다."""
        if game.id == self.game.id:
            return self.state
        if game.id not in self.state.others:
            # 쓰는 중에 부르면 저장된다. 손대지 않는 경기에는 부르지 않는다.
            self.state.others[game.id] = other_records(self.shops, game)
        return self.state.others[game.id]

    def all_reservations(self) -> list[Reservation]:
        """재생 경기와 손댄 다른 경기의 예약."""
        every = (self.state, *self.state.others.values())
        return [item for records in every for item in records.reservations]

    def game_of(self, record: Reservation) -> Game:
        return self.find_game(record.game_id) if record.game_id else self.game

    def find_game(self, game_id: str) -> Game:
        for game in self.data.games.games:
            if game.id == game_id:
                return game
        raise not_found()

    def shop(self, shop_id: str) -> Shop:
        for shop in self.shops:
            if shop.id == shop_id:
                return shop
        raise not_found()


class Visitor:
    def __init__(self, server: ServerState, demo_id: str, device_id: str) -> None:
        self.server = server
        self.demo_id = demo_id
        self.device_id = device_id

    def exists(self) -> bool:
        with Session(self.server.engine) as session:
            return session.get(Demo, self.demo_id) is not None

    def read(self) -> Visit:
        with Session(self.server.engine) as session:
            if demo := session.get(Demo, self.demo_id):
                try:
                    return self._open(demo)
                except ValidationError:
                    pass  # 아래 write()가 새로 시작한다
        with self.write() as visit:
            return visit

    @contextmanager
    def write(self) -> Iterator[Visit]:
        """시연을 잠그고 연다. 안에서 예외가 나면 아무것도 저장하지 않는다."""
        # SQLite는 기다리는 쓰기를 줄 세우지 않아, 몰리면 5초를 기다리다 실패하는 요청이 생긴다.
        with self.server.write_lock, Session(self.server.engine) as session:
            # 읽기 전에 잠근다. 읽은 뒤에 잠그면 동시에 온 요청이 서로의 기록을 덮어쓴다.
            session.connection().execute(text("BEGIN IMMEDIATE"))
            demo = session.get(Demo, self.demo_id) or self._create(session)
            try:
                visit = self._open(demo)
            except ValidationError:
                # 코드가 바뀌어 읽지 못하는 옛 기록은 없는 시연과 똑같이 처음부터 다시 시작한다.
                # 시연 ID와 기록은 개인정보라 남기지 않는다.
                logger.warning("읽지 못하는 옛 시연을 새로 시작한다")
                demo.scene = Scene.WEEK_BEFORE
                demo.state = self.server.first_state
                visit = self._open(demo)
            yield visit
            demo.scene = visit.scene
            demo.state = visit.state.model_dump_json()
            demo.used_at = time.time()
            session.add(demo)
            session.commit()

    def first_state(self) -> DemoState:
        return DemoState.model_validate_json(self.server.first_state)

    def _create(self, session: Session) -> Demo:
        """서버가 다시 시작해 기록이 지워졌어도 같은 쿠키로 처음 상태에서 이어 간다."""
        expired = time.time() - rules.DEMO_KEPT.total_seconds()
        session.exec(delete(Demo).where(col(Demo.used_at) < expired))
        return Demo(id=self.demo_id, state=self.server.first_state, used_at=time.time())

    def _open(self, demo: Demo) -> Visit:
        return Visit(
            data=self.server.data,
            shops=self.server.shops,
            demo_id=demo.id,
            device_id=self.device_id,
            scene=demo.scene,
            state=DemoState.model_validate_json(demo.state),
        )
