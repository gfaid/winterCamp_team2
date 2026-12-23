"""설정 파일을 읽고 값이 서로 맞는지 확인한다."""

import tomllib
from dataclasses import dataclass
from pathlib import Path


class ConfigError(ValueError):
    pass


@dataclass(frozen=True)
class Timing:
    rent_seconds: float
    return_seconds: float
    move_confirm_seconds: float
    return_miss_tolerance_seconds: float
    max_frame_gap_seconds: float


@dataclass(frozen=True)
class Shelf:
    floors: int
    slots: int
    edge_tolerance: float


@dataclass(frozen=True)
class Markers:
    dictionary: str
    top_left: int
    top_right: int
    bottom_left: int
    bottom_right: int
    corner_size_mm: float

    @property
    def corners(self) -> tuple[int, int, int, int]:
        """왼쪽 위, 오른쪽 위, 왼쪽 아래, 오른쪽 아래 순서."""
        return self.top_left, self.top_right, self.bottom_left, self.bottom_right


@dataclass(frozen=True)
class Kind:
    name: str
    floor: int
    marker_ids: tuple[int, ...]
    marker_size_mm: float


@dataclass(frozen=True)
class Camera:
    index: int
    width: int
    height: int
    frames_per_second: float
    reconnect_seconds: float


@dataclass(frozen=True)
class Config:
    profile: str
    timing: Timing
    shelf: Shelf
    markers: Markers
    kinds: tuple[Kind, ...]
    camera: Camera
    database: Path
    log: Path
    accuracy_target: float
    simulator_image: Path
    simulator_database: Path
    simulator_video: Path

    @property
    def item_ids(self) -> tuple[int, ...]:
        return tuple(m for k in self.kinds for m in k.marker_ids)

    @property
    def home_floors(self) -> dict[int, int]:
        return {m: k.floor for k in self.kinds for m in k.marker_ids}


def load_config(path: str | Path = "config.toml", profile: str | None = None) -> Config:
    path = Path(path).resolve()
    with path.open("rb") as f:
        raw = tomllib.load(f)
    timing = dict(raw["timing"])
    profiles = timing.pop("profiles")
    profile = profile or timing["profile"]
    timing.pop("profile")
    if profile not in profiles:
        raise ConfigError(f"기준 시간 묶음 '{profile}'이 설정에 없습니다: {sorted(profiles)}")
    config = Config(
        profile=profile,
        timing=Timing(**timing, **profiles[profile]),
        shelf=Shelf(**raw["shelf"]),
        markers=Markers(**raw["markers"]),
        kinds=tuple(Kind(**{**k, "marker_ids": tuple(k["marker_ids"])}) for k in raw["kinds"]),
        camera=Camera(**raw["camera"]),
        database=path.parent / raw["storage"]["database"],
        log=path.parent / raw["storage"]["log"],
        accuracy_target=raw["accuracy"]["target"],
        simulator_image=path.parent / raw["simulator"]["image"],
        simulator_database=path.parent / raw["simulator"]["database"],
        simulator_video=path.parent / raw["simulator"]["video"],
    )
    _validate(config)
    return config


def _validate(config: Config) -> None:
    shelf, timing = config.shelf, config.timing
    if shelf.floors < 1 or shelf.slots < 1:
        raise ConfigError("선반의 층과 칸은 1 이상이어야 합니다")
    if min(timing.rent_seconds, timing.return_seconds, timing.max_frame_gap_seconds) <= 0:
        raise ConfigError("기준 시간은 0보다 커야 합니다")
    if min(timing.move_confirm_seconds, timing.return_miss_tolerance_seconds) < 0:
        raise ConfigError("이동 확정 시간과 놓침 허용 시간은 0 이상이어야 합니다")
    if config.camera.frames_per_second <= 0:
        raise ConfigError("초당 프레임 수는 0보다 커야 합니다")
    ids = config.item_ids + config.markers.corners
    if len(set(ids)) != len(ids):
        raise ConfigError("마커 ID가 중복됩니다")
    if len({k.name for k in config.kinds}) != len(config.kinds):
        raise ConfigError("물품 종류 이름이 중복됩니다")
    if sorted(k.floor for k in config.kinds) != list(range(1, shelf.floors + 1)):
        raise ConfigError("층마다 지정 물품 종류가 정확히 하나 있어야 합니다")
    for kind in config.kinds:
        if len(kind.marker_ids) > shelf.slots:
            raise ConfigError(f"{kind.name}의 수량이 한 층의 칸 수보다 많습니다")
