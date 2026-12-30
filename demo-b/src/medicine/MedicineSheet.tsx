import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { errorMessage, unwrap } from '@/lib/errorMessage';
import { supabase } from '@/lib/supabase';
import {
  AppText,
  Button,
  Chips,
  colors,
  ConfirmButton,
  Field,
  Notice,
  Pill,
  Sheet,
  SwitchRow,
} from '@/ui';
import { timeText } from '@b/lib/time';

import { type Medicine, parseTime } from './doses';
import { useDeleteMedicine, useSaveMedicine } from './useMedicines';

const PRESETS = [
  { time: '08:00', label: '아침' },
  { time: '12:30', label: '점심' },
  { time: '18:30', label: '저녁' },
  { time: '21:00', label: '자기 전' },
];

/** 진료 기록에서 본인이 확인한 약. 이름과 먹는 법을 옮겨 적을 때 쓴다. */
function useRecordedMedicines(userId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['recordedMedicines', userId],
    enabled,
    queryFn: async () => {
      const rows = await unwrap(
        supabase
          .from('visit_medications')
          .select('name, dosage, instruction, visits!inner(patient_id)')
          .eq('visits.patient_id', userId)
          .eq('confirmed', true),
      );
      return [
        ...new Map(
          rows.map((row) => [
            row.name,
            { name: row.name, memo: [row.instruction, row.dosage].filter(Boolean).join(' ') },
          ]),
        ).values(),
      ];
    },
  });
}

export function MedicineSheet({
  medicine,
  patientId,
  draft,
  onClose,
}: {
  medicine: Medicine | null;
  /** 약을 먹는 사람 */
  patientId: string;
  /** 처방에서 옮겨 올 때 미리 채울 값 */
  draft?: { name: string; memo: string };
  onClose: () => void;
}) {
  const [name, setName] = useState(medicine?.name ?? draft?.name ?? '');
  const [memo, setMemo] = useState(medicine?.memo ?? draft?.memo ?? '');
  const [times, setTimes] = useState(medicine?.times ?? []);
  const [remind, setRemind] = useState(medicine?.remind ?? true);
  const [custom, setCustom] = useState('');
  const [customError, setCustomError] = useState<string | null>(null);
  const save = useSaveMedicine(patientId);
  const remove = useDeleteMedicine();
  const recorded = useRecordedMedicines(patientId, medicine === null && !draft);

  const toggle = (time: string) =>
    setTimes((now) => (now.includes(time) ? now.filter((t) => t !== time) : [...now, time].sort()));
  const addCustom = () => {
    const time = parseTime(custom);
    if (!time) return setCustomError('오후 3시 30분처럼 적어 주세요.');
    setTimes((now) => [...new Set([...now, time])].sort());
    setCustom('');
    setCustomError(null);
  };
  const failed = save.error ?? remove.error;

  return (
    <Sheet
      title={medicine ? '약 고치기' : '약 추가'}
      onClose={onClose}
      footer={
        <>
          <Button flex label="취소" variant="secondary" onPress={onClose} />
          <Button
            flex
            label="저장"
            disabled={!name.trim() || times.length === 0 || times.length > 6}
            loading={save.isPending}
            onPress={() =>
              save.mutate(
                { id: medicine?.id, name: name.trim(), memo: memo.trim(), times, remind },
                { onSuccess: onClose },
              )
            }
          />
        </>
      }
    >
      {recorded.data && recorded.data.length > 0 ? (
        <View>
          <AppText bold>진료 기록에 있는 약</AppText>
          <Chips
            label="진료 기록에 있는 약"
            options={recorded.data.map((item) => ({ value: item.name, label: item.name }))}
            value={name}
            onChange={(picked) => {
              const found = recorded.data.find((item) => item.name === picked);
              setName(picked);
              setMemo(found?.memo ?? '');
            }}
          />
        </View>
      ) : null}
      <Field label="약 이름" value={name} onChangeText={setName} maxLength={40} />
      <Field
        label="먹는 법"
        placeholder="약 봉투에 적힌 대로 적어 주세요"
        value={memo}
        onChangeText={setMemo}
        maxLength={60}
      />
      <View style={styles.group}>
        <AppText bold>먹는 시간</AppText>
        <View style={styles.wrap}>
          {PRESETS.map(({ time, label }) => (
            <Pill
              key={time}
              label={`${times.includes(time) ? '✓ ' : ''}${label} ${timeText(time)}`}
              variant={times.includes(time) ? 'neutral' : 'outline'}
              pressed={times.includes(time)}
              onPress={() => toggle(time)}
            />
          ))}
          {times
            .filter((time) => !PRESETS.some((preset) => preset.time === time))
            .map((time) => (
              <Pill
                key={time}
                label={`✓ ${timeText(time)}`}
                variant="neutral"
                pressed
                accessibilityLabel={`${timeText(time)} 빼기`}
                onPress={() => toggle(time)}
              />
            ))}
        </View>
        <View style={styles.custom}>
          <View style={styles.fill}>
            <Field
              label="다른 시간"
              placeholder="예: 오후 3시"
              value={custom}
              error={customError}
              onChangeText={(value) => {
                setCustom(value);
                setCustomError(null);
              }}
              onSubmitEditing={addCustom}
            />
          </View>
          <Button label="넣기" variant="secondary" disabled={!custom.trim()} onPress={addCustom} />
        </View>
      </View>
      <View style={styles.switch}>
        <SwitchRow
          label="시간이 되면 알림"
          caption="앱을 열어 두었을 때 알려 드려요"
          value={remind}
          onChange={setRemind}
        />
      </View>
      {failed ? <Notice tone="danger" message={errorMessage(failed)} /> : null}
      {medicine ? (
        <ConfirmButton
          label="이 약 지우기"
          question={`${medicine.name}을(를) 시간표에서 지울까요?`}
          confirmLabel="네, 지울게요"
          loading={remove.isPending}
          onConfirm={() => remove.mutate(medicine.id, { onSuccess: onClose })}
        />
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  group: { gap: 4 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 8 },
  custom: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  fill: { flex: 1 },
  switch: { marginHorizontal: -20, borderTopWidth: 1, borderTopColor: colors.divider },
});
