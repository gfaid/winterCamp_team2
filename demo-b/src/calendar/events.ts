// 달력에 보일 일정을 한 모양으로 모으는 순수 함수
import { today } from '@/lib/format';
import { addDays, dayStart } from '@b/lib/time';

export type CalendarEvent = {
  id: string;
  /** visit: 진료, test: 검사 */
  kind: 'visit' | 'test';
  /** plan: 직접 넣은 일정, next: 요약에서 온 다음 진료일, past: 받은 진료 */
  from: 'plan' | 'next' | 'past';
  day: string;
  at: Date | null;
  title: string;
  hospitalId: string | null;
  hospitalName: string | null;
  visitId: string | null;
  confirmed: boolean;
};

export const KIND_TEXT = { visit: '진료', test: '검사' } as const;

/** 일요일부터 시작하는 한 주 */
export function weekOf(day: string): string[] {
  const first = addDays(day, -dayStart(day).getDay());
  return Array.from({ length: 7 }, (_, i) => addDays(first, i));
}

/** 그달을 덮는 주들 */
export function monthWeeks(day: string): string[][] {
  const [year = 1970, month = 1] = day.split('-').map(Number);
  const last = today(new Date(year, month, 0));
  const weeks = [weekOf(`${day.slice(0, 8)}01`)];
  while ((weeks.at(-1)?.[6] ?? last) < last) weeks.push(weekOf(addDays(weeks.at(-1)![6]!, 1)));
  return weeks;
}

/** 달이나 주를 앞뒤로 옮긴다. 31일에서 짧은 달로 가면 그달의 마지막 날이 된다. */
export function moveBy(day: string, view: 'month' | 'week', step: number): string {
  if (view === 'week') return addDays(day, step * 7);
  const date = dayStart(day);
  const last = new Date(date.getFullYear(), date.getMonth() + step + 1, 0).getDate();
  return today(
    new Date(date.getFullYear(), date.getMonth() + step, Math.min(date.getDate(), last)),
  );
}

const time = (event: CalendarEvent) => (event.at ?? dayStart(event.day)).getTime();
export const byTime = (a: CalendarEvent, b: CalendarEvent) => time(a) - time(b);

/** 같은 날 직접 넣은 일정이 있으면, 요약에서 온 "다음 진료일"은 겹치므로 뺀다. */
export function mergeEvents(events: CalendarEvent[]): CalendarEvent[] {
  const planned = new Set(events.filter((e) => e.from === 'plan').map((e) => e.day));
  return events.filter((e) => e.from !== 'next' || !planned.has(e.day)).sort(byTime);
}

/** 이 시간이 지나면 다가오는 일정에서 뺀다. 늦게 도착해도 바로 사라지지 않게 한다. */
const LATE_MS = 3 * 60 * 60 * 1000;

/** 앞으로의 일정. 오늘 같은 병원에서 이미 진료를 받았으면 뺀다. */
export function upcoming(events: CalendarEvent[], now: Date): CalendarEvent[] {
  const day = today(now);
  const seen = new Set(
    events.filter((e) => e.from === 'past' && e.day === day).map((e) => e.hospitalId),
  );
  return events.filter((event) => {
    if (event.from === 'past' || event.day < day) return false;
    if (event.day === day && event.kind === 'visit' && seen.size > 0) {
      if (seen.has(event.hospitalId) || seen.has(null)) return false;
    }
    return event.at === null || event.at.getTime() + LATE_MS > now.getTime();
  });
}
