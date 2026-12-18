from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI

from app.api import demo, games, health
from app.config import Settings, settings
from app.db import make_engine
from app.handoff import load_game_data


def create_app(settings: Settings = settings) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        app.state.game_data = load_game_data(settings.games_path)
        app.state.engine = make_engine(settings.database_path)
        yield
        app.state.engine.dispose()

    app = FastAPI(
        title="골목 외야석 API",
        lifespan=lifespan,
        docs_url="/api/docs",
        redoc_url=None,
        openapi_url="/api/openapi.json",
    )

    api = APIRouter(prefix="/api")
    for module in (health, demo, games):
        api.include_router(module.router)
    app.include_router(api)

    # 빌드한 화면이 있으면 같은 주소에서 함께 내보낸다. 개발할 때는 Vite 서버가 화면을 맡는다.
    if settings.frontend_dist.is_dir():
        app.frontend("/", directory=settings.frontend_dist, fallback="index.html")
    return app


app = create_app()
