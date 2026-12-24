"""사진으로 최저가 찾기를 내 컴퓨터에서 실행한다. 설치할 것 없이 `python server.py`만 하면 된다.

웹 검색 서비스(Tavily)는 브라우저에서 직접 부르면 막혀서, 이 파일이 대신 검색해 준다.
키는 화면에 넣은 것을 요청할 때만 전달하고, 저장하거나 출력하지 않는다.
"""
import json
import sys
import threading
import urllib.error
import urllib.request
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORT = 8000
SEARCH_URL = "https://api.tavily.com/search"


def search(key: str, body: dict) -> tuple[int, dict]:
    """Tavily에 검색을 부탁하고 (상태 코드, 결과)를 돌려준다."""
    data = {"query": str(body.get("query", ""))[:350], "max_results": 10, "include_images": True}
    if isinstance(body.get("include_domains"), list):
        data["include_domains"] = [d for d in body["include_domains"] if isinstance(d, str)][:20]
    request = urllib.request.Request(SEARCH_URL, json.dumps(data).encode(), {
        "Content-Type": "application/json", "Authorization": f"Bearer {key}", "User-Agent": "photo-price-finder"})
    try:
        with urllib.request.urlopen(request, timeout=40) as response:
            return 200, {"results": json.load(response).get("results", [])}
    except urllib.error.HTTPError as e:
        return e.code, {"error": "search"}
    except (urllib.error.URLError, TimeoutError, ValueError):
        return 502, {"error": "network"}


class Handler(SimpleHTTPRequestHandler):
    def do_POST(self):
        length = int(self.headers.get("Content-Length") or 0)
        if self.path != "/api" or "json" not in (self.headers.get("Content-Type") or "") or length > 20_000:
            return self.reply(404, {"error": "not_found"})
        raw = self.rfile.read(length)
        key = (self.headers.get("X-Search-Key") or "").strip()
        if not key.isascii() or not key:
            return self.reply(401, {"error": "no_key"})
        try:
            body = json.loads(raw)
        except ValueError:
            return self.reply(400, {"error": "bad_json"})
        self.reply(*search(key, body if isinstance(body, dict) else {}))

    def reply(self, status: int, data: dict):
        payload = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def log_message(self, *args):
        pass


def main():
    handler = partial(Handler, directory=str(Path(__file__).resolve().parent))
    for port in range(PORT, PORT + 10):
        try:
            server = ThreadingHTTPServer(("127.0.0.1", port), handler)  # 내 컴퓨터에서만 접속된다
            break
        except OSError:
            continue
    else:
        sys.exit("빈 포트를 찾지 못했어요. 다른 프로그램을 닫고 다시 실행해 주세요.")
    url = f"http://localhost:{port}/"
    print(f"실행 중이에요: {url}\n끝내려면 이 창에서 Ctrl+C를 누르세요.")
    if "--no-browser" not in sys.argv:
        threading.Timer(0.5, webbrowser.open, [url]).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n끝냈어요.")


if __name__ == "__main__":
    main()
