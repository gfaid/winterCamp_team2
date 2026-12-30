import { useSession } from '@/contracts';
import { useLinks } from '@/features/family/api';

export type Person = {
  /** 불러오는 중이면 null */
  id: string | null;
  name: string;
  isOther: boolean;
};

/** 화면에 보일 사람. 주소에 피보호자가 적혀 있으면(푸시를 눌러 온 경우) 그 사람, 아니면 나 */
export function usePerson(patientId?: string): Person {
  const { userId, displayName } = useSession();
  const links = useLinks();
  const link =
    patientId === userId
      ? undefined
      : links.data?.find((item) => item.guardianId === userId && item.wardId === patientId);
  // 관계를 읽기 전에 내 것을 잠깐 보이지 않게 기다린다.
  const waiting = patientId && patientId !== userId && !links.data && !links.isError;
  return {
    id: waiting ? null : (link?.wardId ?? userId),
    name: link?.wardName ?? displayName,
    isOther: link !== undefined,
  };
}
