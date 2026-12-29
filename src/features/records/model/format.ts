// 날짜를 화면에 보여 주는 도우미

/** "2026-06-20" 또는 시각 문자열 → "2026년 6월 20일" (한국 시간) */
export function formatDate(value: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(
    new Date(value),
  );
  const [year, month, day] = parts.split('-').map(Number);
  return `${year}년 ${month}월 ${day}일`;
}

/** 사용자가 적은 "YYYY-MM-DD"가 실제로 있는 날짜인지 확인한다. */
export function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}
