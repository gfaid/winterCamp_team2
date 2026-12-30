import { View } from 'react-native';

import { AppText, Chips, Field } from '@/ui';

import { DRUGS } from './drugs';
import { searchNames } from './dur';
import { drugsOf } from './safety';
import type { PrescriptionDraft } from './usePrescriptions';

/** 입력하는 동안에는 며칠 치도 글자로 둔다. */
export type DraftText = Omit<PrescriptionDraft, 'days'> & { days: string };
export const EMPTY_DRAFT: DraftText = { name: '', dosage: '', instruction: '', days: '' };

const NAMES = DRUGS.filter((drug) => !drug.generic).map((drug) => drug.name);
/** 아무것도 적지 않았을 때 보여 줄 약. 처방이 겹치는 경우를 시험하기 쉬운 것 */
const EXAMPLES = ['나프록센', '니페디핀', '아세트아미노펜', '심바스타틴', '클래리트로마이신'];

const suggestions = (text: string) => {
  const word = text.trim();
  if (!word) return EXAMPLES;
  if (word.length < 2) return NAMES.filter((name) => name.includes(word)).slice(0, 6);
  return [...new Set([...NAMES.filter((name) => name.includes(word)), ...searchNames(word)])]
    .filter((name) => name !== word)
    .slice(0, 6);
};

/** 적은 이름을 자료에서 어떤 성분으로 찾았는지 */
function knownText(name: string): string | null {
  if (name.trim().length < 2) return null;
  const drugs = drugsOf(name).map((drug) => drug.name);
  return drugs.length > 0
    ? `✓ ${drugs.join(', ')} 성분으로 비교해요`
    : '아직 비교할 수 없는 이름이에요. 봉투의 이름을 그대로 적어 보세요.';
}

const daysOf = (text: string) => {
  const found = /^\s*(\d{1,3})\s*(?:일|일치|일 치)?\s*$/.exec(text);
  const days = Number(found?.[1] ?? 0);
  return days >= 1 && days <= 365 ? days : null;
};
export const isReady = (draft: DraftText) =>
  draft.name.trim() !== '' && (draft.days.trim() === '' || daysOf(draft.days) !== null);
export const toDraft = (draft: DraftText): PrescriptionDraft => ({
  name: draft.name.trim(),
  dosage: draft.dosage.trim(),
  instruction: draft.instruction.trim(),
  days: daysOf(draft.days),
});

export function PrescriptionFields({
  value,
  onChange,
}: {
  value: DraftText;
  onChange: (value: DraftText) => void;
}) {
  const names = suggestions(value.name);
  const known = knownText(value.name);
  return (
    <>
      <View>
        <Field
          label="약 이름"
          placeholder="약 봉투에 적힌 이름"
          value={value.name}
          maxLength={40}
          onChangeText={(name) => onChange({ ...value, name })}
        />
        {known ? (
          <AppText variant="caption" tone="muted" style={{ marginTop: 8 }}>
            {known}
          </AppText>
        ) : null}
        {names.length > 0 ? (
          <>
            {value.name.trim() ? null : (
              <AppText variant="caption" tone="muted" style={{ marginTop: 10 }}>
                골라서 넣을 수도 있어요
              </AppText>
            )}
            <Chips
              label="약 이름 고르기"
              options={names.map((name) => ({ value: name, label: name }))}
              value={value.name}
              onChange={(name) => onChange({ ...value, name })}
            />
          </>
        ) : null}
      </View>
      <Field
        label="한 번에 먹는 양"
        placeholder="예: 250mg 한 알"
        value={value.dosage}
        maxLength={40}
        onChangeText={(dosage) => onChange({ ...value, dosage })}
      />
      <Field
        label="먹는 법"
        placeholder="예: 아침 식사 후"
        value={value.instruction}
        maxLength={60}
        onChangeText={(instruction) => onChange({ ...value, instruction })}
      />
      <Field
        label="며칠 치"
        placeholder="예: 7"
        keyboardType="number-pad"
        value={value.days}
        error={
          value.days.trim() && daysOf(value.days) === null ? '1부터 365까지 적어 주세요.' : null
        }
        onChangeText={(days) => onChange({ ...value, days })}
      />
    </>
  );
}
