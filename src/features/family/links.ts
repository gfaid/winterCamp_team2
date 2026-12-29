import type { Ward } from '@/contracts/types';

export const RELATIONS = [
  { value: 'child_of', label: '자녀' },
  { value: 'parent_of', label: '부모' },
  { value: 'spouse', label: '배우자' },
  { value: 'other', label: '기타' },
] as const;
export type Relation = (typeof RELATIONS)[number]['value'];
export type Role = 'guardian' | 'ward';

export type Share = { summary: boolean; questions: boolean; audio: boolean; arrival: boolean };

export type FamilyLink = {
  id: string;
  guardianId: string;
  wardId: string;
  guardianName: string;
  wardName: string;
  wardIsMinor: boolean;
  relation: string;
  requestedBy: string;
  status: 'pending' | 'accepted';
  share: Share;
};

/** 보호자가 피보호자에게 어떤 사람인지 */
export const relationLabel = (relation: string) =>
  RELATIONS.find((r) => r.value === relation && r.value !== 'other')?.label ?? '가족';

export function groupLinks(links: FamilyLink[], me: string) {
  return {
    received: links.filter((l) => l.status === 'pending' && l.requestedBy !== me),
    wards: links.filter((l) => l.guardianId === me && (l.status === 'accepted' || l.requestedBy === me)),
    guardians: links.filter((l) => l.wardId === me && (l.status === 'accepted' || l.requestedBy === me)),
  };
}

/** 계약의 useWards(): 요약이나 질문 중 하나라도 공유한, 수락된 연결만 */
export function toWards(links: FamilyLink[], me: string): Ward[] {
  return links
    .filter((l) => l.guardianId === me && l.status === 'accepted' && (l.share.summary || l.share.questions))
    .map((l) => ({ userId: l.wardId, displayName: l.wardName, relation: l.relation }));
}

/** 아직 연결하지 않은 방향. 이미 양쪽 다 연결했으면 빈 배열 */
export function openRoles(links: FamilyLink[], me: string, other: string): Role[] {
  const roles: Role[] = [];
  if (!links.some((l) => l.guardianId === me && l.wardId === other)) roles.push('guardian');
  if (!links.some((l) => l.wardId === me && l.guardianId === other)) roles.push('ward');
  return roles;
}
