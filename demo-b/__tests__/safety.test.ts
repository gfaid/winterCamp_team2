import {
  checkNew,
  checkTogether,
  drugsOf,
  prescribed,
  recentItems,
  sameDrug,
  scheduled,
  strengthOf,
  unknownNames,
} from '@b/prescriptions/safety';

let count = 0;
const item = (name: string, day: string, days: number | null = 7, hospital = 'A', dosage = '') =>
  prescribed({
    id: `m${count++}`,
    name,
    dosage,
    confirmed: true,
    days,
    visitId: `v${count}`,
    hospitalId: hospital,
    hospitalName: `${hospital}병원`,
    day,
  });
const keys = (...items: ReturnType<typeof item>[]) =>
  checkTogether(items).map((f) => `${f.level} ${f.key}`);

describe('약 이름 읽기', () => {
  it('성분을 찾고, 다른 성분에 붙은 칼슘은 칼슘약으로 보지 않는다', () => {
    expect(drugsOf('로수바스타틴칼슘 10mg').map((d) => d.name)).toEqual(['로수바스타틴']);
    expect(drugsOf('칼슘약').map((d) => d.name)).toEqual(['칼슘']);
    expect(drugsOf('덱시부프로펜').map((d) => d.name)).toEqual(['덱시부프로펜']);
    expect(drugsOf('암로디핀/발사르탄').map((d) => d.name)).toEqual(['발사르탄', '암로디핀']);
    expect(drugsOf('처음 보는 약')).toEqual([]);
  });
  it('한 번에 먹는 양을 읽는다', () => {
    expect(strengthOf({ name: '암로디핀 5mg', dosage: '한 알' })).toBe(5);
    expect(strengthOf({ name: '암로디핀', dosage: '2.5 mg' })).toBe(2.5);
    expect(strengthOf({ name: '암로디핀', dosage: '한 알' })).toBeNull();
    expect(strengthOf({ name: '암로디핀/발사르탄 5mg', dosage: '' })).toBeNull();
  });
  it('모르는 약은 이름이 같을 때만 같은 약이다', () => {
    expect(sameDrug('암로디핀 5mg', '암로디핀')).toBe(true);
    expect(sameDrug('파란 약', '파란약')).toBe(true);
    expect(sameDrug('파란 약', '빨간 약')).toBe(false);
    expect(sameDrug('파란 약', '암로디핀')).toBe(false);
  });
});

describe('처방 사이 확인', () => {
  it('기간이 겹치면 확인이 필요하고, 겹치지 않으면 참고로만 보인다', () => {
    expect(
      keys(item('로사르탄', '2026-01-01', 30), item('나프록센', '2026-01-30', 5, 'B')),
    ).toEqual(['check nsaid-bp:나프록센+로사르탄']);
    expect(
      keys(item('로사르탄', '2026-01-01', 30), item('나프록센', '2026-01-31', 5, 'B')),
    ).toEqual(['info nsaid-bp:나프록센+로사르탄']);
  });
  it('며칠 치인지 모르면 겹칠 수 있다고 보고 그렇다고 알린다', () => {
    const [found] = checkTogether([
      item('와파린', '2026-01-01', null),
      item('이부프로펜', '2026-02-20', 3, 'B'),
    ]);
    expect(found).toMatchObject({ level: 'check', sure: false });
  });
  it('같은 성분, 같은 계열, 양이 달라진 약을 구분한다', () => {
    const day = '2026-01-01';
    expect(keys(item('나프록센', day), item('나프록센', day, 7, 'B'))).toEqual([
      'check same:나프록센+나프록센',
    ]);
    expect(keys(item('나프록센', day), item('록소프로펜', day, 7, 'B'))).toEqual([
      'check class:나프록센+록소프로펜',
    ]);
    expect(keys(item('암로디핀 5mg', day), item('암로디핀 10mg', day))).toEqual([
      'check dose:암로디핀+암로디핀',
    ]);
  });
  it('같은 병원에서 이어서 받은 약은 알리지 않는다', () => {
    expect(
      keys(item('암로디핀 5mg', '2026-01-01', 90), item('암로디핀 5mg', '2026-03-01', 30)),
    ).toEqual(['info refill:암로디핀+암로디핀']);
  });
  it('심바스타틴은 20mg을 넘거나 양을 모를 때만 암로디핀과 함께 확인한다', () => {
    const amlodipine = item('암로디핀 5mg', '2026-01-01');
    expect(keys(item('심바스타틴 20mg', '2026-01-01'), amlodipine)).toEqual([]);
    expect(keys(amlodipine, item('심바스타틴 40mg', '2026-01-01'))).toHaveLength(1);
    expect(keys(amlodipine, item('심바스타틴', '2026-01-01'))).toHaveLength(1);
  });
  it('모르는 약은 안전하다고 하지 않고 따로 알린다', () => {
    const items = [item('파란 약', '2026-01-01'), item('암로디핀', '2026-01-01')];
    expect(checkTogether(items)).toEqual([]);
    expect(unknownNames(items)).toEqual(['파란 약']);
  });
});

describe('새 진료 확인', () => {
  const day = '2026-06-01';
  it('앞 3개월 안에 먹은 약과, 기간이 겹치는 약만 비교한다', () => {
    const fresh = [item('나프록센', day, 7, 'B')];
    const old = item('로사르탄', '2026-01-01', 30);
    const recent = item('와파린', '2026-04-01', 7);
    const later = item('로사르탄', '2026-06-05', 30);
    const future = item('로사르탄', '2026-07-05', 30);
    expect(recentItems(fresh, [old, recent, later, future], day)).toEqual([recent, later]);
  });
  it('약 시간표의 약과도 비교하되, 같은 약을 옮겨 적은 것은 겹친다고 하지 않는다', () => {
    const calcium = scheduled({ id: 's1', name: '칼슘약', since: '2026-05-01' });
    const same = scheduled({ id: 's2', name: '레보티록신', since: '2026-05-01' });
    const found = checkNew([item('레보티록신', day)], [calcium, same]);
    expect(found.map((f) => `${f.level} ${f.key}`)).toEqual([
      'check thyroid-calcium:레보티록신+칼슘',
    ]);
  });
  it('새 진료 안의 약끼리도 본다', () => {
    expect(checkNew([item('아스피린', day), item('이부프로펜', day)], [])).toHaveLength(1);
  });
});
