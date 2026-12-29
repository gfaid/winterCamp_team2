import { type ArrivalHospital, buildRegions, clampRadius, MAX_REGIONS } from '../regions';

const hospital = (over: Partial<ArrivalHospital> = {}): ArrivalHospital => ({
  hospitalId: '60000000-0000-4000-8000-000000000001',
  name: '가온내과',
  address: '',
  lat: 37.5,
  lng: 127,
  radiusM: 150,
  alertEnabled: true,
  ...over,
});

describe('buildRegions', () => {
  it('병원 id를 식별자로 쓰고 진입만 감시한다', () => {
    expect(buildRegions([hospital()])).toEqual([
      {
        identifier: '60000000-0000-4000-8000-000000000001',
        latitude: 37.5,
        longitude: 127,
        radius: 150,
        notifyOnEnter: true,
        notifyOnExit: false,
      },
    ]);
  });

  it('알림을 끈 병원과 좌표가 잘못된 병원은 뺀다', () => {
    expect(
      buildRegions([hospital({ alertEnabled: false }), hospital({ lat: Number.NaN })]),
    ).toEqual([]);
  });

  it('iOS 제한인 20개까지만 만든다', () => {
    const many = Array.from({ length: 25 }, (_, i) => hospital({ hospitalId: `h${i}` }));
    expect(buildRegions(many)).toHaveLength(MAX_REGIONS);
  });

  it('반경을 100~500으로 맞춘다', () => {
    expect(clampRadius(10)).toBe(100);
    expect(clampRadius(900)).toBe(500);
    expect(clampRadius(Number.NaN)).toBe(150);
  });
});
