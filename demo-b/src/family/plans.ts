// 요금제 설명. 값과 구성은 팀이 정하기 전의 예시다.
import type { Plan } from '@/features/family/api';

export type PricePlan = {
  /** 함께 쓰는 인원. 1이면 가족 플랜 없이 혼자 쓴다. */
  size: 1 | 2 | 4;
  name: string;
  price: string;
  about: string;
  features: string[];
};

export const PRICE_PLANS: PricePlan[] = [
  {
    size: 1,
    name: '혼자',
    price: '무료',
    about: '내 진료만 기록할 때',
    features: ['진료 녹음과 쉬운 요약', '물어볼 질문 담기', '약 시간과 일정'],
  },
  {
    size: 2,
    name: '둘이',
    price: '월 3,900원',
    about: '부모님이나 배우자와 함께',
    features: [
      '혼자 요금제의 모든 기능',
      '나를 포함해 2명',
      '요약과 질문 함께 보기',
      '가족 공지와 대화',
    ],
  },
  {
    size: 4,
    name: '가족',
    price: '월 6,900원',
    about: '온 가족이 함께',
    features: ['둘이 요금제의 모든 기능', '나를 포함해 4명까지'],
  },
];

export const currentSize = (plan: Plan | null) => plan?.maxMembers ?? 1;

export const planName = (plan: Plan | null) =>
  PRICE_PLANS.find((item) => item.size === currentSize(plan))?.name ?? `${currentSize(plan)}명`;
