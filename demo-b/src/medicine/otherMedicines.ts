// "약 시간"과 "처방"에 적힌 약을 새 약봉투와 비교할 모양으로 바꾼다.
import { type Existing, ONGOING_DAYS } from '@/features/medicines/course';
import { DAY_MS } from '@b/lib/time';
import { type DrugItem } from '@b/prescriptions/safety';
import { fetchPrescriptions, type Prescriptions } from '@b/prescriptions/usePrescriptions';

const daysOf = ({ from, to }: DrugItem) =>
  Math.min(Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1, ONGOING_DAYS);

const toExisting = (item: DrugItem, place: string): Existing => ({
  id: item.id,
  name: item.name,
  ingredient: '',
  dispensedOn: item.from,
  days: daysOf(item),
  place,
});

export const otherMedicines = ({ visits, schedule }: Prescriptions): Existing[] => [
  // 약 일정에서 고른 약은 약 일정에서 이미 비교한다.
  ...schedule.filter((item) => !item.courseId).map((item) => toExisting(item, '약 시간')),
  ...visits
    .flatMap((visit) => visit.prescriptions)
    .map(({ item }) =>
      // 며칠 치인지 모르면 겹치는 것을 놓치지 않게 길게 잡고, 그렇다고 알린다.
      toExisting(
        item,
        item.sure ? `${item.place} 처방` : `${item.place} 처방, 며칠 치인지 몰라 길게 잡음`,
      ),
    ),
];

/** 비교할 때마다 새로 읽는다. 읽지 못하면 실패해서 약이 빠진 채로 비교하지 않는다. */
export const fetchOtherMedicines = async (userId: string) =>
  otherMedicines(await fetchPrescriptions(userId));
