// 타임라인의 거르기 조건

export type Period = 'all' | '3months' | '1year';

export const PERIODS: { value: Period; label: string }[] = [
  { value: 'all', label: '전체 기간' },
  { value: '3months', label: '최근 3개월' },
  { value: '1year', label: '최근 1년' },
];

export type TimelineFilters = {
  hospitalId: string | null; // null이면 모든 병원
  period: Period;
  search: string;
};

export const NO_FILTERS: TimelineFilters = { hospitalId: null, period: 'all', search: '' };

/** 선택한 기간의 시작 시각. 전체 기간이면 null */
export function periodStart(period: Period, now: Date = new Date()): string | null {
  if (period === 'all') return null;
  const start = new Date(now);
  start.setMonth(start.getMonth() - (period === '3months' ? 3 : 12));
  return start.toISOString();
}

/** 검색어의 %, _, \ 를 글자 그대로 찾도록 바꾼 부분 일치 패턴 */
export function searchPattern(search: string): string {
  return `%${search.trim().replace(/[\\%_]/g, '\\$&')}%`;
}
