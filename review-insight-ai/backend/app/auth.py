"""로그인, 기업별 계정, 권한 확인."""
from __future__ import annotations

import hashlib
import hmac
import os
import threading
import time
from collections import defaultdict
from datetime import timedelta
from typing import Literal

import jwt
from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .config import settings
from .db import Company, User, get_db, now

router = APIRouter(prefix="/api")
COOKIE = "ria_session"


def hash_pw(pw: str) -> str:
    salt = os.urandom(16)
    return salt.hex() + "$" + hashlib.scrypt(pw.encode(), salt=salt, n=2**15, r=8, p=1, maxmem=2**26).hex()


def check_pw(pw: str, stored: str) -> bool:
    salt, h = stored.split("$")
    got = hashlib.scrypt(pw.encode(), salt=bytes.fromhex(salt), n=2**15, r=8, p=1, maxmem=2**26).hex()
    return hmac.compare_digest(got, h)


_DUMMY = hash_pw("timing-equalizer")


class Limiter:
    """단일 프로세스용 호출 제한. 서버를 여러 대로 늘리면 Redis 등 공유 저장소로 바꾼다."""

    def __init__(self, limit: int, seconds: int):
        self.limit, self.seconds, self.hits, self.lock = limit, seconds, defaultdict(list), threading.Lock()

    def check(self, key: str) -> None:
        with self.lock:
            t = time.time()
            self.hits[key] = [x for x in self.hits[key] if x > t - self.seconds]
            if len(self.hits[key]) >= self.limit:
                raise HTTPException(429, "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.")
            self.hits[key].append(t)


login_limit, signup_limit = Limiter(10, 300), Limiter(10, 3600)


class Login(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=200)


class Signup(Login):
    company: str = Field(min_length=1, max_length=80)
    name: str = Field(min_length=1, max_length=40)
    password: str = Field(min_length=10, max_length=200)


class Member(Login):
    name: str = Field(min_length=1, max_length=40)
    password: str = Field(min_length=10, max_length=200)
    role: Literal["admin", "member"] = "member"


class Role(BaseModel):
    role: Literal["admin", "member"]


def current(db: Session = Depends(get_db), ria_session: str | None = Cookie(None)) -> User:
    try:
        uid = jwt.decode(ria_session or "", settings.secret, algorithms=["HS256"])["sub"]
    except jwt.PyJWTError:
        raise HTTPException(401, "로그인이 필요합니다.")
    user = db.get(User, uid)  # 매번 DB에서 확인하므로 권한 변경·계정 삭제가 바로 반영된다
    if not user:
        raise HTTPException(401, "로그인이 필요합니다.")
    return user


def admin(user: User = Depends(current)) -> User:
    if user.role != "admin":
        raise HTTPException(403, "관리자만 사용할 수 있습니다.")
    return user


def public(u: User, db: Session) -> dict:
    return {"id": u.id, "name": u.name, "email": u.email, "role": u.role,
            "company": db.get(Company, u.company_id).name, "ai_enabled": bool(settings.llm_key)}


def start(res: Response, u: User) -> None:
    exp = now() + timedelta(hours=settings.session_hours)
    res.set_cookie(COOKIE, jwt.encode({"sub": u.id, "exp": exp}, settings.secret, "HS256"), httponly=True,
                   samesite="strict", secure=settings.cookie_secure, max_age=settings.session_hours * 3600)


def _add(db: Session, user: User) -> None:
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "이미 사용 중인 이메일입니다.")


@router.post("/auth/signup")
def signup(b: Signup, req: Request, res: Response, db: Session = Depends(get_db)):
    signup_limit.check(req.client.host if req.client else "")
    c = Company(name=b.company.strip())
    db.add(c)
    db.flush()
    u = User(company_id=c.id, email=b.email.lower(), name=b.name.strip(), role="admin", password_hash=hash_pw(b.password))
    _add(db, u)
    start(res, u)
    return public(u, db)


@router.post("/auth/login")
def login(b: Login, req: Request, res: Response, db: Session = Depends(get_db)):
    login_limit.check(f"{req.client.host if req.client else ''}|{b.email.lower()}")
    u = db.scalar(select(User).where(User.email == b.email.lower()))
    if not check_pw(b.password, u.password_hash if u else _DUMMY) or not u:
        raise HTTPException(401, "이메일 또는 비밀번호가 맞지 않습니다.")
    start(res, u)
    return public(u, db)


@router.post("/auth/logout", status_code=204)
def logout(res: Response):
    res.delete_cookie(COOKIE)


@router.get("/auth/me")
def me(u: User = Depends(current), db: Session = Depends(get_db)):
    return public(u, db)


@router.get("/team")
def team(u: User = Depends(admin), db: Session = Depends(get_db)):
    rows = db.scalars(select(User).where(User.company_id == u.company_id).order_by(User.created_at))
    return [{"id": x.id, "name": x.name, "email": x.email, "role": x.role} for x in rows]


@router.post("/team", status_code=201)
def add_member(b: Member, u: User = Depends(admin), db: Session = Depends(get_db)):
    _add(db, User(company_id=u.company_id, email=b.email.lower(), name=b.name.strip(), role=b.role, password_hash=hash_pw(b.password)))
    return {"ok": True}


def _mate(uid: str, u: User, db: Session) -> User:
    x = db.scalar(select(User).where(User.id == uid, User.company_id == u.company_id))
    if not x:
        raise HTTPException(404, "계정을 찾을 수 없습니다.")
    if x.id == u.id:
        raise HTTPException(400, "본인 계정은 여기서 바꿀 수 없습니다.")
    return x


@router.put("/team/{uid}")
def set_role(uid: str, b: Role, u: User = Depends(admin), db: Session = Depends(get_db)):
    _mate(uid, u, db).role = b.role
    db.commit()
    return {"ok": True}


@router.delete("/team/{uid}", status_code=204)
def remove(uid: str, u: User = Depends(admin), db: Session = Depends(get_db)):
    db.delete(_mate(uid, u, db))
    db.commit()
