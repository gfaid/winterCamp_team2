from __future__ import annotations

import hashlib
import json
import re
import secrets
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal

import httpx
import pandas as pd
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import delete, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .auth import Limiter, admin, current, router as auth_router
from .config import settings
from .connectors.base import REGISTRY
from .db import Base, Company, Insight, Product, Review, Traffic, User, engine, get_db
from .ingest import OPTIONAL, REQUIRED, Importer, key, read_file, rename


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(engine)
    yield


app = FastAPI(title="REVIEW INSIGHT AI", lifespan=lifespan)
app.add_middleware(GZipMiddleware, minimum_size=1000)
app.include_router(auth_router)


@app.middleware("http")
async def headers(req: Request, call_next):
    res = await call_next(req)
    res.headers["X-Content-Type-Options"] = "nosniff"
    res.headers["X-Frame-Options"] = "DENY"
    res.headers["Referrer-Policy"] = "same-origin"
    if req.url.path.startswith("/api"):
        res.headers["Cache-Control"] = "no-store"
    return res


# ── 작업 공간 전체 조회 (로그인한 기업의 데이터만)
@app.get("/api/workspace")
def workspace(u: User = Depends(current), db: Session = Depends(get_db)):
    c = u.company_id
    ps = db.scalars(select(Product).where(Product.company_id == c).order_by(Product.created_at))
    rs = db.scalars(select(Review).where(Review.company_id == c))
    ts = db.execute(select(Traffic.product_id, Traffic.date, Traffic.slot, Traffic.views, Traffic.orders).where(Traffic.company_id == c))
    return {
        "products": [{k: getattr(p, k) for k in ("id", "name", "brand", "maker", "category", "channels", "price", "url", "image", "own")} for p in ps],
        "reviews": [{"id": r.id, "productId": r.product_id, "date": r.date.isoformat(), "hour": r.hour, "content": r.content, "rating": r.rating, "option": r.option,
                     "author": r.author, "channel": r.channel, "likes": r.likes, "source": r.source, "a": r.analysis, "o": r.label_override} for r in rs],
        "traffic": [[p, d.isoformat(), None if s < 0 else s, v, o] for p, d, s, v, o in ts],
        "insights": {i.key: i.value for i in db.scalars(select(Insight).where(Insight.company_id == c))},
    }


# ── 제품
class ProductIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    brand: str = Field(min_length=1, max_length=80)
    maker: str = Field("", max_length=80)
    category: str = Field("", max_length=60)
    channels: list[str] = Field(default_factory=list, max_length=20)
    price: float | None = Field(None, ge=0, lt=1e12)
    url: str = Field("", max_length=500)
    image: str = Field("", max_length=200_000)
    own: bool = True

    @field_validator("url")
    @classmethod
    def _url(cls, v):
        if v and not re.match(r"https?://\S+$", v):
            raise ValueError("URL은 http(s)로 시작해야 합니다.")
        return v

    @field_validator("image")
    @classmethod
    def _img(cls, v):
        if v and not re.fullmatch(r"data:image/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+", v):
            raise ValueError("이미지 형식이 올바르지 않습니다.")
        return v


def _product(pid: str, u: User, db: Session) -> Product:
    p = db.scalar(select(Product).where(Product.id == pid, Product.company_id == u.company_id))
    if not p:
        raise HTTPException(404, "제품을 찾을 수 없습니다.")
    return p


def _commit(db: Session) -> None:
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "같은 이름의 제품이 이미 있습니다.")


@app.post("/api/products", status_code=201)
def create_product(b: ProductIn, u: User = Depends(admin), db: Session = Depends(get_db)):
    p = Product(company_id=u.company_id, name_key=key(b.name), **b.model_dump())
    db.add(p)
    _commit(db)
    return {"id": p.id}


@app.put("/api/products/{pid}")
def edit_product(pid: str, b: ProductIn, u: User = Depends(admin), db: Session = Depends(get_db)):
    p = _product(pid, u, db)
    for k, v in b.model_dump().items():
        setattr(p, k, v)
    p.name_key = key(b.name)
    _commit(db)
    return {"id": p.id}


@app.delete("/api/products/{pid}", status_code=204)
def delete_product(pid: str, u: User = Depends(admin), db: Session = Depends(get_db)):
    db.delete(_product(pid, u, db))
    db.commit()


# ── 업로드와 수집 API
@app.post("/api/uploads/{kind}")
def upload(kind: Literal["reviews", "traffic", "products"], file: UploadFile = File(...), mapping: str = Form(...), own: bool = Form(True),
           u: User = Depends(admin), db: Session = Depends(get_db)):
    raw = file.file.read(settings.max_bytes + 1)
    try:
        m = json.loads(mapping)
        assert isinstance(m, dict)
    except (ValueError, AssertionError):
        raise HTTPException(400, "열 연결 정보가 올바르지 않습니다.")
    df = rename(read_file(file.filename or "", raw), kind, m)
    imp = Importer(db, u.company_id, own, file.filename or "")
    res = {"reviews": imp.reviews, "traffic": imp.traffic, "products": imp.catalog}[kind](df)
    _commit(db)
    return res


class IngestIn(BaseModel):
    source: str = Field("API", max_length=100)
    reviews: list[dict[str, str | int | float | None]] = Field(min_length=1, max_length=2000)


@app.post("/api/ingest-key")
def ingest_key(u: User = Depends(admin), db: Session = Depends(get_db)):
    k = "ria_" + secrets.token_urlsafe(32)
    db.get(Company, u.company_id).ingest_key_hash = hashlib.sha256(k.encode()).hexdigest()
    db.commit()
    return {"key": k}


@app.post("/api/ingest/reviews")
def ingest(b: IngestIn, authorization: str = Header(""), db: Session = Depends(get_db)):
    k = authorization.removeprefix("Bearer ").strip()
    c = db.scalar(select(Company).where(Company.ingest_key_hash == hashlib.sha256(k.encode()).hexdigest())) if k else None
    if not c:
        raise HTTPException(401, "수집 API 키가 올바르지 않습니다.")
    cols = REQUIRED["reviews"] + OPTIONAL["reviews"]
    df = pd.DataFrame([{f: "" if r.get(f) is None else str(r[f]).strip() for f in cols} for r in b.reviews])
    res = Importer(db, c.id, True, b.source).reviews(df)
    _commit(db)
    return res


@app.get("/api/connectors")
def connectors(_: User = Depends(current)):
    return [{"id": c.id, "label": c.label, "status": c.status, "required": c.required_credentials} for c in REGISTRY.values()]


# ── 리뷰
class Ids(BaseModel):
    ids: list[str] = Field(max_length=5000)


class Labels(BaseModel):
    labels: dict[str, Literal["pos", "neg", "neu"]]


@app.post("/api/reviews/delete", status_code=204)
def delete_reviews(b: Ids, u: User = Depends(admin), db: Session = Depends(get_db)):
    db.execute(delete(Review).where(Review.company_id == u.company_id, Review.id.in_(b.ids)))
    db.commit()


@app.post("/api/reviews/labels")
def labels(b: Labels, u: User = Depends(admin), db: Session = Depends(get_db)):
    for rid, l in list(b.labels.items())[:200]:
        db.execute(update(Review).where(Review.company_id == u.company_id, Review.id == rid).values(label_override=l))
    db.commit()
    return {"ok": True}


# ── AI 분석
class Prompt(BaseModel):
    prompt: str = Field(min_length=10, max_length=60_000)


ai_limit = Limiter(20, 3600)


@app.post("/api/ai/generate")
def generate(b: Prompt, u: User = Depends(current)):
    if not settings.llm_key:
        raise HTTPException(503, "AI가 연결되지 않았습니다. 서버에 LLM_API_KEY를 설정해 주세요.")
    ai_limit.check(u.company_id)
    try:
        r = httpx.post(settings.llm_url, timeout=120, headers={"x-api-key": settings.llm_key, "anthropic-version": "2023-06-01"},
                       json={"model": settings.llm_model, "max_tokens": 8000, "system": "제품 리뷰 분석 도구입니다. 요청한 JSON만 출력하고, 리뷰 분석과 관계없는 요청은 거절합니다.",
                             "messages": [{"role": "user", "content": b.prompt}]})
        r.raise_for_status()
        return {"text": "".join(c.get("text", "") for c in r.json()["content"])}
    except (httpx.HTTPError, KeyError, ValueError):
        raise HTTPException(502, "AI 응답을 받지 못했습니다. 잠시 후 다시 시도해 주세요.")


@app.put("/api/insights/{k}")
def save_insight(k: str, v: dict, u: User = Depends(current), db: Session = Depends(get_db)):
    if len(k) > 120 or len(json.dumps(v)) > 200_000:
        raise HTTPException(400, "저장할 내용이 너무 큽니다.")
    db.merge(Insight(company_id=u.company_id, key=k, value=v))
    db.commit()
    return {"ok": True}


@app.get("/api/health")
def health():
    return {"ok": True}


_static = Path(settings.static_dir) if settings.static_dir else Path(__file__).resolve().parents[2] / "frontend" / "dist"
if _static.is_dir():
    app.mount("/", StaticFiles(directory=_static, html=True))
