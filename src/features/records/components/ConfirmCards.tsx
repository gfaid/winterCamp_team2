// 약과 다음 진료일. 본인이 확인하기 전에는 "확인 안 됨"으로 보인다 (계약 6절 3항).
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Block, Button, Field, Section } from '@/ui';

import { confirmMedication, confirmNextVisit } from '../api/recordActions';
import type { Medication } from '../api/recordDetail';
import { formatDate, isValidDate } from '../model/format';

type Common = { isOwner: boolean; onSaved: () => void };

function Status({ confirmed }: { confirmed: boolean }) {
  return (
    <AppText variant="caption" bold tone={confirmed ? 'primary' : 'warning'}>
      {confirmed ? '✓ 확인함' : '⚠ 확인 안 됨'}
    </AppText>
  );
}

export function MedicationCard({ med, isOwner, onSaved }: Common & { med: Medication }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(med);
  const save = useMutation({
    mutationFn: (changes: Parameters<typeof confirmMedication>[1]) =>
      confirmMedication(med.id, changes),
    onSuccess: () => {
      setEditing(false);
      onSaved();
    },
  });

  return (
    <Block>
      <View>
        <AppText variant="caption" tone="muted">
          약 이름
        </AppText>
        <AppText variant="key">{med.name}</AppText>
        {med.dosage ? <AppText>한 번에: {med.dosage}</AppText> : null}
        {med.instruction ? <AppText>먹는 법: {med.instruction}</AppText> : null}
        <Status confirmed={med.confirmed} />
      </View>

      {isOwner && editing ? (
        <>
          <Field
            label="약 이름"
            value={draft.name}
            onChangeText={(name) => setDraft({ ...draft, name })}
          />
          <Field
            label="한 번에 먹는 양"
            value={draft.dosage}
            onChangeText={(dosage) => setDraft({ ...draft, dosage })}
          />
          <Field
            label="먹는 법"
            value={draft.instruction}
            onChangeText={(instruction) => setDraft({ ...draft, instruction })}
          />
          <Button
            variant="secondary"
            label="저장"
            disabled={!draft.name.trim()}
            loading={save.isPending}
            onPress={() =>
              save.mutate({
                name: draft.name.trim(),
                dosage: draft.dosage.trim(),
                instruction: draft.instruction.trim(),
              })
            }
          />
          <Button variant="secondary" label="취소" onPress={() => setEditing(false)} />
        </>
      ) : null}

      {isOwner && !editing ? (
        <View style={styles.row}>
          {!med.confirmed ? (
            <Button
              flex
              variant="outline"
              label="맞아요"
              accessibilityLabel={`${med.name} 맞아요`}
              loading={save.isPending}
              onPress={() => save.mutate({})}
            />
          ) : null}
          <Button
            flex
            variant="secondary"
            label="수정"
            accessibilityLabel={`${med.name} 수정`}
            onPress={() => setEditing(true)}
          />
        </View>
      ) : null}
      {save.error ? <AppText tone="danger">{save.error.message}</AppText> : null}
    </Block>
  );
}

export function NextVisitCard({
  visitId,
  date,
  confirmed,
  isOwner,
  onSaved,
}: Common & { visitId: string; date: string | null; confirmed: boolean }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(date ?? '');
  const save = useMutation({
    mutationFn: (value: string) => confirmNextVisit(visitId, value),
    onSuccess: () => {
      setEditing(false);
      onSaved();
    },
  });

  return (
    <Section title="다음 진료일">
      <View>
        <AppText variant={date ? 'key' : 'body'}>
          {date ? formatDate(date) : '정해진 날짜가 없어요'}
        </AppText>
        {date ? <Status confirmed={confirmed} /> : null}
      </View>

      {isOwner && editing ? (
        <>
          <Field
            label="날짜 (예: 2026-06-20)"
            value={draft}
            onChangeText={setDraft}
            error={draft && !isValidDate(draft) ? '날짜를 2026-06-20처럼 적어 주세요.' : null}
          />
          <Button
            variant="secondary"
            label="저장"
            disabled={!isValidDate(draft)}
            loading={save.isPending}
            onPress={() => save.mutate(draft)}
          />
          <Button variant="secondary" label="취소" onPress={() => setEditing(false)} />
        </>
      ) : null}

      {isOwner && !editing ? (
        <View style={styles.row}>
          {date && !confirmed ? (
            <Button
              flex
              variant="outline"
              label="맞아요"
              accessibilityLabel="다음 진료일 맞아요"
              loading={save.isPending}
              onPress={() => save.mutate(date)}
            />
          ) : null}
          <Button
            flex
            variant="secondary"
            label={date ? '날짜 수정' : '날짜 적기'}
            onPress={() => setEditing(true)}
          />
        </View>
      ) : null}
      {save.error ? <AppText tone="danger">{save.error.message}</AppText> : null}
    </Section>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: 8 } });
