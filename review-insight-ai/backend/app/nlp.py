"""한국어 리뷰 분석 엔진. frontend/src/engine.js 와 같은 사전·같은 알고리즘을 쓴다.

사전(shared/lexicon.json)만 고치면 웹과 서버 결과가 함께 바뀐다.
tests/test_parity.py 가 두 구현의 결과가 같은지 확인한다.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import math
import os
import re
from pathlib import Path

_path = os.getenv("LEXICON_PATH") or Path(__file__).resolve().parents[2] / "shared" / "lexicon.json"
LEX = json.loads(Path(_path).read_text(encoding="utf-8"))
ASPECTS = LEX["aspects"]
WISH_RE = re.compile(LEX["wishPattern"])
SPLIT_RE = re.compile(LEX["splitPattern"])
NEG_AFTER = re.compile(LEX["negAfter"])
NEG_BEFORE = re.compile(LEX["negBefore"])
STOP = set(LEX["stop"])
PATTERNS = sorted(
    ((m, c, i) for i, c in enumerate(LEX["concepts"]) for m in c["m"]), key=lambda x: (-len(x[0]), x[2])
)
JOSA = re.compile(r"(으로|에서|에게|까지|부터|처럼|이나|이랑|하고|은|는|이|가|을|를|도|의|에|로|와|과|랑|만)$")
VERBISH = re.compile(
    r"(요|다|니|서|면|고|게|지|데|은|한|던|며|네|해|려|듯|기|있|없|같|았|었|했|됐|아|어|습|워|운|할|될|된|인)$"
)


def _round(x: float) -> int:
    return math.floor(x + 0.5)  # JS Math.round 와 같은 방식


def _sign(x: float) -> int:
    return (x > 0) - (x < 0)


def split(text: str) -> list[str]:
    text = SPLIT_RE.sub("\\1\u0001", re.sub(r"\s+", " ", text))
    return [s for s in (p.strip() for p in re.split(r"[\u0001.!?\n~]+", text)) if len(s) > 1]


def _clause(text: str) -> dict:
    if WISH_RE.search(text):
        w = next((w for w in LEX["wishes"] if any(m in text for m in w["m"])), None)
        return {"t": text, "p": 0, "k": [], "as": [], "w": w["k"] if w else "기타 요청", "_s": 0}
    masked, hits = text, []
    for m, c, _ in PATTERNS:
        at = masked.find(m)
        if at < 0:
            continue
        masked = masked[:at] + "\u0002" * len(m) + masked[at + len(m):]
        p, k = c["p"], c["k"]
        if (m != "별로" and NEG_AFTER.search(text[at + len(m):])) or (c["p"] > 0 and NEG_BEFORE.search(text[:at])):
            p = -p
            k = c.get("flip") or (("전반 만족" if p > 0 else "전반 불만") if c.get("general") else None)
        if any(h[0] is c for h in hits):
            continue
        hits.append((c, p, k))
    by_word = [a["id"] for a in ASPECTS if any(w in text for w in a["words"])]
    aspects: dict[str, int] = {}
    for c, p, _k in hits:
        for a in [c["a"]] if c["a"] else by_word:
            aspects[a] = aspects.get(a, 0) + p
    total = sum(p * (0.7 if c.get("general") else 1) for c, p, _k in hits)
    return {
        "t": text,
        "p": _sign(_round(total * 10)),
        "k": list(dict.fromkeys(k for *_x, k in hits if k)),
        "as": [[a, _sign(v)] for a, v in aspects.items() if v],
        "_s": total,
    }


def nouns(text: str) -> list[str]:
    out: dict[str, None] = {}
    for w in re.split(r"[^가-힣A-Za-z0-9]+", text):
        if len(w) < 2:
            continue
        for _ in range(2):
            if len(w) > 2:
                w = JOSA.sub("", w, count=1)
        if not 2 <= len(w) <= 6 or w in STOP or VERBISH.search(w) or re.fullmatch(r"\d+", w):
            continue
        out[w] = None
    return list(out)


def analyze(content: str, rating: float | None) -> dict:
    content = content or ""
    clauses = [_clause(s) for s in split(content)]
    scored = [c["_s"] for c in clauses if c["_s"]]
    total, absolute = sum(scored), sum(abs(s) for s in scored)
    text = total / (absolute + 0.5) if absolute else None
    star = (rating - 3) / 2 if rating is not None and 1 <= rating <= 5 else None
    if text is None:
        s = star if star is not None else 0
    else:
        s = text if star is None else 0.6 * text + 0.4 * star
    conflict = text is not None and star is not None and text * star < -0.15
    if text is None:
        conf = 0.4
    elif conflict:
        conf = 0.45
    else:
        conf = min(0.95, 0.6 + 0.1 * len(scored) + (0.1 if star is not None and text * star > 0 else 0))
    for c in clauses:
        c.pop("_s")
    label = "pos" if s > 0.15 else "neg" if s < -0.15 else "neu"
    return {"s": round(s, 3), "l": label, "conf": round(conf, 2), "x": conflict, "cl": clauses, "n": nouns(content)}


_PII = [
    (re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+", re.A), "[이메일]"),
    (re.compile(r"(?<!\d)\d{6}\s?-\s?[1-4]\d{6}(?!\d)"), "[식별번호]"),
    (re.compile(r"(?<!\d)(?:\d{4}[- ]){3}\d{4}(?!\d)"), "[카드번호]"),
    (re.compile(r"(?<!\d)01[016789][-. ]?\d{3,4}[-. ]?\d{4}(?!\d)"), "[전화번호]"),
    (re.compile(r"(?<!\d)0\d{1,2}[-. ]\d{3,4}[-. ]\d{4}(?!\d)"), "[전화번호]"),
]


def mask_pii(text: str) -> str:
    for rx, label in _PII:
        text = rx.sub(label, text)
    return text


def hash_author(raw: str, secret: str) -> str:
    raw = (raw or "").strip()
    return "U-" + hmac.new(secret.encode(), raw.encode(), hashlib.sha256).hexdigest()[:10] if raw else ""


def norm(text: str) -> str:
    return re.sub(r"[^가-힣a-z0-9]", "", (text or "").lower())


def dup_key(product_id: str, author: str, date: str, content: str) -> str:
    """작성자가 있으면 제품·작성자·내용, 없으면 제품·날짜·내용이 같을 때 중복으로 본다."""
    raw = "|".join([product_id, author or (date or "")[:10], norm(content)])
    return hashlib.sha256(raw.encode()).hexdigest()
