// 약 일정을 읽고 쓴다. 본인만, 건강 정보 수집에 동의한 동안만 저장된다 (DB 권한이 정한다).
import { useQuery } from '@tanstack/react-query';

import { unwrap } from '@/lib/errorMessage';
import { supabase } from '@/lib/supabase';

import type { CheckStatus, Course, NewCourse } from './course';

export const coursesKey = (userId: string | null) => ['medicationCourses', userId] as const;

export async function fetchCourses(userId: string): Promise<Course[]> {
  const rows = await unwrap(
    supabase
      .from('medication_courses')
      .select('id, name, ingredient, dispensed_on, days, status, unrecognized, warning')
      .eq('user_id', userId)
      .order('dispensed_on', { ascending: false })
      .order('created_at', { ascending: false }),
  );
  return rows.map(({ dispensed_on, status, ...row }) => ({
    ...row,
    dispensedOn: dispensed_on,
    status: status as CheckStatus,
  }));
}

export function useCourses(userId: string | null) {
  return useQuery({
    queryKey: coursesKey(userId),
    enabled: userId !== null,
    queryFn: () => fetchCourses(userId!),
  });
}

/** 본인이 의사나 약사에게 확인한 약의 표시를 없앤다. 미인식 태그와 경고 내용은 남는다. */
export async function confirmCourse(id: string): Promise<void> {
  const rows = await unwrap(
    supabase
      .from('medication_courses')
      .update({ status: 'confirmed' })
      .eq('id', id)
      .select('id'),
  );
  if (rows.length === 0) throw new Error('not_updated');
}

/** 약봉투 하나의 약을 한 번에 저장한다. 하나라도 안 되면 모두 저장하지 않는다. */
export async function addCourses(courses: NewCourse[]): Promise<void> {
  await unwrap(
    supabase
      .from('medication_courses')
      .insert(courses.map(({ dispensedOn, ...rest }) => ({ ...rest, dispensed_on: dispensedOn }))),
  );
}
