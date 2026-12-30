import { today } from '@/lib/format';

export const DAY_MS = 86_400_000;
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** 'YYYY-MM-DD' → 그날 0시(기기 시간) */
export function dayStart(day: string): Date {
  const [year = 1970, month = 1, date = 1] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
}

export function addDays(day: string, count: number): string {
  const date = dayStart(day);
  date.setDate(date.getDate() + count);
  return today(date);
}

/** '14:30' → '오후 2시 30분' */
export function timeText(time: string): string {
  const [hour = 0, minute = 0] = time.split(':').map(Number);
  const half = hour < 12 ? '오전' : '오후';
  return `${half} ${hour % 12 === 0 ? 12 : hour % 12}시${minute ? ` ${minute}분` : ''}`;
}

export function clock(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** 예: 1월 12일 화요일 */
export function dayText(day: string): string {
  const date = dayStart(day);
  return `${date.getMonth() + 1}월 ${date.getDate()}일 ${WEEKDAYS[date.getDay()]}요일`;
}

/** 오늘, 내일, 3일 뒤, 2일 전 */
export function distanceText(day: string, from = today()): string {
  const days = Math.round((dayStart(day).getTime() - dayStart(from).getTime()) / DAY_MS);
  if (days === 0) return '오늘';
  if (days === 1) return '내일';
  if (days === -1) return '어제';
  return days > 0 ? `${days}일 뒤` : `${-days}일 전`;
}

/** 방금, 5분 전, 오후 3시, 어제, 12월 3일 */
export function agoText(value: string, now = new Date()): string {
  const date = new Date(value);
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000);
  if (minutes < 1) return '방금';
  if (minutes < 60) return `${minutes}분 전`;
  if (today(date) === today(now)) return timeText(clock(date));
  if (addDays(today(date), 1) === today(now)) return '어제';
  return `${date.getMonth() + 1}월 ${date.getDate()}일`;
}

/** 예: 1월 12일 */
export function shortDay(day: string): string {
  const date = dayStart(day);
  return `${date.getMonth() + 1}월 ${date.getDate()}일`;
}
