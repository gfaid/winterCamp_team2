"""파일 검증 → Pandas 정리 → 비식별 처리 → 분석 → 중복 제거 → 저장. 업로드와 수집 API가 함께 쓴다."""
from __future__ import annotations

import io
import re
import zipfile
from datetime import date

import pandas as pd
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from . import nlp
from .config import settings
from .db import Product, Review, Traffic, new_id

REQUIRED = {"reviews": ["product", "content", "date"], "traffic": ["product", "date", "views"], "products": ["name", "brand"]}
OPTIONAL = {"reviews": ["rating", "brand", "option", "author", "channel", "likes", "kind"], "traffic": ["hour", "orders"],
            "products": ["maker", "category", "channels", "price", "url", "kind"]}
DATE = re.compile(r"^(\d{4})\s?[-./년]\s?(\d{1,2})\s?[-./월]\s?(\d{1,2})\s?일?(?:[ T.]*(오전|오후)?\s?(\d{1,2})[:시]\s?(\d{0,2}))?")


def key(name: str) -> str:
    return re.sub(r"\s+", "", name).lower()[:120]


def read_file(name: str, raw: bytes) -> pd.DataFrame:
    ext = name.rsplit(".", 1)[-1].lower()
    if ext not in ("csv", "xlsx"):
        raise HTTPException(400, "CSV 또는 XLSX 파일만 올릴 수 있습니다.")
    if not raw or len(raw) > settings.max_bytes:
        raise HTTPException(400, "파일이 비어 있거나 15MB를 넘습니다.")
    try:
        if ext == "xlsx":
            with zipfile.ZipFile(io.BytesIO(raw)) as z:  # 압축 폭탄 방지
                if sum(i.file_size for i in z.infolist()) > 300 * 1024 * 1024:
                    raise HTTPException(400, "파일의 압축을 풀었을 때 크기가 너무 큽니다.")
            df = pd.read_excel(io.BytesIO(raw), dtype=object, nrows=settings.max_rows + 1)
        else:
            try:
                text = raw.decode("utf-8-sig")
            except UnicodeDecodeError:
                text = raw.decode("cp949")
            df = pd.read_csv(io.StringIO(text), dtype=str, keep_default_na=False, nrows=settings.max_rows + 1)
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(400, "파일 내용을 읽지 못했습니다. 첫 행에 열 이름이 있는지 확인해 주세요.")
    if len(df) > settings.max_rows:
        raise HTTPException(400, f"한 번에 {settings.max_rows:,}행까지 올릴 수 있습니다.")
    df.columns = [str(c).strip() for c in df.columns]
    return df.astype(object).where(df.notna(), "")


def rename(df: pd.DataFrame, kind: str, mapping: dict) -> pd.DataFrame:
    out = pd.DataFrame(index=df.index)
    for f in REQUIRED[kind] + OPTIONAL[kind]:
        col = mapping.get(f)
        if col and col not in df.columns:
            raise HTTPException(400, f"'{str(col)[:40]}' 열이 파일에 없습니다.")
        if not col and f in REQUIRED[kind]:
            raise HTTPException(400, "필수 열이 연결되지 않았습니다.")
        out[f] = df[col].map(lambda v: str(v).strip()) if col else ""
    return out


def parse_date(v: str) -> tuple[date, int | None] | None:
    m = DATE.match(v) or re.match(r"^(\d{4})(\d{2})(\d{2})()()()$", v)
    if not m:
        return None
    try:
        d = date(int(m[1]), int(m[2]), int(m[3]))
    except ValueError:
        return None
    if d.year < 2000:
        return None
    h = int(m[5]) if m[5] else None
    if h is not None:
        h += 12 if m[4] == "오후" and h < 12 else -12 if m[4] == "오전" and h == 12 else 0
        h = h if h <= 23 else None
        if h == 0 and re.search(r" 00:00:00$", v):  # 엑셀 날짜 전용 셀
            h = None
    return d, h


def number(v: str) -> float | None:
    s = re.sub(r"[, 원점건회개]", "", v)
    try:
        x = float(s)
        return x if abs(x) < 1e12 else None  # nan, inf 제외
    except ValueError:
        return None


def is_own(v: str, default: bool) -> bool:
    return default if not v else not re.search(r"경쟁|타사|comp", v, re.I)


class Importer:
    def __init__(self, db: Session, company_id: str, own: bool, source: str):
        self.db, self.cid, self.own, self.source = db, company_id, own, source[:200]
        self.products = {p.name_key: p.id for p in db.scalars(select(Product).where(Product.company_id == company_id))}
        self.res = {"total": 0, "added": 0, "dup": 0, "errors": [], "error_count": 0, "created": [], "masked": 0}

    def fail(self, i, why: str) -> None:
        self.res["error_count"] += 1
        if len(self.res["errors"]) < 200:
            self.res["errors"].append({"row": int(i) + 2, "why": why})

    def product(self, name: str, brand: str = "", kind: str = "") -> str:
        k = key(name)
        if k not in self.products:
            p = Product(id=new_id(), company_id=self.cid, name=name[:120], name_key=k, brand=brand[:80] or "브랜드 미입력", own=is_own(kind, self.own))
            self.db.add(p)
            self.db.flush()
            self.products[k] = p.id
            self.res["created"].append(p.name)
        return self.products[k]

    def _insert(self, model, rows: list[dict]) -> None:
        for i in range(0, len(rows), 1000):
            r = self.db.execute(insert(model).values(rows[i:i + 1000]).on_conflict_do_nothing().returning(model.id))
            n = len(r.all())
            self.res["added"] += n
            self.res["dup"] += len(rows[i:i + 1000]) - n

    def reviews(self, df: pd.DataFrame) -> dict:
        self.res["total"], rows = len(df), []
        for i, r in enumerate(df.to_dict("records")):
            d = parse_date(r["date"])
            if not r["product"]:
                self.fail(i, "제품명이 비어 있음"); continue
            if not r["content"]:
                self.fail(i, "리뷰 내용이 비어 있음"); continue
            if not d:
                self.fail(i, f"작성일을 읽을 수 없음: {r['date'][:20] or '빈 값'}"); continue
            stars = r["rating"].count("★")
            rating = stars or number(r["rating"].split("/")[0]) if r["rating"] else None
            if r["rating"] and (rating is None or not 1 <= rating <= 5):
                self.fail(i, f"별점은 1~5여야 함: {r['rating'][:10]}"); continue
            raw = r["content"].replace("\x00", "")
            content = nlp.mask_pii(raw)[:4000]
            self.res["masked"] += content != raw[:4000]
            pid, author = self.product(r["product"], r["brand"], r["kind"]), nlp.hash_author(r["author"], settings.secret + self.cid)
            rows.append(dict(id=new_id(), company_id=self.cid, product_id=pid, date=d[0], hour=d[1], content=content, rating=rating,
                             option=r["option"][:100], author=author, channel=r["channel"][:60], likes=max(0, min(int(number(r["likes"]) or 0), 10**9)),
                             source=self.source, dup_key=nlp.dup_key(pid, author, d[0].isoformat(), content), analysis=nlp.analyze(content, rating)))
        self._insert(Review, rows)
        return self.res

    def traffic(self, df: pd.DataFrame) -> dict:
        self.res["total"], rows = len(df), []
        for i, r in enumerate(df.to_dict("records")):
            d, views, orders = parse_date(r["date"]), number(r["views"]), number(r["orders"])
            if not r["product"]:
                self.fail(i, "제품명이 비어 있음"); continue
            if not d:
                self.fail(i, "날짜를 읽을 수 없음"); continue
            if views is None or not 0 <= views < 2**31:
                self.fail(i, "조회수가 숫자가 아님"); continue
            if orders is not None and not 0 <= orders <= views:
                self.fail(i, "구매 건수가 조회수보다 많거나 음수임"); continue
            hour = number(r["hour"].replace("시", "")) if r["hour"] else d[1]
            if r["hour"] and (hour is None or not 0 <= hour <= 23):
                self.fail(i, "시간은 0~23이어야 함"); continue
            rows.append(dict(company_id=self.cid, product_id=self.product(r["product"]), date=d[0], slot=-1 if hour is None else int(hour),
                             views=int(views), orders=None if orders is None else int(orders)))
        self._insert(Traffic, rows)
        return self.res

    def catalog(self, df: pd.DataFrame) -> dict:
        self.res["total"] = len(df)
        for i, r in enumerate(df.to_dict("records")):
            if not r["name"] or not r["brand"]:
                self.fail(i, "제품명 또는 브랜드명이 비어 있음"); continue
            k = key(r["name"])
            if k in self.products:
                self.res["dup"] += 1; continue
            p = Product(id=new_id(), company_id=self.cid, name=r["name"][:120], name_key=k, brand=r["brand"][:80], maker=r["maker"][:80], category=r["category"][:60],
                        channels=[c.strip()[:60] for c in re.split(r"[;,|]", r["channels"]) if c.strip()][:20], price=number(r["price"]),
                        url=r["url"][:500] if re.match(r"https?://", r["url"]) else "", own=is_own(r["kind"], self.own))
            self.db.add(p)
            self.products[k] = p.id
            self.res["added"] += 1
        self.db.flush()
        return self.res
