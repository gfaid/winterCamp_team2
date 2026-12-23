"""N1-01 마커 인식 정확도를 프레임 기준으로 잰다.

정확도 = 기대한 마커가 모두 지정 층에서 읽힌 프레임 수 / 전체 프레임 수.
마커 하나라도 놓치거나 모서리 기준 마커가 안 보이면 그 프레임은 실패다.
"""

from collections import Counter
from collections.abc import Mapping

from .recognition import Recognition


class FrameAccuracy:
    def __init__(self, expected_floors: Mapping[int, int]):
        self._expected = dict(expected_floors)
        self.frames = 0
        self.correct = 0
        self.no_corners = 0
        self.failures: Counter[int] = Counter()  # 물품 마커별 실패 프레임 수

    def add(self, result: Recognition) -> None:
        self.frames += 1
        if result.positions is None:
            self.no_corners += 1
            return
        failed = [
            m for m, floor in self._expected.items()
            if m not in result.positions or result.positions[m][0] != floor
        ]
        self.failures.update(failed)
        self.correct += not failed

    @property
    def ratio(self) -> float:
        return self.correct / self.frames if self.frames else 0.0
