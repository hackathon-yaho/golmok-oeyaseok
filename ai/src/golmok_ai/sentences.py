"""예보 문장(R-FC-08).

숫자와 판정은 코드가 낸다. 문장은 먼저 틀(코드)로 만든다. 언어 모델이 다듬은 문장은
숫자 검사(`check`)를 통과할 때만 쓰고, 통과하지 못하면 틀 문장을 쓴다.
문장에 넣는 숫자는 예상 관중과 넘치는 인원뿐이다. 권장 좌석 수는 backend가 내므로 넣지 않는다.
"""

import re
from collections import Counter

from golmok_ai.forecast import Forecast

MAX_CHARS = 80
# 화면에 넣지 않는 말과, 숫자 대신 쓰면 검사를 피해 가는 말
BANNED = (
    "가상", "가공", "시연", "모의", "예시", "출처", "권장", "좌석 수",
    "만 명", "천 명", "백 명", "수천", "수백", "약 ", "대략", "%",
)  # fmt: skip
NUMBER = re.compile(r"\d[\d,]*")


def template(forecast: Forecast) -> str:
    if forecast.is_overflow:
        return (
            f"{forecast.attendance:,}명이 몰려 "
            f"{forecast.overflow:,}명은 표를 구하지 못할 것으로 보여요."
        )
    return f"{forecast.attendance:,}명이 올 것으로 보여요. 표가 남을 것 같아요."


def check(sentence: str, forecast: Forecast) -> bool:
    """문장에 든 숫자가 그 예보의 숫자와 같은지.

    넣어야 할 숫자가 모두 있고 다른 숫자는 없어야 한다.
    """
    if not sentence or len(sentence) > MAX_CHARS or "\n" in sentence:
        return False
    if any(word in sentence for word in BANNED):
        return False
    numbers = Counter(int(m.replace(",", "")) for m in NUMBER.findall(sentence))
    if forecast.is_overflow:
        return numbers == Counter([forecast.attendance, forecast.overflow])
    return numbers == Counter([forecast.attendance])


def sentence_for(forecast: Forecast, polished: str | None = None) -> str:
    """다듬은 문장이 검사를 통과하면 그것을, 아니면 틀 문장을 쓴다."""
    if polished and check(polished, forecast):
        return polished
    base = template(forecast)
    if not check(base, forecast):
        raise ValueError(f"틀 문장이 검사를 통과하지 못한다: {base}")
    return base
