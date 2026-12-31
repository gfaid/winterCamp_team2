import {
  around,
  bounds,
  distanceM,
  ME,
  metersText,
  nearMe,
  pointAt,
  walkStart,
  wayText,
} from '@b/places/geo';
import { directionsUrl } from '@b/places/kakao';
import {
  departmentsOf,
  findPlaces,
  kakaoQuery,
  type Place,
  sampleQueue,
  withoutKnown,
} from '@b/places/places';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const place = (name: string, x: number, more: Partial<Place> = {}): Place => ({
  ...pointAt(ME, { x, y: 0 }),
  key: `h-${name}`,
  kind: 'hospital',
  hospitalId: name,
  name,
  address: '가상시 가온로 1',
  phone: '',
  departments: departmentsOf(name),
  sample: true,
  mine: null,
  ...more,
});

describe('거리', () => {
  it('옮긴 만큼의 거리를 돌려준다', () => {
    expect(distanceM(ME, pointAt(ME, { x: 300, y: 400 }))).toBeCloseTo(500, 0);
    expect(metersText(344)).toBe('340m');
    expect(metersText(1240)).toBe('1.2km');
  });
  it('원이 다 들어오는 범위를 만든다', () => {
    const { width, height, center } = bounds(around(ME, 200));
    expect(width).toBeCloseTo(400, 0);
    expect(height).toBeCloseTo(400, 0);
    expect(distanceM(center, ME)).toBeLessThan(1);
  });
  it('시뮬레이션은 늘 알림 거리 밖에서 시작한다', () => {
    const near = pointAt(ME, { x: 40, y: 10 });
    for (const spot of [near, ME]) {
      expect(distanceM(walkStart(spot, 500, ME), spot)).toBeCloseTo(700, 0);
    }
  });
});

describe('실제 내 위치', () => {
  const far = { lat: 35.1796, lng: 129.0756 };
  it('걸어갈 만한 거리일 때만 걷는 시간을 말한다', () => {
    expect(wayText(500)).toBe('걸어서 13분 (500m)');
    expect(wayText(distanceM(far, ME))).toMatch(/^직선으로 \d{3}km$/);
  });
  it('지도에는 가까운 곳만 담고, 없으면 내 둘레를 보인다', () => {
    const near = pointAt(far, { x: 500, y: 0 });
    expect(nearMe(far, [ME, near])).toEqual([far, near]);
    expect(distanceM(bounds(nearMe(far, [ME])).center, far)).toBeLessThan(1);
  });
});

describe('병원 찾기', () => {
  const places = [
    place('바다종합병원', 700),
    place('나래정형외과', 500),
    place('가온내과', 300, { mine: { radiusM: 150, alertEnabled: true } }),
    place('가온약국', 100, { kind: 'pharmacy' }),
  ];
  const names = (list: Place[]) => list.map((p) => p.name);

  it('가까운 순서로 놓는다', () => {
    expect(names(findPlaces(places, '모두', '', ME))).toEqual([
      '가온약국',
      '가온내과',
      '나래정형외과',
      '바다종합병원',
    ]);
  });
  it('분류와 검색어로 거른다', () => {
    expect(names(findPlaces(places, '약국', '', ME))).toEqual(['가온약국']);
    expect(names(findPlaces(places, '내 병원', '', ME))).toEqual(['가온내과']);
    expect(names(findPlaces(places, '종합병원', '', ME))).toEqual(['바다종합병원']);
    expect(names(findPlaces(places, '모두', '가온 내과', ME))).toEqual(['가온내과']);
  });
  it('이름과 카카오맵 분류에서 진료과를 찾는다', () => {
    expect(departmentsOf('튼튼의원', '의료,건강 > 병원 > 소아청소년과')).toEqual(['소아과']);
    expect(departmentsOf('하나대학교병원')).toEqual(['종합병원']);
    expect(departmentsOf('튼튼의원')).toEqual([]);
  });
  it('찾을 말이 있을 때만 카카오맵에 묻는다', () => {
    expect(kakaoQuery('모두', '  ')).toBeNull();
    expect(kakaoQuery('안과', '종로')).toBe('종로 안과');
    expect(kakaoQuery('내 병원', '종로')).toBe('종로');
  });
  it('이미 있는 곳은 카카오맵 결과에서 뺀다', () => {
    const found = [place('가온내과', 320), place('가온내과', 5000), place('새병원', 300)];
    expect(withoutKnown(found, places)).toEqual(found.slice(1));
  });
});

it('예시 대기 인원은 10분 동안 그대로다', () => {
  const at = new Date('2027-01-05T10:01:00');
  const later = new Date('2027-01-05T10:08:00');
  expect(sampleQueue('h-1', at)).toEqual(sampleQueue('h-1', later));
  expect(sampleQueue('h-1', at).people).toBeLessThan(7);
});

it('길찾기 주소에 이름의 쉼표와 빗금이 섞이지 않는다', () => {
  const url = directionsUrl(place('가,나/다의원', 0), 'walk', ME);
  expect(url.split('/').slice(4, 6)).toEqual(['by', 'walk']);
  expect(url.split('/')).toHaveLength(8);
  expect(decodeURIComponent(url)).toContain('가 나 다의원,');
});
