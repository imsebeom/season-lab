"""미리보기 서버. 실행: python test/serve.py [포트]"""

import functools
import http.server
import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128  # 모듈 파일을 한꺼번에 요청해도 거절하지 않게 한다
    daemon_threads = True

    def handle_error(self, request, client_address):
        pass  # 탭을 닫아 끊긴 연결은 알리지 않는다


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, *args):
        pass


def make(port=0):
    return Server(("127.0.0.1", port), functools.partial(Handler, directory=str(ROOT)))


def background():
    server = make()
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{server.server_port}"


if __name__ == "__main__":
    make(int(sys.argv[1]) if len(sys.argv) > 1 else 8791).serve_forever()
