import { type CalendarEvent, mergeEvents, monthWeeks, moveBy, upcoming } from '@b/calendar/events';

const event = (patch: Partial<CalendarEvent>): CalendarEvent => ({
  id: 'e',
  kind: 'visit',
  from: 'plan',
  day: '2026-12-29',
  at: new Date(2026, 11, 29, 15),
  title: '진료',
  hospitalId: 'h1',
  hospitalName: '가온내과',
  visitId: null,
  confirmed: true,
  ...patch,
});
const noon = new Date(2026, 11, 29, 12);

describe('달력', () => {
  it('한 달을 일요일부터 시작하는 주로 나눈다', () => {
    const weeks = monthWeeks('2026-12-29');
    expect(weeks).toHaveLength(5);
    expect(weeks[0]![0]).toBe('2026-11-29');
    expect(weeks[4]![6]).toBe('2027-01-02');
    // 2월이 정확히 4주인 달
    expect(monthWeeks('2026-02-10')).toHaveLength(4);
  });

  it('31일에서 짧은 달로 옮기면 그달의 마지막 날이 된다', () => {
    expect(moveBy('2027-01-31', 'month', 1)).toBe('2027-02-28');
    expect(moveBy('2027-01-31', 'month', -1)).toBe('2026-12-31');
    expect(moveBy('2026-12-29', 'week', 1)).toBe('2027-01-05');
  });
});

describe('일정', () => {
  it('같은 날 직접 넣은 일정이 있으면 요약의 다음 진료일을 뺀다', () => {
    const next = event({ id: 'n', from: 'next', at: null });
    expect(mergeEvents([next, event({})]).map((e) => e.id)).toEqual(['e']);
    expect(mergeEvents([next])).toHaveLength(1);
  });

  it('지난 일정과 받은 진료는 다가오는 일정이 아니다', () => {
    const list = [
      event({ id: 'past', from: 'past', day: '2026-12-01' }),
      event({ id: 'old', day: '2026-12-28' }),
      event({ id: 'soon' }),
    ];
    expect(upcoming(list, noon).map((e) => e.id)).toEqual(['soon']);
  });

  it('조금 늦어도 보이고, 세 시간이 지나면 빠진다', () => {
    expect(upcoming([event({})], new Date(2026, 11, 29, 17))).toHaveLength(1);
    expect(upcoming([event({})], new Date(2026, 11, 29, 18, 30))).toHaveLength(0);
  });

  it('오늘 같은 병원에서 진료를 받았으면 오늘 진료 일정을 뺀다', () => {
    const done = event({ id: 'd', from: 'past' });
    expect(upcoming([event({}), done], noon)).toHaveLength(0);
    expect(upcoming([event({ hospitalId: 'h2' }), done], noon)).toHaveLength(1);
    expect(upcoming([event({ kind: 'test' }), done], noon)).toHaveLength(1);
  });
});
