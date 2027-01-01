// src/features/medicines/api.ts 대신 쓴다. 약 일정을 휴대폰 안에서 읽고 쓴다.
import { useQuery } from '@tanstack/react-query';

import type { Course, NewCourse } from '@/features/medicines/course';

import { changeStore, newId, readStore } from './store';

export const coursesKey = (userId: string | null) => ['medicationCourses', userId] as const;

/** 조제일이 가까운 약부터. 같은 날이면 나중에 넣은 약부터 */
export async function fetchCourses(_userId: string): Promise<Course[]> {
  const { courses } = await readStore();
  return [...courses].reverse().sort((a, b) => b.dispensedOn.localeCompare(a.dispensedOn));
}

export function useCourses(userId: string | null) {
  return useQuery({
    queryKey: coursesKey(userId),
    enabled: userId !== null,
    queryFn: () => fetchCourses(userId!),
  });
}

/** 본인이 의사나 약사에게 확인한 약의 표시를 없앤다. 미인식 태그와 경고 내용은 남는다. */
export function confirmCourse(id: string): Promise<void> {
  return changeStore((data) => {
    if (!data.courses.some((course) => course.id === id)) throw new Error('not_updated');
    return {
      ...data,
      courses: data.courses.map((course) =>
        course.id === id ? { ...course, status: 'confirmed' } : course,
      ),
    };
  });
}

/** 약봉투 하나의 약을 한 번에 저장한다. 하나라도 안 되면 모두 저장하지 않는다. */
export function addCourses(courses: NewCourse[]): Promise<void> {
  return changeStore((data) => ({
    ...data,
    courses: [...data.courses, ...courses.map((course) => ({ ...course, id: newId() }))],
  }));
}
