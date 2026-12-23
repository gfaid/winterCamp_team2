"""인식: 영상 한 장에서 마커를 읽어 층과 칸으로 바꾼다. 판정과 DB는 알지 못한다."""

import math
from dataclasses import dataclass, field

import cv2
import numpy as np

from .config import Config

Position = tuple[int, int]  # (층, 칸)


@dataclass(frozen=True)
class Recognition:
    """positions가 None이면 판정에 쓸 수 없는 프레임이다."""

    positions: dict[int, Position] | None
    missing_corners: tuple[int, ...] = ()
    unknown_ids: tuple[int, ...] = ()
    outlines: dict[int, np.ndarray] = field(default_factory=dict)


class Recognizer:
    def __init__(self, config: Config):
        self._shelf = config.shelf
        self._corners = config.markers.corners
        self._items = set(config.item_ids)
        dictionary = cv2.aruco.getPredefinedDictionary(
            getattr(cv2.aruco, config.markers.dictionary)
        )
        self._detector = cv2.aruco.ArucoDetector(dictionary)

    def recognize(self, image: np.ndarray) -> Recognition:
        corners, ids, _ = self._detector.detectMarkers(image)
        # 같은 ID가 여러 번 보이면(양면 부착, 반사) 가장 크게 보이는 것을 쓴다.
        found: dict[int, np.ndarray] = {}
        for marker_id, outline in zip([] if ids is None else ids.ravel().tolist(), corners):
            outline = outline.reshape(4, 2).astype(np.float32)
            if marker_id not in found or _area(outline) > _area(found[marker_id]):
                found[marker_id] = outline

        unknown = tuple(sorted(set(found) - self._items - set(self._corners)))
        missing = tuple(c for c in self._corners if c not in found)
        if missing:
            return Recognition(None, missing, unknown, found)

        source = np.array([_center(found[c]) for c in self._corners], np.float32)
        target = np.array([[0, 0], [1, 0], [0, 1], [1, 1]], np.float32)
        to_shelf = cv2.getPerspectiveTransform(source, target)
        positions = {}
        for marker_id in sorted(self._items & set(found)):
            point = _center(found[marker_id]).reshape(1, 1, 2)
            u, v = cv2.perspectiveTransform(point, to_shelf).ravel().tolist()
            position = self.locate(u, v)
            if position:
                positions[marker_id] = position
        return Recognition(positions, (), unknown, found)

    def locate(self, u: float, v: float) -> Position | None:
        """모서리 마커 사각형을 (0,0)~(1,1)로 편 좌표를 층과 칸으로 바꾼다.

        v=0은 맨 위 판, v=1은 맨 아래 판이다. 맨 위층 물품은 v가 0보다 작다.
        """
        floors, slots, tolerance = (
            self._shelf.floors, self._shelf.slots, self._shelf.edge_tolerance,
        )
        if not -tolerance <= u <= 1 + tolerance or v > 1 + tolerance:
            return None
        slot = min(max(math.floor(u * slots) + 1, 1), slots)
        if v < 0 or floors == 1:
            return floors, slot
        floor = floors - 1 - math.floor(v * (floors - 1))
        return max(floor, 1), slot


def _center(outline: np.ndarray) -> np.ndarray:
    return outline.mean(axis=0)


def _area(outline: np.ndarray) -> float:
    return float(cv2.contourArea(outline))
