import { useState } from 'react';

import { useSession } from '@/contracts';
import { useLinks } from '@/features/family/api';
import type { Share } from '@/features/family/links';
import { AppText, Chips, Section } from '@/ui';

export type Person = {
  /** 고른 사람. 불러오는 중이면 null */
  id: string | null;
  name: string;
  isOther: boolean;
  options: { value: string; label: string }[];
  pick: (id: string) => void;
};

/** 나와, 이 내용(scope)을 함께 보기로 한 피보호자 가운데 한 사람을 고른다. */
export function usePerson(scope: keyof Share, initial?: string): Person {
  const { userId, displayName } = useSession();
  const links = useLinks();
  const [picked, setPicked] = useState(initial ?? null);
  const wards = (links.data ?? []).filter(
    (link) => link.guardianId === userId && link.status === 'accepted' && link.share[scope],
  );
  const ward = wards.find((link) => link.wardId === picked);
  // 연결을 읽기 전에 내 것을 잠깐 보이지 않게 기다린다.
  const waiting = picked !== null && picked !== userId && !links.data && !links.isError;
  return {
    id: waiting ? null : (ward?.wardId ?? userId),
    name: ward?.wardName ?? displayName,
    isOther: ward !== undefined,
    options: userId
      ? [
          { value: userId, label: '나' },
          ...wards.map((link) => ({ value: link.wardId, label: `${link.wardName}님` })),
        ]
      : [],
    pick: setPicked,
  };
}

/** 돌보는 사람이 있을 때만 보인다. */
export function PersonPicker({ label, person }: { label: string; person: Person }) {
  if (person.options.length < 2 || !person.id) return null;
  return (
    <Section>
      <AppText bold>{label}</AppText>
      <Chips label={label} options={person.options} value={person.id} onChange={person.pick} />
      {person.isOther ? (
        <AppText variant="caption" tone="muted">
          보호자로서 {person.name}님 대신 적고 고칠 수 있어요.
        </AppText>
      ) : null}
    </Section>
  );
}
