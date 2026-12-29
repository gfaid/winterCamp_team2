const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** 예: 3월 20일 (금). 날짜만 있는 값(2026-03-20)은 시간대에 따라 하루가 밀리지 않게 나눠 읽는다. */
export function formatDate(value: string): string {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const date = parts
    ? new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]))
    : new Date(value);
  return `${date.getMonth() + 1}월 ${date.getDate()}일 (${WEEKDAYS[date.getDay()]})`;
}

/** 오늘 날짜를 기기 시간대의 YYYY-MM-DD로 돌려준다. */
export function today(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** 오늘부터 그 날짜(YYYY-MM-DD)까지 남은 날 수 */
export function daysUntil(date: string, now = new Date()): number {
  return Math.round((Date.parse(date) - Date.parse(today(now))) / 86_400_000);
}
