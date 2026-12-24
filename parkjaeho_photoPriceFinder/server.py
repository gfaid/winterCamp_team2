"""사진으로 최저가 찾기를 내 컴퓨터에서 실행한다. 설치할 것 없이 `python server.py`만 하면 된다.

브라우저는 다른 사이트의 내용을 직접 읽을 수 없어서, 이 파일이 대신 아래 일을 한다.
  /api   웹 검색(Tavily). 키가 없으면 키 없이 쓰는 무료 방식으로 검색한다
  /shop  국내 쇼핑몰 검색 화면에서 상품 목록을 읽는다
  /page  상품 페이지가 열리는지 확인하고 이름, 가격, 사진, 품절 여부를 읽는다
  /lens  구글 렌즈(SerpApi)로 같은 사진이 실린 페이지를 찾는다. 키를 넣었을 때만 쓴다
  /img   사진 비교에 쓸 상품 사진을 가져온다
사이트의 자동 접근 규칙(robots.txt)이 막은 페이지는 읽지 않는다. 키는 저장하거나 출력하지 않는다.
"""
import base64
import gzip
import html
import ipaddress
import json
import re
import socket
import sys
import threading
import time
import urllib.error
import urllib.request
import uuid
import webbrowser
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from html.parser import HTMLParser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import quote, urlencode, urljoin, urlsplit
from urllib.robotparser import RobotFileParser

PORT = 8000
SEARCH_URL = "https://api.tavily.com/search"
BOT = "PhotoPriceFinder"
AGENT = f"Mozilla/5.0 (compatible; {BOT}/1.0)"

# 검색 화면에서 상품을 바로 읽을 수 있는 국내 사이트: (이름, 검색 주소, 상품 주소 모양, 중고 여부)
SHOPS = [
    ("KREAM", "https://kream.co.kr/search?keyword=", r"/products/\d+$", False),
    ("웍스아웃", "https://www.worksout.co.kr/search/result?searchKeyword=", r"/products/\d+$", False),
    ("번개장터", "https://m.bunjang.co.kr/search/products?q=", r"/products/\d+$", True),
    ("후루츠패밀리", "https://fruitsfamily.com/search/", r"/product/\w+", True),
]

# ---------- 가격 읽기 ----------
SIGNS = {"$": "USD", "US$": "USD", "HK$": "HKD", "NT$": "TWD", "A$": "AUD", "C$": "CAD", "S$": "SGD", "元": "CNY", "위안": "CNY", "€": "EUR", "£": "GBP", "¥": "JPY", "￥": "JPY", "₩": "KRW", "￦": "KRW",
         "원": "KRW", "엔": "JPY", "円": "JPY", "달러": "USD", "유로": "EUR", "파운드": "GBP"}
CODES = "KRW|USD|EUR|GBP|JPY|CNY|HKD|TWD|AUD|CAD|CHF|SGD|NZD|SEK|DKK|NOK|THB"
MONEY = re.compile(rf"(?:((?:US|HK|NT|[ACS])\$|[$€£¥￥₩￦]|{CODES})\s?)?(\d[\d.,]*\d|\d)(?:\s?(원|엔|円|元|위안|달러|유로|파운드|€|£|{CODES}))?")


def amount(text: str, currency: str = "") -> float:
    """'345.00'은 345, '34,500'은 34500, '1.234,56'은 1234.56으로 읽는다. 소수점과 쉼표를 헷갈리면 100배가 된다."""
    s = re.sub(r"[^\d.,]", "", str(text)).strip(".,")
    if not s:
        return 0
    last = max(s.rfind("."), s.rfind(","))
    if last >= 0 and len(s) - last - 1 in (1, 2) and currency not in ("KRW", "JPY"):
        s = re.sub(r"[.,]", "", s[:last]) + "." + s[last + 1:]
    elif last >= 0 and len(s) - last - 1 in (1, 2) and s[last] == "." and s.count(".") == 1:
        s = s.replace(",", "")  # 460000.00원처럼 원화에 붙은 소수점
    else:
        s = re.sub(r"[.,]", "", s)
    return float(s)


def prices(text: str) -> list[tuple[float, str]]:
    """글에서 통화 표시가 붙은 가격을 순서대로 찾는다."""
    found = []
    for before, number, after in MONEY.findall(text):
        sign = before or after
        if sign:
            currency = SIGNS.get(sign, sign)
            value = amount(number, currency)
            if value >= (1000 if currency == "KRW" else 1):
                found.append((value, currency))
    return found


def sale(text: str) -> tuple[float, str]:
    """목록에 정가와 할인가가 함께 있으면 할인가를 고른다."""
    found = prices(re.sub(r"\([^)]*\)", " ", text))
    if not found:
        return 0, ""
    if re.search(r"\d\s?%", text) and len(found) > 1 and found[0][1] == found[1][1]:
        return min(found[:2])
    return found[0]


# ---------- 다른 사이트 읽기 ----------
def public(host: str) -> bool:
    """내부 네트워크 주소는 읽지 않는다."""
    try:
        return all(ipaddress.ip_address(a[4][0].split("%")[0]).is_global for a in socket.getaddrinfo(host, 443))
    except (OSError, ValueError):
        return False


def safe(url: str) -> bool:
    try:
        u = urlsplit(url)
        return u.scheme == "https" and u.port in (None, 443) and not u.username and public(u.hostname or "")
    except ValueError:
        return False


class Redirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if newurl.startswith("http://"):
            newurl = "https://" + newurl[7:]
        if not safe(newurl):
            raise urllib.error.URLError("blocked")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


OPENER = urllib.request.build_opener(Redirect)


def get(url: str, limit: int, accept: str = "text/html,*/*;q=0.8"):
    """(상태 코드, 최종 주소, 종류, 내용)을 돌려준다. 연결이 안 되면 상태 코드는 0이다."""
    url = quote(url, safe=":/?#[]@!$&'()*+,;=%~")
    if not safe(url):
        return 0, url, "", b""
    request = urllib.request.Request(url, headers={
        "User-Agent": AGENT, "Accept": accept, "Accept-Language": "ko-KR,ko;q=0.9,en;q=0.6", "Accept-Encoding": "gzip"})
    try:
        with OPENER.open(request, timeout=12) as r:
            body = r.read(limit)
            if r.headers.get("Content-Encoding") == "gzip":
                try:
                    body = gzip.decompress(body)[:limit * 4]
                except (OSError, EOFError):
                    return 0, url, "", b""
            return r.status, r.url, r.headers.get("Content-Type", ""), body
    except urllib.error.HTTPError as e:
        return e.code, url, "", b""
    except (urllib.error.URLError, OSError, ValueError):
        return 0, url, "", b""


CACHE: dict[str, tuple[float, object]] = {}
ROBOTS: dict[str, RobotFileParser | None] = {}


def remember(key: str, make, seconds: int = 600):
    now = time.time()
    if key in CACHE and now - CACHE[key][0] < seconds:
        return CACHE[key][1]
    value = make()
    if len(CACHE) > 400:
        CACHE.clear()
    CACHE[key] = (now, value)
    return value


def allowed(url: str) -> bool:
    """사이트가 robots.txt로 막은 주소인지 본다. 규칙 파일이 없으면 막지 않은 것으로 본다."""
    host = urlsplit(url).netloc
    if host not in ROBOTS:
        status, _, _, body = get(f"https://{host}/robots.txt", 500_000)
        rules = RobotFileParser()
        rules.parse(body.decode("utf-8", "replace").splitlines() if status == 200 else [])
        ROBOTS[host] = rules if status else None
    rules = ROBOTS[host]
    return bool(rules and rules.can_fetch(BOT, url))


def text_of(kind: str, body: bytes) -> str:
    found = re.search(r"charset=[\"']?([\w-]+)", kind + body[:2000].decode("ascii", "ignore"), re.I)
    try:
        return body.decode(found[1] if found else "utf-8", "replace")
    except LookupError:
        return body.decode("utf-8", "replace")


class Reader(HTMLParser):
    """페이지에서 메타 정보, 상품 정보(JSON-LD), 링크마다 붙은 글과 사진, 보이는 글을 모은다."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.meta, self.links, self.text, self.data, self.title = {}, [], [], [], ""
        self.stack, self.skip, self.where = [], 0, ""

    def handle_starttag(self, tag, attrs):
        a = {k: v or "" for k, v in attrs}
        if tag == "meta":
            name = (a.get("property") or a.get("name") or a.get("itemprop") or "").lower()
            if name and a.get("content") and name not in self.meta:
                self.meta[name] = a["content"].strip()
        elif tag == "a" and a.get("href"):
            self.stack.append({"href": a["href"], "text": [], "image": "", "alt": ""})
        elif tag == "img" and self.stack:
            link = self.stack[-1]
            source = a.get("src") or a.get("data-src") or (a.get("srcset") or "").split(" ")[0]
            if source and not source.startswith("data:") and not link["image"]:
                link["image"] = source
            link["alt"] = link["alt"] or a.get("alt", "")
        elif tag in ("script", "style", "noscript"):
            self.skip += 1
            self.where = "ld" if a.get("type") == "application/ld+json" else ""
        elif tag == "title":
            self.where = "title"

    def handle_endtag(self, tag):
        if tag == "a" and self.stack:
            self.links.append(self.stack.pop())
        elif tag in ("script", "style", "noscript"):
            self.skip, self.where = max(0, self.skip - 1), ""
        elif tag == "title":
            self.where = ""

    def handle_data(self, data):
        if self.where == "ld":
            self.data.append(data)
        elif self.where == "title":
            self.title += data
        elif not self.skip and data.strip():
            self.text.append(data.strip())
            if self.stack:
                self.stack[-1]["text"].append(data.strip())


def product_data(blocks: list[str]) -> dict:
    """JSON-LD에서 상품 하나를 찾는다."""
    def walk(node):
        if isinstance(node, list):
            for x in node:
                yield from walk(x)
        elif isinstance(node, dict):
            kind = node.get("@type")
            if kind in ("Product", "ProductGroup") or isinstance(kind, list) and "Product" in kind:
                yield node
            for x in node.values():
                if isinstance(x, (dict, list)):
                    yield from walk(x)
    for block in blocks:
        try:
            for product in walk(json.loads(block)):
                return product
        except ValueError:
            continue
    return {}


def first(value):
    while isinstance(value, list):
        value = value[0] if value else None
    return value


def read_page(url: str) -> dict:
    """상품 페이지를 읽는다. state: ok 열림, dead 없는 페이지, skip 읽지 않음(사이트가 막음), fail 확인 못 함"""
    if not allowed(url):
        return {"url": url, "state": "skip"}
    status, final, kind, body = get(url, 3_000_000)
    if status in (404, 410):
        return {"url": url, "state": "dead"}
    if status != 200 or "html" not in kind:
        return {"url": url, "state": "fail"}
    if len(urlsplit(final).path) < 2 < len(urlsplit(url).path):
        return {"url": url, "state": "dead"}  # 상품이 사라지면 첫 화면으로 보내는 사이트
    page = Reader()
    try:
        page.feed(text_of(kind, body))
    except (AssertionError, ValueError):
        pass
    meta, data = page.meta, product_data(page.data)
    title = str(data.get("name") or meta.get("og:title") or page.title).strip()
    if re.search(r"404|찾을 수 없|존재하지 않|삭제된|not found|판매.{0,4}종료된 상품", title, re.I):
        return {"url": url, "state": "dead"}
    offer = first(data.get("offers")) or {}
    offer = first(offer.get("offers")) or offer
    currency = str(offer.get("priceCurrency") or meta.get("product:price:currency") or meta.get("og:price:currency") or "").upper()
    price = amount(offer.get("price") or offer.get("lowPrice") or meta.get("product:sale_price:amount")
                   or meta.get("product:price:amount") or meta.get("og:price:amount") or "", currency)
    text = re.sub(r"\s+", " ", " ".join(page.text))
    head = re.split(r"\s[|\-–]\s|\s{2,}", title)[0][:40]
    at = max(text.lower().find(head.lower()), 0) if head else 0
    near = text[at:at + 1500]
    if not price:
        price, currency = sale(near[:350])
    stock = f"{offer.get('availability', '')} {meta.get('product:availability', '')} {meta.get('og:availability', '')}".lower()
    gone = bool(re.search(r"outofstock|out of stock|soldout|oos|discontinued", stock)) or (
        not re.search(r"in ?stock", stock) and bool(re.search(r"품절|sold ?out|판매완료", near[:700], re.I)) and not re.search(r"구매하기|바로 ?구매|buy now", text, re.I))
    image = first(data.get("image")) or meta.get("og:image") or ""
    image = image.get("url", "") if isinstance(image, dict) else str(image)
    about = str(meta.get("og:description") or data.get("description") or "")[:300]
    return {"url": url, "final": final, "state": "ok", "title": html.unescape(title)[:160], "price": price, "currency": currency or "KRW",
            "image": urljoin(final, image) if image else "", "sku": str(data.get("sku") or data.get("mpn") or "")[:40],
            "soldout": gone, "text": f"{about} {near}"[:1800]}


def read_shop(shop, query: str) -> dict:
    """쇼핑몰 검색 화면에서 상품을 읽는다."""
    name, address, shape, used = shop
    url = address + quote(query)
    if not allowed(url):
        return {"store": name, "state": "skip", "items": []}
    status, final, kind, body = get(url, 4_000_000)
    if status != 200:
        return {"store": name, "state": f"fail {status}", "items": []}
    page = Reader()
    try:
        page.feed(text_of(kind, body))
    except (AssertionError, ValueError):
        pass
    items, seen = [], set()
    for link in page.links:
        target = urljoin(final, link["href"]).split("?")[0].split("#")[0]
        if not re.search(shape, target) or urlsplit(target).netloc != urlsplit(final).netloc or target in seen:
            continue
        words = re.sub(r"\s+", " ", " ".join(link["text"]))
        alt = re.sub(r"[_\s]*(상품)?[_\s]*(이미지|image)$", "", link["alt"]).strip()
        label = alt if len(alt) > 4 else re.sub(r"(관심|리뷰|거래)\s[\d,.만]+|[\d,]+원|\d+%|빠른배송.*", " ", words)
        if len(label.strip()) < 3:
            continue
        price, currency = sale(words)
        seen.add(target)
        items.append({"title": re.sub(r"\s+", " ", label).strip()[:160], "url": target, "price": price, "currency": currency or "KRW",
                      "image": urljoin(final, link["image"]) if link["image"] else "", "store": name, "used": used,
                      "soldout": bool(re.search(r"품절|sold ?out|판매완료|\bsold\b", words, re.I))})
    return {"store": name, "state": "ok", "items": items[:24]}


def shops(queries: list[str]) -> dict:
    """사이트마다 검색어를 차례로 넣어 보고, 상품이 나온 결과를 모은다."""
    def one(shop):
        found, state = {}, "ok"
        for query in queries[:4]:
            result = remember(f"shop {shop[0]} {query}", lambda: careful(lambda: read_shop(shop, query), {"store": shop[0], "state": "fail", "items": []}))
            state = result["state"]
            for item in result["items"]:
                found.setdefault(item["url"], item)
            if len(found) >= 30 or state != "ok":
                break
        return {"store": shop[0], "state": state, "items": list(found.values())[:30]}
    with ThreadPoolExecutor(len(SHOPS)) as pool:
        return {"shops": list(pool.map(one, SHOPS))}


def alike(ids: list[str]) -> dict:
    """크림이 상품 사진으로 찾은 유사 상품을 읽는다. 이름이 아니라 생김새가 닮은 제품을 찾을 때 쓴다."""
    def one(pid):
        shop = ("KREAM", "https://kream.co.kr/products/image-search/", r"/products/\d+$", False)
        items = remember("like " + pid, lambda: careful(lambda: read_shop(shop, pid), {"items": []}))["items"]
        for item in items:  # 품번과 영문 이름이 앞에 붙어 나와서 한글 이름만 남긴다
            korean = re.search(r"(?:\(W\)\s)?[가-힣].*$", item["title"])
            item["title"] = korean.group(0) if korean else item["title"]
        return items
    with ThreadPoolExecutor(2) as pool:
        return {"items": [x for found in pool.map(one, [i for i in ids if re.fullmatch(r"\d{1,9}", i)][:2]) for x in found]}


def exchange() -> dict:
    """외화 1단위가 몇 원인지 받아 온다. 하루에 한 번 바뀌는 값이라 한 시간 동안 기억해 둔다."""
    data = call("https://open.er-api.com/v6/latest/USD", 15)
    won = data["rates"]["KRW"]
    day = time.strftime("%Y-%m-%d", time.gmtime(data.get("time_last_update_unix", time.time()) + 9 * 3600))
    return {"date": day, **{code: won / value for code, value in data["rates"].items() if value and code != "KRW"}}


def careful(make, fallback):
    """페이지 하나가 이상해도 나머지 결과는 살린다."""
    try:
        return make()
    except Exception:  # 사이트마다 페이지 모양이 달라 어떤 오류가 날지 미리 알 수 없다
        return fallback


def pages(urls: list[str]) -> dict:
    with ThreadPoolExecutor(8) as pool:
        return {"pages": list(pool.map(lambda u: remember("page " + u, lambda: careful(lambda: read_page(u), {"url": u, "state": "fail"})), urls[:40]))}


def search(key: str, body: dict) -> tuple[int, dict]:
    """Tavily에 검색을 부탁하고 (상태 코드, 결과)를 돌려준다. 키가 없으면 키 없는 무료 방식을 쓴다."""
    data = {"query": str(body.get("query", ""))[:350], "max_results": 10, "include_images": True}
    if body.get("include_raw_content") is True:
        data["include_raw_content"] = True  # 후기 본문에서 실측과 원단을 찾을 때만 쓴다
    if isinstance(body.get("include_domains"), list):
        data["include_domains"] = [d for d in body["include_domains"] if isinstance(d, str)][:20]
    access = {"Authorization": f"Bearer {key}"} if key else {"X-Tavily-Access-Mode": "keyless"}
    request = urllib.request.Request(SEARCH_URL, json.dumps(data).encode(), {
        "Content-Type": "application/json", "User-Agent": AGENT, **access})
    try:
        with urllib.request.urlopen(request, timeout=40) as response:
            return 200, {"results": json.load(response).get("results", [])}
    except urllib.error.HTTPError as e:
        return e.code, {"error": "search"}
    except (urllib.error.URLError, OSError, ValueError):
        return 502, {"error": "network"}


# ---------- 구글 렌즈 ----------
LENS = "https://serpapi.com"


def call(request, timeout: int = 60) -> dict:
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return json.load(response)


def thumbnail(url: str):
    """렌즈 결과에 딸린 작은 사진. 구글과 SerpApi 주소만 받는다."""
    if not re.match(r"https://(encrypted-tbn\d\.gstatic\.com|serpapi\.com)/", url or ""):
        return None
    status, _, kind, body = get(url, 300_000, "image/jpeg,image/png,image/webp")
    if status != 200 or not re.match(r"image/(jpeg|png|webp)", kind):
        return None
    return {"type": kind.split(";")[0], "data": base64.b64encode(body).decode()}


def lens(key: str, body: dict) -> tuple[int, dict]:
    """같은 사진이 실린 페이지를 먼저 찾고, 상품이 적으면 닮은 사진까지 찾는다. 사진 한 장에 검색 1~2회를 쓴다."""
    try:
        if body.get("check"):
            left = call(f"{LENS}/account.json?" + urlencode({"api_key": key}), 20).get("total_searches_left", 0)
            return 200, {"left": left}
        photo = base64.b64decode(str(body.get("image", "")), validate=True)
        if not photo or len(photo) > 490_000:
            return 413, {"error": "size"}
        mark = uuid.uuid4().hex
        form = (f'--{mark}\r\nContent-Disposition: form-data; name="api_key"\r\n\r\n{key}\r\n'
                f'--{mark}\r\nContent-Disposition: form-data; name="image"; filename="photo.jpg"\r\n'
                f"Content-Type: image/jpeg\r\n\r\n").encode() + photo + f"\r\n--{mark}--\r\n".encode()
        image = call(urllib.request.Request(f"{LENS}/image", form, {"Content-Type": f"multipart/form-data; boundary={mark}"})).get("image_id")
        if not image:
            return 502, {"error": "upload"}
        items, seen = [], set()
        for kind in ("exact_matches", "visual_matches"):
            query = urlencode({"engine": "google_lens", "type": kind, "image_id": image, "country": "kr", "hl": "ko", "api_key": key})
            try:
                found = call(f"{LENS}/search.json?{query}").get(kind) or []
            except urllib.error.HTTPError:
                if not items and kind == "visual_matches":
                    raise
                continue
            for m in found[:30]:
                url = str(m.get("link") or "")
                if not url.startswith("https://") or url in seen:
                    continue
                seen.add(url)
                cost = m.get("price") if isinstance(m.get("price"), dict) else {"value": m.get("price")}
                value, currency = sale(str(cost.get("value") or ""))
                items.append({"title": str(m.get("title") or "")[:200], "store": str(m.get("source") or "")[:60], "url": url,
                              "price": value, "currency": currency or "KRW", "exact": kind == "exact_matches",
                              "soldout": m.get("in_stock") is False, "thumb": str(m.get("thumbnail") or "")})
            if sum(bool(re.search(r"/(products?|goods|item)", i["url"], re.I)) for i in items) >= 4:
                break  # 같은 사진이 실린 상품이 충분하면 검색 횟수를 아낀다
        with ThreadPoolExecutor(8) as pool:
            for item, picture in zip(items, pool.map(lambda i: thumbnail(i["thumb"]), items[:24])):
                item["image"] = picture
        return 200, {"items": items[:40]}
    except urllib.error.HTTPError as e:
        return e.code, {"error": "lens"}  # 오류 주소에 키가 들어 있어 내용은 돌려주지 않는다
    except (urllib.error.URLError, OSError, ValueError):
        return 502, {"error": "network"}


# ---------- 화면과 주고받기 ----------
class Handler(SimpleHTTPRequestHandler):
    def local(self) -> bool:
        """다른 웹사이트가 이 프로그램을 몰래 부르지 못하게 한다."""
        host = (self.headers.get("Host") or "").rsplit(":", 1)[0]
        origin = self.headers.get("Origin")
        return host in ("localhost", "127.0.0.1") and (not origin or urlsplit(origin).netloc == self.headers.get("Host"))

    def do_GET(self):
        if self.local():
            super().do_GET()
        else:
            self.send_error(403)

    def do_POST(self):
        length = int(self.headers.get("Content-Length") or 0)
        if not self.local() or "json" not in (self.headers.get("Content-Type") or "") or length > (900_000 if self.path == "/lens" else 40_000):
            return self.reply(403, {"error": "blocked"})
        try:
            body = json.loads(self.rfile.read(length))
        except ValueError:
            return self.reply(400, {"error": "bad_json"})
        body = body if isinstance(body, dict) else {}
        strings = lambda name: [x for x in body.get(name) or [] if isinstance(x, str) and x.strip()]
        if self.path == "/api":
            key = (self.headers.get("X-Search-Key") or "").strip()
            return self.reply(*search(key if key.isascii() else "", body))
        if self.path == "/lens":
            key = (self.headers.get("X-Lens-Key") or "").strip()
            return self.reply(*lens(key, body)) if key and key.isascii() else self.reply(401, {"error": "no_key"})
        if self.path == "/shop" and strings("alike"):
            return self.reply(200, alike(strings("alike")))
        if self.path == "/shop":
            return self.reply(200, shops(strings("queries")))
        if self.path == "/fx":
            found = careful(lambda: remember("fx", exchange, 3600), None)
            return self.reply(200, found) if found else self.reply(502, {"error": "network"})
        if self.path == "/page":
            return self.reply(200, pages(strings("urls")))
        if self.path == "/img":
            return self.picture(str(body.get("url", "")))
        self.reply(404, {"error": "not_found"})

    def picture(self, url: str):
        status, _, kind, data = remember("img " + url, lambda: get(url, 8_000_000, "image/jpeg,image/png,image/webp") if allowed(url) else (0, "", "", b""))
        if status != 200 or not kind.startswith("image/"):
            return self.reply(404, {"error": "no_image"})
        self.send(200, kind, data)

    def reply(self, status: int, data: dict):
        self.send(status, "application/json; charset=utf-8", json.dumps(data, ensure_ascii=False).encode())

    def send(self, status: int, kind: str, payload: bytes):
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(payload)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")  # 새 버전을 받았는데 옛 화면이 뜨지 않게 한다
        super().end_headers()

    def log_message(self, *args):
        pass


def main():
    ThreadingHTTPServer.allow_reuse_address = sys.platform != "win32"  # 윈도우에서 옛 창과 같은 포트를 겹쳐 쓰지 않게 한다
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
    print(f"실행 중이에요: {url}\n끝내려면 이 창에서 Ctrl+C를 누르세요.", flush=True)
    if "--no-browser" not in sys.argv:
        threading.Timer(0.5, webbrowser.open, [url]).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n끝냈어요.")


if __name__ == "__main__":
    main()
