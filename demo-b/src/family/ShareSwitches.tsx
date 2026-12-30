import type { Share } from '@/features/family/links';
import { SwitchRow } from '@/ui';

const SHARES: { key: keyof Share; label: string; caption: string }[] = [
  {
    key: 'summary',
    label: '진료 요약, 약, 일정',
    caption: '보호자가 대신 적고 고칠 수 있어요. 대화 전체 글은 보이지 않아요',
  },
  { key: 'questions', label: '물어볼 질문', caption: '보호자가 질문을 담고 지울 수 있어요' },
  { key: 'arrival', label: '병원 도착 알림', caption: '병원에 도착하면 알려 줘요' },
  { key: 'audio', label: '진료 녹음', caption: '켜야만 들을 수 있어요. 지울 수는 없어요' },
];

/** 연결할 때의 기본값. DB의 기본값과 같다. */
export const DEFAULT_SHARE: Share = {
  summary: true,
  questions: true,
  audio: false,
  arrival: false,
};

/** 무엇을 보여 줄지 고르는 스위치. Section(flush) 안에 둔다. */
export function ShareSwitches({
  value,
  onChange,
}: {
  value: Share;
  onChange: (share: Share) => void;
}) {
  return SHARES.map(({ key, label, caption }) => (
    <SwitchRow
      key={key}
      label={label}
      caption={caption}
      value={value[key]}
      onChange={(on) => onChange({ ...value, [key]: on })}
    />
  ));
}
