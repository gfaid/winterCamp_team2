// 정정할 때와 저장한 뒤 고칠 때 함께 쓰는 입력 칸
import { Columns, Field } from './index';

export type MedicineDraft = { name: string; dosage: string; timesPerDay: string; days: string };

type Values = { name: string; dosage: string; timesPerDay: number | null; days: number | null };

export const toDraft = (values: Values): MedicineDraft => ({
  name: values.name,
  dosage: values.dosage,
  timesPerDay: values.timesPerDay?.toString() ?? '',
  days: values.days?.toString() ?? '',
});

const toNumber = (text: string) =>
  /^\d{1,3}$/.test(text) && Number(text) > 0 ? Number(text) : null;

export const fromDraft = (draft: MedicineDraft): Values => ({
  name: draft.name.trim(),
  dosage: draft.dosage.trim(),
  timesPerDay: toNumber(draft.timesPerDay),
  days: toNumber(draft.days),
});

type Props = {
  draft: MedicineDraft;
  onChange: (draft: MedicineDraft) => void;
  /** 화면 읽기에서 몇 번째 약인지 알린다. */
  position: number;
};

export function MedicineForm({ draft, onChange, position }: Props) {
  const label = (text: string) => `${position}번째 약, ${text}`;
  const digits = (text: string) => text.replace(/\D/g, '');
  return (
    <>
      <Field
        label="약 이름"
        accessibilityLabel={label('약 이름')}
        value={draft.name}
        onChange={(name) => onChange({ ...draft, name })}
        placeholder="처방전에 적힌 대로"
      />
      <Field
        label="한 번에 먹는 양"
        accessibilityLabel={label('한 번에 먹는 양')}
        value={draft.dosage}
        onChange={(dosage) => onChange({ ...draft, dosage })}
        placeholder="예: 1정"
        maxLength={20}
      />
      <Columns>
        <Field
          flex
          label="하루 몇 번"
          accessibilityLabel={label('하루에 몇 번')}
          value={draft.timesPerDay}
          onChange={(value) => onChange({ ...draft, timesPerDay: digits(value) })}
          keyboardType="number-pad"
          maxLength={2}
        />
        <Field
          flex
          label="며칠 치"
          accessibilityLabel={label('며칠 치')}
          value={draft.days}
          onChange={(value) => onChange({ ...draft, days: digits(value) })}
          keyboardType="number-pad"
          maxLength={3}
        />
      </Columns>
    </>
  );
}
