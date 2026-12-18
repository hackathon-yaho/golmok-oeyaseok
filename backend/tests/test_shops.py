import json

from helpers import TEST_DATA_DIR


def test_가게_목록은_자료의_순서와_값_그대로이고_구역이_붙는다(client):
    shops = client.get("/api/shops").json()
    source = json.loads((TEST_DATA_DIR / "shops.json").read_text(encoding="utf-8"))

    assert [{key: shop[key] for key in source[0]} for shop in shops] == source
    assert [shop["side"] for shop in shops] == ["home", "away"] * 10
    assert set(shops[0]) == {*source[0], "side"}
