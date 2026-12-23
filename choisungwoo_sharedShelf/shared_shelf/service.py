"""판정과 저장을 잇는다. 카메라는 알지 못한다."""

import logging
import sqlite3
from collections.abc import Mapping

from .config import Config
from .judge import Event, Judge, Position
from .storage import Store, to_text

log = logging.getLogger(__name__)


class ShelfService:
    def __init__(self, config: Config, store: Store):
        self._store = store
        stored, rented = store.saved_state()
        self._judge = Judge(config.timing, config.item_ids, stored, rented)
        self._waiting: list[Event] = []  # 아직 DB에 반영하지 못한 사건
        self._before: dict[int, Position] | None = stored if stored or rented else None

    def process(self, now: float, positions: Mapping[int, Position] | None) -> list[Event]:
        """프레임 하나를 처리하고 새로 확정된 사건을 돌려준다."""
        if positions is not None and self._before is not None:
            self._log_differences(positions)
        events = self._judge.update(now, positions)
        self._waiting += events
        self.flush()
        for event in events:
            log.info(
                "%s: 마커 %d, 시각 %s%s%s", event.type.value, event.marker_id, to_text(event.at),
                "(추정)" if event.estimated else "",
                ", {}층 {}번 칸".format(*event.position) if event.position else "",
            )
        return events

    def pending(self):
        return self._judge.pending()

    def flush(self) -> bool:
        """밀린 사건을 DB에 반영한다. DB가 잠겨 있으면 다음 호출에서 다시 시도한다."""
        if not self._waiting:
            return True
        try:
            self._store.apply(self._waiting)
        except sqlite3.OperationalError as error:
            log.error("DB 반영 실패, 다시 시도합니다(%d건): %s", len(self._waiting), error)
            return False
        self._waiting = []
        return True

    def _log_differences(self, positions: Mapping[int, Position]) -> None:
        before, self._before = self._before, None
        differences = sorted(
            m for m in before.keys() | positions.keys() if before.get(m) != positions.get(m)
        )
        log.info(
            "재시작: DB와 선반이 다른 물품 %s", differences or "없음",
        )
