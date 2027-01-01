// 약 정보를 휴대폰 안에만 저장한다. 서버로 보내지 않는다.
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Course } from '@/features/medicines/course';
import type { Medicine } from '@b/medicine/doses';

/** 약 시간을 정한 약. createdOn은 넣은 날 */
export type TimedMedicine = Medicine & { createdOn: string };
export type IntakeMark = { medicineId: string; day: string; time: string };
/** 배열은 모두 넣은 순서대로다. */
export type Stored = {
  courses: Course[];
  medicines: TimedMedicine[];
  intakes: IntakeMark[];
};

export const STORE_KEY = 'caremate.medicines.v1';

/** 저장한 내용을 읽는다. 내용이 깨졌으면 빈 것으로 보지 않고 실패한다. 약이 빠진 채로 비교하지 않기 위해서다. */
export async function readStore(): Promise<Stored> {
  const text = await AsyncStorage.getItem(STORE_KEY);
  if (text === null) return { courses: [], medicines: [], intakes: [] };
  const data = JSON.parse(text) as Partial<Stored> | null;
  if (![data?.courses, data?.medicines, data?.intakes].every(Array.isArray)) {
    throw new Error('store_broken');
  }
  return data as Stored;
}

let last: Promise<unknown> = Promise.resolve();

/** 하나씩 차례로 고쳐 서로 덮어쓰지 않게 한다. 읽지 못하면 저장하지 않아 원래 내용이 남는다. */
export function changeStore(edit: (data: Stored) => Stored): Promise<void> {
  const change = last.then(async () => {
    await AsyncStorage.setItem(STORE_KEY, JSON.stringify(edit(await readStore())));
  });
  last = change.catch(() => undefined);
  return change;
}

export const newId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
