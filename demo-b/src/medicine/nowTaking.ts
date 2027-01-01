// 약 시간, 약 일정(약봉투), 처방에 흩어진 지금 먹는 약을 한 줄씩 모으는 순수 함수
import { type Course, courseMarkOn, type Existing, lastDay } from '@/features/medicines/course';
import type { MedicineHistory } from '@b/calendar/medicineDays';
import { shortDay, timeText } from '@b/lib/time';
import { drugsOf } from '@b/prescriptions/safety';
import type { PrescribedVisit } from '@b/prescriptions/usePrescriptions';

export type TakingMedicine = {
  key: string;
  name: string;
  /** 어디에 적힌 약인지와 언제까지 먹는지. 적힌 곳마다 한 줄 */
  lines: string[];
  mark?: string;
  courseId: string | null;
  visitId: string | null;
  /** 며칠 치인지 적지 않아 지금도 먹는지 모르는 약 */
  unsure: boolean;
};

const squeeze = (name: string) => name.replace(/\s/g, '');

/** 성분이 모두 같을 때만 같은 약으로 본다. 하나만 같은 복합제를 합치면 약이 가려진다. */
function drugKey(name: string, ingredient = ''): string {
  const known = [name, ingredient].map(drugsOf).find((drugs) => drugs.length > 0);
  return known
    ? known
        .map((drug) => drug.name)
        .sort()
        .join('+')
    : squeeze(name);
}

/** 확인이 필요한 약이 맨 위에 온다. */
export function nowTaking(
  today: string,
  schedule: MedicineHistory['schedule'],
  courses: Course[],
  visits: PrescribedVisit[],
  others: Existing[] = [],
): TakingMedicine[] {
  const found = new Map<string, TakingMedicine>();
  const add = (drug: string, line: string, item: Omit<TakingMedicine, 'lines'>) => {
    const same = found.get(drug);
    if (!same) {
      found.set(drug, { ...item, lines: [line] });
      return;
    }
    // 이름이 다르게 적혀 있으면(5mg, 10mg) 그 이름도 남긴다.
    same.lines.push(squeeze(same.name) === squeeze(item.name) ? line : `${item.name}: ${line}`);
    // 합쳐도 경고는 사라지지 않고, 누르면 경고가 있는 약이 열린다.
    if (item.mark && !same.mark) {
      same.mark = item.mark;
      same.courseId = item.courseId;
    }
    same.unsure = same.unsure && item.unsure;
  };

  const courseKeys = new Map(
    courses.map((course) => [course.id, drugKey(course.name, course.ingredient)]),
  );
  for (const course of courses) {
    const end = lastDay(course);
    if (course.dispensedOn > today || end < today) continue;
    add(courseKeys.get(course.id)!, `약봉투 · ${shortDay(end)}까지`, {
      key: course.id,
      name: course.name,
      mark: courseMarkOn(today, course, [...courses, ...others]),
      courseId: course.id,
      visitId: null,
      unsure: false,
    });
  }
  for (const medicine of schedule) {
    if (medicine.from > today || (medicine.to && medicine.to < today)) continue;
    const key = courseKeys.get(medicine.courseId ?? '') ?? drugKey(medicine.name);
    add(key, `약 시간 · ${medicine.times.map(timeText).join(', ')}`, {
      key: medicine.id,
      name: medicine.name,
      courseId: null,
      visitId: null,
      unsure: false,
    });
  }
  for (const { item } of visits.flatMap((visit) => visit.prescriptions)) {
    if (item.from > today || item.to < today) continue;
    const until = item.sure
      ? `${shortDay(item.to)}까지`
      : `${shortDay(item.from)}에 받음, 며칠 치인지 모름`;
    add(drugKey(item.name), `${item.place} 처방 · ${until}`, {
      key: item.id,
      name: item.name,
      courseId: null,
      visitId: item.visitId,
      unsure: !item.sure,
    });
  }
  return [...found.values()].sort((a, b) => Number(Boolean(b.mark)) - Number(Boolean(a.mark)));
}
