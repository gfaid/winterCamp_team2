import type { Point } from '../geo';
import type { Place } from '../places';

export type MapProps = {
  /** 화면을 읽어 주는 기능에 전할 설명 */
  label: string;
  places: Place[];
  selected?: string | null;
  onSelect?: (key: string) => void;
  /** 처음에 다 보여야 하는 점들. 바뀌면 다시 맞춘다. */
  fit: Point[];
  /** 도착 알림이 울리는 범위 */
  circle?: (Point & { radiusM: number }) | null;
  /** 내 위치. 시뮬레이션 중에는 움직인다. */
  me: Point;
  /** 지도를 눌러 자리를 고를 때 */
  onPick?: (point: Point) => void;
  picked?: Point | null;
  height?: number;
  /** 핀에 이름을 붙이지 않는다. */
  hideNames?: boolean;
};

/** 핀의 뾰족한 끝이 (22, 50)에 오는 44×54 그림 */
export const PIN = {
  width: 44,
  height: 54,
  shape: 'M22 50C8 34 5 28 5 21a17 17 0 0 1 34 0c0 7-3 13-17 29Z',
  cross: 'M22 14.500v13M15.500 21h13',
  capsule: 'M17 26l10-10M18.500 24.500l7-7',
} as const;

export const pinColor = (place: Place, on: boolean) =>
  on ? '#A04A0C' : place.mine ? '#F28C38' : place.kind === 'pharmacy' ? '#5E9E6E' : '#8F8072';

/** 겹치지 않게, 이름은 필요한 곳에만 붙인다. */
export const showsName = (place: Place, on: boolean, count: number) =>
  on || place.mine !== null || count <= 4;

export const pinLabel = (place: Place) =>
  [place.name, place.mine ? '내 병원' : place.kind === 'pharmacy' ? '약국' : '병원'].join(', ');
