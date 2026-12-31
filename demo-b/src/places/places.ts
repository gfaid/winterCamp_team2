// 병원과 약국을 한 모양으로 다루는 순수 함수
import { distanceM, type Point } from './geo';

export type Place = Point & {
  /** 화면 주소에 쓰는 이름. h-병원, p-약국, k-카카오맵 장소 */
  key: string;
  kind: 'hospital' | 'pharmacy';
  /** hospitals 표의 id. 카카오맵에서 막 찾은 곳과 약국은 없다. */
  hospitalId: string | null;
  name: string;
  address: string;
  phone: string;
  departments: string[];
  /** 데모에 넣어 둔 가상의 곳. 대기 인원 같은 예시는 이런 곳에만 보인다. */
  sample: boolean;
  /** 내 병원으로 등록했을 때의 도착 알림 설정 */
  mine: { radiusM: number; alertEnabled: boolean } | null;
};

const DEPARTMENTS = [
  '내과',
  '정형외과',
  '소아과',
  '안과',
  '이비인후과',
  '치과',
  '피부과',
  '산부인과',
  '비뇨의학과',
  '신경과',
  '재활의학과',
  '한의원',
];

/** 병원 이름과 카카오맵 분류에서 진료과를 찾는다. */
export function departmentsOf(...texts: string[]): string[] {
  const text = texts.join(' ').replace('소아청소년과', '소아과');
  if (/종합병원|대학교?병원/.test(text)) return ['종합병원'];
  return DEPARTMENTS.filter((name) => text.includes(name));
}

export const CATEGORIES = [
  '모두',
  '내 병원',
  '내과',
  '정형외과',
  '소아과',
  '안과',
  '이비인후과',
  '종합병원',
  '약국',
] as const;
export type Category = (typeof CATEGORIES)[number];

const inCategory = (place: Place, category: Category) => {
  if (category === '모두') return true;
  if (category === '내 병원') return place.mine !== null;
  if (category === '약국') return place.kind === 'pharmacy';
  return place.departments.includes(category);
};

/** 분류와 검색어로 거르고, 내 위치에서 가까운 순서로 놓는다. */
export function findPlaces(
  places: Place[],
  category: Category,
  search: string,
  me: Point,
): Place[] {
  const words = search.trim().split(/\s+/).filter(Boolean);
  return places
    .filter((place) => {
      const text = [place.name, place.address, ...place.departments].join(' ');
      return inCategory(place, category) && words.every((word) => text.includes(word));
    })
    .sort((a, b) => distanceM(me, a) - distanceM(me, b));
}

/** 카카오맵에 보낼 검색어. 찾을 것이 없으면 null */
export function kakaoQuery(category: Category, search: string): string | null {
  const word = category === '모두' || category === '내 병원' ? '' : category;
  return [search.trim(), word].filter(Boolean).join(' ') || null;
}

const SAME_PLACE_M = 60;

/** 카카오맵 결과에서 이미 목록에 있는 곳을 뺀다. */
export const withoutKnown = (found: Place[], known: Place[]) =>
  found.filter(
    (place) => !known.some((k) => k.name === place.name && distanceM(k, place) < SAME_PLACE_M),
  );

const MINUTES_EACH = 5;

/** 가상 병원의 예시 대기 인원. 10분마다 바뀐다. 실제 앱은 병원에서 받아야 한다. */
export function sampleQueue(key: string, now: Date): { people: number; minutes: number } {
  const slot = Math.floor(now.getTime() / 600_000);
  let hash = slot;
  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) % 9973;
  const people = hash % 7;
  return { people, minutes: people * MINUTES_EACH };
}
