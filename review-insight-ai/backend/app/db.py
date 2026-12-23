"""데이터 모델. 모든 업무 테이블에 company_id가 있고, 조회는 항상 company_id로 제한한다."""
from __future__ import annotations

import uuid
from datetime import date, datetime, timezone

from sqlalchemy import (JSON, Boolean, Date, DateTime, Float, ForeignKey, ForeignKeyConstraint, Index, Integer,
                        String, Text, UniqueConstraint, create_engine)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker

from .config import settings

Json = JSON().with_variant(JSONB, "postgresql")
engine = create_engine(settings.database_url, pool_pre_ping=True)
SessionLocal = sessionmaker(engine, expire_on_commit=False)


def new_id() -> str:
    return str(uuid.uuid4())


def now() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class Company(Base):
    __tablename__ = "companies"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(80))
    ingest_key_hash: Mapped[str | None] = mapped_column(String(64), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class User(Base):
    __tablename__ = "users"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.id", ondelete="CASCADE"), index=True)
    email: Mapped[str] = mapped_column(String(254), unique=True)
    name: Mapped[str] = mapped_column(String(40))
    role: Mapped[str] = mapped_column(String(10))  # admin | member
    password_hash: Mapped[str] = mapped_column(String(200))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Product(Base):
    __tablename__ = "products"
    __table_args__ = (UniqueConstraint("company_id", "id"), UniqueConstraint("company_id", "name_key"))
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    name_key: Mapped[str] = mapped_column(String(120))
    brand: Mapped[str] = mapped_column(String(80))
    maker: Mapped[str] = mapped_column(String(80), default="")
    category: Mapped[str] = mapped_column(String(60), default="")
    channels: Mapped[list] = mapped_column(Json, default=list)
    price: Mapped[float | None] = mapped_column(Float)
    url: Mapped[str] = mapped_column(String(500), default="")
    image: Mapped[str] = mapped_column(Text, default="")
    own: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Review(Base):
    __tablename__ = "reviews"
    __table_args__ = (
        ForeignKeyConstraint(["company_id", "product_id"], ["products.company_id", "products.id"], ondelete="CASCADE"),
        UniqueConstraint("company_id", "dup_key"),
        Index("ix_reviews_company_date", "company_id", "date"),
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    company_id: Mapped[str] = mapped_column(String(36))
    product_id: Mapped[str] = mapped_column(String(36), index=True)
    date: Mapped[date] = mapped_column(Date)
    hour: Mapped[int | None] = mapped_column(Integer)
    content: Mapped[str] = mapped_column(Text)
    rating: Mapped[float | None] = mapped_column(Float)
    option: Mapped[str] = mapped_column(String(100), default="")
    author: Mapped[str] = mapped_column(String(20), default="")
    channel: Mapped[str] = mapped_column(String(60), default="")
    likes: Mapped[int] = mapped_column(Integer, default=0)
    source: Mapped[str] = mapped_column(String(200), default="")
    dup_key: Mapped[str] = mapped_column(String(64))
    analysis: Mapped[dict] = mapped_column(Json)
    label_override: Mapped[str | None] = mapped_column(String(3))


class Traffic(Base):
    __tablename__ = "traffic"
    __table_args__ = (
        ForeignKeyConstraint(["company_id", "product_id"], ["products.company_id", "products.id"], ondelete="CASCADE"),
        UniqueConstraint("company_id", "product_id", "date", "slot"),
    )
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    company_id: Mapped[str] = mapped_column(String(36))
    product_id: Mapped[str] = mapped_column(String(36))
    date: Mapped[date] = mapped_column(Date)
    slot: Mapped[int] = mapped_column(Integer)  # 0~23, 시간 정보가 없으면 -1
    views: Mapped[int] = mapped_column(Integer)
    orders: Mapped[int | None] = mapped_column(Integer)


class Insight(Base):
    __tablename__ = "insights"
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.id", ondelete="CASCADE"), primary_key=True)
    key: Mapped[str] = mapped_column(String(120), primary_key=True)
    value: Mapped[dict] = mapped_column(Json)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)


def get_db():
    with SessionLocal() as s:
        yield s


__all__ = ["Base", "Session", "engine"]
