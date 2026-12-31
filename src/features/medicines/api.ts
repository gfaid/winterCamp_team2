// 약 일정을 읽고 쓴다. 본인만, 건강 정보 수집에 동의한 동안만 저장된다 (DB 권한이 정한다).
import { useQuery } from '@tanstack/react-query';

import { unwrap } from '@/lib/errorMessage';
import { supabase } from '@/lib/supabase';

import type { Course, CourseInput } from './course';

export const coursesKey = (userId: string | null) => ['medicationCourses', userId] as const;

export function useCourses(userId: string | null) {
  return useQuery({
    queryKey: coursesKey(userId),
    enabled: userId !== null,
    queryFn: async (): Promise<Course[]> => {
      const rows = await unwrap(
        supabase
          .from('medication_courses')
          .select('id, name, ingredient, dispensed_on, days')
          .eq('user_id', userId!)
          .order('dispensed_on', { ascending: false })
          .order('created_at', { ascending: false }),
      );
      return rows.map(({ dispensed_on, ...row }) => ({ ...row, dispensedOn: dispensed_on }));
    },
  });
}

/** 약봉투 하나의 약을 한 번에 저장한다. 하나라도 안 되면 모두 저장하지 않는다. */
export async function addCourses(courses: CourseInput[]): Promise<void> {
  await unwrap(
    supabase
      .from('medication_courses')
      .insert(courses.map(({ dispensedOn, ...rest }) => ({ ...rest, dispensed_on: dispensedOn }))),
  );
}
