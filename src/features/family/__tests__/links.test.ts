import { type FamilyLink, groupLinks, openRoles, relationLabel, toWards } from '../links';

const link = (values: Partial<FamilyLink>): FamilyLink => ({
  id: 'l',
  guardianId: 'me',
  wardId: 'mom',
  guardianName: '김영수',
  wardName: '김순자',
  wardIsMinor: false,
  relation: 'child_of',
  requestedBy: 'me',
  status: 'accepted',
  share: { summary: true, questions: true, audio: false, arrival: false },
  ...values,
});

test('useWards는 수락됐고 요약이나 질문을 공유한 사람만 돌려준다', () => {
  const off = { summary: false, questions: false, audio: true, arrival: true };
  const wards = toWards(
    [
      link({}),
      link({ wardId: 'questions-only', share: { ...off, questions: true } }),
      link({ wardId: 'all-off', share: off }),
      link({ wardId: 'waiting', status: 'pending' }),
      link({ guardianId: 'mom', wardId: 'me' }),
    ],
    'me',
  );
  expect(wards.map((w) => w.userId)).toEqual(['mom', 'questions-only']);
  expect(wards[0]).toEqual({ userId: 'mom', displayName: '김순자', relation: 'child_of' });
});

test('받은 요청과 보낸 요청을 나눈다', () => {
  const sent = link({ id: 'sent', status: 'pending' });
  const received = link({ id: 'received', status: 'pending', guardianId: 'wife', wardId: 'me', requestedBy: 'wife' });
  const groups = groupLinks([sent, received], 'me');
  expect(groups.received).toEqual([received]);
  expect(groups.wards).toEqual([sent]);
  expect(groups.guardians).toEqual([]);
});

test('연결하지 않은 방향만 요청할 수 있다', () => {
  expect(openRoles([], 'me', 'mom')).toEqual(['guardian', 'ward']);
  expect(openRoles([link({})], 'me', 'mom')).toEqual(['ward']);
  expect(openRoles([link({}), link({ guardianId: 'mom', wardId: 'me' })], 'me', 'mom')).toEqual([]);
  expect(relationLabel('other')).toBe('가족');
});
