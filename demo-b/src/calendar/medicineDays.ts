// 달력의 하루에 보일 약을 고르는 순수 함수
import { type Course, courseMarkOn, type Existing, lastDay } from '@/features/medicines/course';
import { shortDay, timeText } from '@b/lib/time';
import { sameDrug } from '@b/prescriptions/safety';
import type { PrescribedVisit } from '@b/prescriptions/usePrescriptions';

export type MedicineHistory = {
  /** 약 시간표에 넣은 약. from은 넣은 날, to는 먹는 마지막 날(없으면 계속), courseId는 약 일정에서 고른 약 */
  schedule: {
    id: string;
    name: string;
    times: string[];
    from: string;
    to?: string | null;
    courseId?: string | null;
  }[];
  intakes: { medicineId: string; day: string; time: string }[];
};
export type DayMedicine = {
  key: string;
  name: string;
  caption: string;
  /** 그날 것을 다 먹었다고 표시했는지. 아직 오지 않은 날이거나 시간표에 없는 약이면 null */
  taken: boolean | null;
  confirmed: boolean;
  /** 받은 진료. 약 시간표나 약봉투의 약이면 null */
  visitId: string | null;
  /** 약 일정에 넣은 약봉투의 약이면 그 약 */
  courseId: string | null;
  /** 약봉투의 약에 그날 붙은 표시 (⚠ 확인 필요, 미인식) */
  mark?: string;
  /** 함께 먹으면 안 되는 약을 둘 다 먹는 날인지 */
  danger?: boolean;
};

const DAY_MS = 86_400_000;
const dayNumber = (day: string) => Math.round(Date.parse(day) / DAY_MS);

function takenText(taken: number, total: number, isToday: boolean): string {
  if (taken >= total) return '먹음';
  if (taken > 0) return `${total}번 중 ${taken}번 먹음`;
  return isToday ? '아직 표시하지 않음' : '먹었다는 표시가 없음';
}

/**
 * 그날 먹는 약. 처방받은 약을 시간표에도 넣었으면 시간표의 것만 보인다.
 * 약 일정에서 골라 시간을 정한 약은 경고와 시간을 한 줄에 함께 보인다.
 */
export function medicinesOn(
  day: string,
  today: string,
  { schedule, intakes }: MedicineHistory,
  visits: PrescribedVisit[],
  courses: Course[] = [],
  /** 약 시간과 처방의 약. 경고에 나온 약과 겹치는 날을 찾는 데 쓴다. */
  others: Existing[] = [],
): DayMedicine[] {
  const planned = schedule
    .filter((medicine) => medicine.from <= day && (!medicine.to || day <= medicine.to))
    .map((medicine): DayMedicine => {
      const marks = intakes.filter((i) => i.medicineId === medicine.id && i.day === day);
      // 지난날은 그 뒤에 약 시간을 고쳤을 수 있어 횟수만 센다.
      const taken =
        day === today
          ? medicine.times.filter((time) => marks.some((mark) => mark.time === time)).length
          : marks.length;
      const times = medicine.times.map(timeText).join(', ');
      const total = medicine.times.length;
      return {
        key: medicine.id,
        name: medicine.name,
        caption:
          day > today
            ? times
            : day === today
              ? `${times} · ${takenText(taken, total, true)}`
              : takenText(taken, total, false),
        taken: day > today ? null : taken >= total,
        confirmed: true,
        visitId: null,
        courseId: medicine.courseId ?? null,
      };
    });
  const bags = courses
    .filter((course) => course.dispensedOn <= day && day <= lastDay(course))
    .map((course) => ({ course, mark: courseMarkOn(day, course, [...courses, ...others]) }))
    .map(({ course, mark }): DayMedicine => ({
      key: course.id,
      name: course.name,
      caption: `약봉투 · ${course.days}일 치 중 ${dayNumber(day) - dayNumber(course.dispensedOn) + 1}일째`,
      taken: null,
      confirmed: true,
      visitId: null,
      courseId: course.id,
      mark,
      danger: course.status === 'needs_check' && mark !== undefined,
    }));
  const received = visits
    .flatMap((visit) => visit.prescriptions)
    .filter(({ item }) =>
      // 며칠 치인지 모르면 언제까지 먹는지 지어내지 않고 받은 날에만 보인다.
      item.sure ? item.from <= day && day <= item.to : item.from === day,
    )
    .filter(({ item }) => !planned.some((medicine) => sameDrug(medicine.name, item.name)))
    .map(({ item, days }): DayMedicine => ({
      key: item.id,
      name: item.name,
      caption: `${shortDay(item.from)} ${item.place}\n${
        days === null
          ? '며칠 치인지 적혀 있지 않음'
          : `${days}일 치 중 ${dayNumber(day) - dayNumber(item.from) + 1}일째`
      }`,
      taken: null,
      confirmed: item.confirmed,
      visitId: item.visitId,
      courseId: null,
    }));
  const timed = planned.map((medicine) => {
    const bag = bags.find(({ courseId }) => courseId === medicine.courseId);
    return bag
      ? {
          ...medicine,
          caption: `${medicine.caption}\n${bag.caption}`,
          mark: bag.mark,
          danger: bag.danger,
        }
      : medicine;
  });
  const untimed = bags.filter((bag) => !timed.some(({ courseId }) => courseId === bag.courseId));
  return [...untimed, ...timed, ...received];
}

/** 달력 칸에 붙일 표시. 함께 먹으면 안 되는 약을 둘 다 먹는 날이면 check, 시간표의 약을 모두 먹었다고 표시했으면 done */
export function dayMark(medicines: DayMedicine[]): 'none' | 'some' | 'done' | 'check' {
  if (medicines.length === 0) return 'none';
  if (medicines.some((medicine) => medicine.danger)) return 'check';
  const marked = medicines.filter((medicine) => medicine.taken !== null);
  return marked.length > 0 && marked.every((medicine) => medicine.taken) ? 'done' : 'some';
}
