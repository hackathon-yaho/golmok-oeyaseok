import asyncio

import httpx

VISITORS = 100  # 1차 투표에서 동시에 쓰는 사람의 수


def test_백_명이_동시에_써도_멈추거나_섞이지_않는다(app):
    scenes = ["day_before", "entry", "eighth_inning", "next_day"]

    async def visit(number: int) -> None:
        mine = scenes[number % len(scenes)]
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as visitor:
            for response in (
                await visitor.get("/api/demo"),
                await visitor.put("/api/demo/scene", json={"scene": mine}),
                await visitor.get("/api/games"),
            ):
                assert response.status_code == 200
            assert (await visitor.get("/api/demo")).json()["scene"] == mine

    async def vote() -> None:
        async with app.router.lifespan_context(app):
            await asyncio.gather(*(visit(number) for number in range(VISITORS)))

    asyncio.run(vote())
