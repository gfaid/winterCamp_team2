// 약을 누르면 열 화면. 달력과 "먹는 약"이 함께 쓴다.
import type { Href } from 'expo-router';

import { tabHref } from '@b/profile/profile';

type Target = { courseId: string | null; visitId: string | null };

export const medicineHref = ({ courseId, visitId }: Target): Href =>
  courseId
    ? { pathname: '/medicines/[courseId]', params: { courseId } }
    : visitId
      ? { pathname: '/records/[visitId]', params: { visitId } }
      : tabHref('/my-medicines?view=schedule' as Href);

export const medicineHint = ({ courseId, visitId }: Target): string =>
  courseId
    ? '누르면 약 정보를 열어요'
    : visitId
      ? '누르면 받은 진료를 열어요'
      : '누르면 약 시간을 열어요';
