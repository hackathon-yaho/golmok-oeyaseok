"""Gmail 갱신 토큰을 받아 backend/.env에 넣는다. 값은 화면에 찍지 않는다.

backend/.env에 GMAIL_CLIENT_ID와 GMAIL_CLIENT_SECRET을 먼저 넣고, 저장소 맨 위에서 돌린다.
    uv run --directory backend python gmail_token.py
"""

import base64
import hashlib
import secrets
import webbrowser
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlencode, urlsplit

import httpx
from dotenv import dotenv_values, set_key

ENV = Path(__file__).with_name(".env")
AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"
SCOPE = "https://www.googleapis.com/auth/gmail.send"


def main() -> None:
    env = dotenv_values(ENV)
    client = {key: env.get(f"GMAIL_{key.upper()}") for key in ("client_id", "client_secret")}
    if not all(client.values()):
        raise SystemExit("backend/.env에 GMAIL_CLIENT_ID와 GMAIL_CLIENT_SECRET을 먼저 넣는다")

    answer: dict[str, str] = {}

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            query = parse_qs(urlsplit(self.path).query)
            answer.update({key: values[0] for key, values in query.items()})
            self.send_response(200)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.end_headers()
            self.wfile.write("이 창을 닫고 터미널로 돌아가세요.".encode())

        def log_message(self, *_) -> None:
            pass  # 주소에 코드가 들어 있어 찍지 않는다

    server = HTTPServer(("127.0.0.1", 0), Handler)
    redirect_uri = f"http://127.0.0.1:{server.server_port}"
    state, verifier = secrets.token_urlsafe(16), secrets.token_urlsafe(48)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=")
    webbrowser.open(
        f"{AUTH_URL}?"
        + urlencode(
            {
                "client_id": client["client_id"],
                "redirect_uri": redirect_uri,
                "response_type": "code",
                "scope": SCOPE,
                "access_type": "offline",
                "prompt": "consent",
                "state": state,
                "code_challenge": challenge.decode(),
                "code_challenge_method": "S256",
            }
        )
    )
    print("브라우저에서 메일을 보낼 계정으로 허용을 누른다")
    while not ({"code", "error"} & answer.keys()):
        server.handle_request()
    if answer.get("state") != state or "code" not in answer:
        raise SystemExit(f"허용하지 않았다: {answer.get('error', '응답이 맞지 않는다')}")

    response = httpx.post(
        TOKEN_URL,
        data={
            **client,
            "code": answer["code"],
            "code_verifier": verifier,
            "grant_type": "authorization_code",
            "redirect_uri": redirect_uri,
        },
    )
    body = response.json()
    if "refresh_token" not in body:
        raise SystemExit(f"토큰을 받지 못했다: {body.get('error')}")
    set_key(ENV, "GMAIL_REFRESH_TOKEN", body["refresh_token"])
    print("backend/.env에 GMAIL_REFRESH_TOKEN을 넣었다")


if __name__ == "__main__":
    main()
