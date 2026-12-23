"""외부 쇼핑몰 연동 자리.

새 채널은 ReviewConnector를 상속해 fetch()만 구현하고 REGISTRY에 등록한다.
공식 API, 제휴 데이터 등 허용된 방식만 구현한다. 아래 세 채널은 아직 구현되지 않았고
status가 "planned"이므로 화면에도 "연동 준비"로 표시된다.
"""
from __future__ import annotations

from abc import ABC, abstractmethod
from collections.abc import Iterator
from datetime import date


class ReviewConnector(ABC):
    id: str
    label: str
    status: str = "planned"  # planned | ready
    required_credentials: tuple[str, ...] = ()

    @abstractmethod
    def fetch(self, since: date, credentials: dict[str, str]) -> Iterator[dict]:
        """ingest.Importer.reviews 가 받는 열 이름(product, content, date, rating ...)의 dict를 하나씩 돌려준다."""


class _Planned(ReviewConnector):
    def fetch(self, since, credentials):
        raise NotImplementedError(f"{self.label} 연동은 판매자 인증키와 공식 API의 리뷰 제공 범위를 확인한 뒤 구현해야 합니다.")


class NaverCommerce(_Planned):
    id, label, required_credentials = "naver", "네이버 스마트스토어", ("client_id", "client_secret")


class CoupangWing(_Planned):
    id, label, required_credentials = "coupang", "쿠팡", ("vendor_id", "access_key", "secret_key")


class Cafe24(_Planned):
    id, label, required_credentials = "cafe24", "카페24 자사몰", ("mall_id", "access_token")


REGISTRY: dict[str, ReviewConnector] = {c.id: c for c in (NaverCommerce(), CoupangWing(), Cafe24())}
