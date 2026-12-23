"""명령줄 프로그램: run, status, measure, markers, simulate."""

import argparse
import logging
import sys
import time
from pathlib import Path

import cv2

from .accuracy import FrameAccuracy
from .camera import Camera
from .config import Config, ConfigError, load_config
from .markers import write_sheets
from .recognition import Recognition, Recognizer
from .service import ShelfService
from .storage import Store

log = logging.getLogger(__name__)
WINDOW = "shared-shelf"


def run(config: Config, camera, service: ShelfService, clock=time.time, sleep=time.sleep,
        show: bool = False, keep_going=lambda: True) -> None:
    """카메라를 읽어 판정한다. 읽지 못하면 판정할 수 없는 프레임으로 넘긴다."""
    recognizer = Recognizer(config)
    interval = 1 / config.camera.frames_per_second
    next_at, blocked, unknown = 0.0, False, set()
    while keep_going():
        frame = camera.read()
        now = clock()
        if frame is None:
            service.process(now, None)
            sleep(0.2)
            continue
        if next_at - interval <= now < next_at:  # 쌓인 프레임은 읽어서 버린다
            continue
        next_at = now + interval
        result = recognizer.recognize(frame)
        service.process(now, result.positions)
        if bool(result.missing_corners) != blocked:
            blocked = not blocked
            if blocked:
                log.warning("모서리 기준 마커 %s이(가) 보이지 않아 판정을 멈춥니다.",
                            list(result.missing_corners))
            else:
                log.info("모서리 기준 마커가 모두 보여 판정을 다시 시작합니다.")
        for marker_id in set(result.unknown_ids) - unknown:
            unknown.add(marker_id)
            log.warning("등록되지 않은 마커 %d을(를) 무시합니다.", marker_id)
        if show and not _show(frame, result):
            return


def _show(frame, result: Recognition) -> bool:
    """확인용 화면. 저장하지 않는다. q를 누르면 끝난다."""
    for marker_id, outline in result.outlines.items():
        cv2.polylines(frame, [outline.astype(int)], True, (0, 255, 0), 2)
        place = (result.positions or {}).get(marker_id)
        text = f"{marker_id}" + (f" ({place[0]}-{place[1]})" if place else "")
        cv2.putText(frame, text, tuple(outline[0].astype(int).tolist()),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 255), 2)
    cv2.imshow(WINDOW, frame)
    return cv2.waitKey(1) & 0xFF != ord("q")


def measure(config: Config, camera, frames: int, sleep=time.sleep) -> FrameAccuracy:
    recognizer, accuracy = Recognizer(config), FrameAccuracy(config.home_floors)
    failures = 0
    while accuracy.frames < frames:
        frame = camera.read()
        if frame is None:
            failures += 1
            if failures > 50:
                raise RuntimeError("카메라를 읽을 수 없어 측정을 멈춥니다")
            sleep(0.2)
            continue
        failures = 0
        accuracy.add(recognizer.recognize(frame))
    return accuracy


def format_accuracy(accuracy: FrameAccuracy, target: float) -> str:
    lines = [
        f"프레임 기준 정확도: {accuracy.ratio:.1%} ({accuracy.correct}/{accuracy.frames} 프레임)",
        f"목표 {target:.0%}: {'충족' if accuracy.ratio >= target else '미달'}",
        f"모서리 마커가 안 보인 프레임: {accuracy.no_corners}",
    ]
    lines += [f"  마커 {m}: {n}프레임 실패" for m, n in accuracy.failures.most_common()]
    return "\n".join(lines)


def format_status(config: Config, store: Store) -> str:
    lines = ["[재고] 보관에는 예외도 포함"]
    kinds = {}
    for row in store.inventory():
        text = "  {kind}: 전체 {total}, 보관 {stored}, 대여 {rented}, 예외 {misplaced}".format(**row)
        lines.append(text + (f", 확인 전 {row['unknown']}" if row["unknown"] else ""))
    for kind in config.kinds:
        kinds.update(dict.fromkeys(kind.marker_ids, kind.name))
    designated = {k.floor: k.name for k in config.kinds}
    lines.append("[선반]")
    for floor in range(config.shelf.floors, 0, -1):
        cells = []
        for node in store.array(floor):
            if node["is_exception"]:
                other = node["exception_marker_id"]
                cells.append(f"예외:{kinds[other]}#{other}")
            else:
                cells.append("빈칸" if node["marker_id"] is None else f"#{node['marker_id']}")
        lines.append(f"  {floor}층({designated[floor]}): " + " → ".join(cells))
    lines.append(f"[예외 배열] {config.shelf.floors + 1}번")
    for node in store.exceptions():
        lines.append(
            f"  {kinds[node['marker_id']]}#{node['marker_id']}: {node['floor']}층 "
            f"{node['seen_slot']}번 칸 위치{'(초과 반납)' if node['is_overflow'] else ''}, "
            f"제자리는 {node['home_floor']}층"
        )
    if not store.exceptions():
        lines.append("  없음")
    lines.append("[대여 중]")
    open_loans = [x for x in store.loans() if x["returned_at"] is None]
    for loan in open_loans:
        lines.append(f"  {kinds.get(loan['marker_id'], '미등록')}#{loan['marker_id']}: "
                     f"{loan['rented_at']}{' (추정)' if loan['rented_estimated'] else ''}")
    if not open_loans:
        lines.append("  없음")
    return "\n".join(lines)


def _simulate(config: Config, demo: bool, video: Path | None) -> int:
    from .simulator.demo import record
    from .simulator.window import open_window

    try:
        if not demo:
            open_window(config, video)
            return 0
        checks, saved = record(config, video or config.simulator_video)
    except (OSError, RuntimeError, ValueError) as error:
        print(f"가상 카메라 오류: {error}", file=sys.stderr)
        return 1
    for name, passed in checks:
        print(f"{'통과' if passed else '실패'}  {name}")
    print(f"영상: {saved.path} ({saved.codec})")
    return 0 if all(passed for _, passed in checks) else 1


def _set_up_logging(config: Config) -> None:
    config.log.parent.mkdir(parents=True, exist_ok=True)
    logging.basicConfig(
        level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s",
        handlers=[logging.StreamHandler(), logging.FileHandler(config.log, encoding="utf-8")],
    )


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m shared_shelf", description="공유 자원 관리 1차")
    parser.add_argument("--config", default="config.toml", help="설정 파일")
    commands = parser.add_subparsers(dest="command", required=True)
    command = commands.add_parser("run", help="웹캠으로 대여와 반납을 판정한다")
    command.add_argument("--profile", help="기준 시간 묶음(test: 5초, operation: 15초)")
    command.add_argument("--show", action="store_true", help="인식 화면을 띄운다(저장 안 함)")
    commands.add_parser("status", help="DB의 재고와 선반 상태를 보여준다")
    command = commands.add_parser("measure", help="모든 물품을 제자리에 두고 프레임 기준 정확도를 잰다")
    command.add_argument("--frames", type=int, default=300)
    command = commands.add_parser("markers", help="인쇄용 마커를 만든다")
    command.add_argument("--output", default="markers")
    command.add_argument("--copies", type=int, default=1, help="물품 마커의 장수(양면 부착이면 2)")
    command = commands.add_parser("simulate", help="웹캠 대신 가상 선반을 조작해 시험한다")
    command.add_argument("--profile", help="기준 시간 묶음(test: 5초, operation: 15초)")
    command.add_argument("--demo", action="store_true", help="시나리오를 자동으로 진행해 영상으로 저장한다")
    command.add_argument("--video", type=Path, help="저장할 영상 파일(.mp4)")
    args = parser.parse_args(argv)
    try:
        config = load_config(args.config, getattr(args, "profile", None))
    except (ConfigError, OSError) as error:
        print(f"설정 오류: {error}", file=sys.stderr)
        return 2

    if args.command == "markers":
        for path in write_sheets(config, args.output, max(args.copies, 1)):
            print(path)
        return 0
    if args.command == "simulate":
        return _simulate(config, args.demo, args.video)
    if args.command == "status":
        if not config.database.exists():
            print("아직 DB가 없습니다. 먼저 run을 실행하세요.")
            return 1
        store = Store(config)
        print(format_status(config, store))
        store.close()
        return 0

    _set_up_logging(config)
    camera = Camera(config.camera)
    try:
        if args.command == "measure":
            try:
                result = measure(config, camera, max(args.frames, 1))
            except RuntimeError as error:
                print(error, file=sys.stderr)
                return 1
            print(format_accuracy(result, config.accuracy_target))
            return 0
        store = Store(config)
        service = ShelfService(config, store)
        log.info("시작: 기준 시간 묶음 %s (대여 %g초, 반납 %g초). Ctrl+C로 끝냅니다.",
                 config.profile, config.timing.rent_seconds, config.timing.return_seconds)
        try:
            run(config, camera, service, show=args.show)
        except KeyboardInterrupt:
            log.info("종료합니다.")
        finally:
            if not service.flush():
                log.error("DB에 반영하지 못한 사건이 있습니다. 다시 시작하면 선반을 새로 읽어 맞춥니다.")
            store.close()
        return 0
    finally:
        camera.close()
        cv2.destroyAllWindows()


