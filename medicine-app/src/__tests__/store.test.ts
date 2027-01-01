import AsyncStorage from '@react-native-async-storage/async-storage';

import type { NewCourse } from '@/features/medicines/course';

import { addCourses, confirmCourse, fetchCourses } from '../courses';
import { changeStore, readStore, STORE_KEY } from '../store';

const course = (name: string, dispensedOn: string): NewCourse => ({
  name,
  ingredient: '',
  dispensedOn,
  days: 5,
  status: 'needs_check',
  unrecognized: false,
  warning: '이유',
});

beforeEach(() => AsyncStorage.clear());

test('약봉투의 약을 저장하고, 조제일이 가까운 약부터 다시 읽는다', async () => {
  await addCourses([course('가', '2026-12-01'), course('나', '2026-12-20')]);
  await addCourses([course('다', '2026-12-20')]);
  const saved = await fetchCourses('me');
  expect(saved.map(({ name }) => name)).toEqual(['다', '나', '가']);
  expect(new Set(saved.map(({ id }) => id)).size).toBe(3);

  await confirmCourse(saved[0]!.id);
  const [confirmed, other] = await fetchCourses('me');
  expect(confirmed).toMatchObject({ name: '다', status: 'confirmed', warning: '이유' });
  expect(other).toMatchObject({ name: '나', status: 'needs_check' });
  await expect(confirmCourse('없는 약')).rejects.toThrow();
});

test('한꺼번에 저장해도 서로 덮어쓰지 않는다', async () => {
  await Promise.all(['가', '나', '다'].map((name) => addCourses([course(name, '2026-12-01')])));
  expect(await fetchCourses('me')).toHaveLength(3);
});

test.each(['{깨짐', '{}', 'null'])(
  '저장한 내용이 깨졌으면 지우지 않고 알린다: %s',
  async (text) => {
    await AsyncStorage.setItem(STORE_KEY, text);
    await expect(readStore()).rejects.toThrow();
    await expect(addCourses([course('가', '2026-12-01')])).rejects.toThrow();
    expect(await AsyncStorage.getItem(STORE_KEY)).toBe(text);
  },
);

test('한 번 실패해도 다음 저장은 된다', async () => {
  await expect(
    changeStore(() => {
      throw new Error('실패');
    }),
  ).rejects.toThrow('실패');
  await addCourses([course('가', '2026-12-01')]);
  expect(await fetchCourses('me')).toHaveLength(1);
});
