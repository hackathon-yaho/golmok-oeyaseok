class Refusal(Exception):
    """규칙에 따라 거절한다. `message`는 화면이 이용자에게 그대로 보인다."""

    def __init__(self, message: str, status: int = 409) -> None:
        super().__init__(message)
        self.message = message
        self.status = status


def not_found() -> Refusal:
    return Refusal("찾을 수 없습니다.", 404)
