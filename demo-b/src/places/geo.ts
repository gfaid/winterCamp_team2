// 지도와 거리 계산. 몇 km 안에서만 쓰므로 땅을 평평하게 본다.
export type Point = { lat: number; lng: number };
/** 가운데에서 동쪽, 북쪽으로 몇 미터인지 */
export type Offset = { x: number; y: number };

const M_PER_LAT = 111_320;
const mPerLng = (lat: number) => M_PER_LAT * Math.cos((lat * Math.PI) / 180);

/** 예시로 쓰는 내 위치. 실제 위치는 location.ts가 묻는다. */
export const ME: Point = { lat: 37.56443, lng: 126.97517 };

export const offsetFrom = (center: Point, point: Point): Offset => ({
  x: (point.lng - center.lng) * mPerLng(center.lat),
  y: (point.lat - center.lat) * M_PER_LAT,
});

export const pointAt = (center: Point, { x, y }: Offset): Point => ({
  lat: center.lat + y / M_PER_LAT,
  lng: center.lng + x / mPerLng(center.lat),
});

export function distanceM(a: Point, b: Point): number {
  const { x, y } = offsetFrom(a, b);
  return Math.hypot(x, y);
}

export function metersText(meters: number): string {
  if (meters < 1000) return `${Math.round(meters / 10) * 10}m`;
  return `${(meters / 1000).toFixed(meters < 10_000 ? 1 : 0)}km`;
}

/** 이보다 멀면 가까운 곳으로 보지 않는다. */
export const NEAR_M = 20_000;
const WALKABLE_M = 5000;

/** 직선거리로 어림한 걷는 시간. 어르신 걸음(분당 50m)과 돌아가는 길을 셈한다. */
export const walkMinutes = (meters: number) => Math.max(1, Math.round((meters * 1.3) / 50));

/** 얼마나 먼지. 걸어갈 만한 거리일 때만 걷는 시간을 알려 준다. */
export const wayText = (meters: number) =>
  meters <= WALKABLE_M
    ? `걸어서 ${walkMinutes(meters)}분 (${metersText(meters)})`
    : `직선으로 ${metersText(meters)}`;

/** 모든 점이 들어오는 네모의 가운데와 크기 */
export function bounds(points: Point[]): { center: Point; width: number; height: number } {
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const south = { lat: Math.min(...lats), lng: Math.min(...lngs) };
  const north = { lat: Math.max(...lats), lng: Math.max(...lngs) };
  const size = offsetFrom(south, north);
  return {
    center: { lat: (south.lat + north.lat) / 2, lng: (south.lng + north.lng) / 2 },
    width: size.x,
    height: size.y,
  };
}

/** 병원을 둘러싼 원이 다 보이게 하는 위아래와 양옆의 점 */
export const around = (center: Point, meters: number): Point[] => [
  pointAt(center, { x: -meters, y: -meters }),
  pointAt(center, { x: meters, y: meters }),
];

/** 지도에 함께 담을 점. 내 위치에서 너무 먼 곳은 빼고, 남는 곳이 없으면 내 둘레만 보인다. */
export function nearMe(me: Point, points: Point[]): Point[] {
  const near = points.filter((point) => distanceM(me, point) <= NEAR_M);
  return near.length > 0 ? [me, ...near] : around(me, 700);
}

/** 도착 시뮬레이션이 걷기 시작하는 곳. 내 위치 쪽이면서 알림 거리보다 바깥이다. */
export function walkStart(place: Point, radiusM: number, from: Point): Point {
  const offset = offsetFrom(place, from);
  const length = Math.hypot(offset.x, offset.y);
  const far = radiusM + 200;
  if (length === 0) return pointAt(place, { x: -far, y: 0 });
  const scale = far / length;
  return pointAt(place, { x: offset.x * scale, y: offset.y * scale });
}

export const between = (from: Point, to: Point, part: number): Point => ({
  lat: from.lat + (to.lat - from.lat) * part,
  lng: from.lng + (to.lng - from.lng) * part,
});
