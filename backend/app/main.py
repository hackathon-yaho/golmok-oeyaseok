import asyncio
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager, suppress
from threading import Lock

from fastapi import APIRouter, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.api import (
    congestion,
    demo,
    games,
    guests,
    health,
    live,
    mail,
    posts,
    reports,
    reservations,
    shops,
)
from app.config import Settings, settings
from app.db import make_engine
from app.handoff import load_handoff
from app.refusal import Refusal
from app.services import live_congestion
from app.services.mail import Mailer
from app.services.seed import first_state
from app.services.shops import open_shops


def create_app(settings: Settings = settings) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        data = load_handoff(settings.data_dir)
        app.state.data = data
        app.state.shops = open_shops(data.shops)
        app.state.first_state = first_state(
            app.state.shops, data.games.replay_game
        ).model_dump_json()
        app.state.engine = make_engine(settings.database_path)
        app.state.write_lock = Lock()
        app.state.live = live_congestion.LiveCongestion()
        app.state.live_task = task = live_congestion.start(
            app.state.live, settings.seoul_api_key.get_secret_value()
        )
        app.state.mailer = Mailer(settings)
        yield
        if task:
            task.cancel()
            with suppress(asyncio.CancelledError):
                await task
        app.state.engine.dispose()

    app = FastAPI(
        title="골목 외야석 API",
        lifespan=lifespan,
        docs_url="/api/docs",
        redoc_url=None,
        openapi_url="/api/openapi.json",
    )

    @app.exception_handler(RequestValidationError)
    def answer_invalid(_request: Request, _error: RequestValidationError) -> JSONResponse:
        """화면은 `detail`을 그대로 보인다. 기본값은 목록이라 이용자가 읽을 수 없다."""
        return JSONResponse({"detail": "입력한 내용을 확인해 주세요."}, status_code=422)

    @app.exception_handler(Refusal)
    def answer_refusal(_request: Request, refusal: Refusal) -> JSONResponse:
        return JSONResponse({"detail": refusal.message}, status_code=refusal.status)

    api = APIRouter(prefix="/api")
    for module in (
        health,
        demo,
        games,
        shops,
        reservations,
        guests,
        congestion,
        reports,
        mail,
        live,
        posts,
    ):
        api.include_router(module.router)
    app.include_router(api)

    # 빌드한 화면이 있으면 같은 주소에서 함께 내보낸다. 개발할 때는 Vite 서버가 화면을 맡는다.
    if settings.frontend_dist.is_dir():
        app.frontend("/", directory=settings.frontend_dist, fallback="index.html")
    return app


app = create_app()
