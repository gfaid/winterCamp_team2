// 진료 기록 안의 "받은 약"과, 최근 3개월 약과 자동으로 비교한 결과
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { errorMessage } from '@/lib/errorMessage';
import { AppText, Block, Button, ErrorState, Loading, Notice, Pill, Section } from '@/ui';
import { shortDay } from '@b/lib/time';
import { MedicineSheet } from '@b/medicine/MedicineSheet';

import { FindingList } from './FindingList';
import { PrescriptionSheet } from './PrescriptionSheet';
import {
  checkVisit,
  type Prescription,
  useConfirmPrescription,
  usePrescriptions,
} from './usePrescriptions';

/** 약 한 가지: 양, 먹는 법, 기간, 먹었다고 표시한 날 */
export function PrescriptionLines({ prescription }: { prescription: Prescription }) {
  const { item, instruction, days, takenDays, scheduled } = prescription;
  const how = [item.dosage, instruction].filter(Boolean).join(', ');
  return (
    <View>
      <AppText bold variant="bodyLarge">
        {item.name}
      </AppText>
      {how ? <AppText>{how}</AppText> : null}
      <AppText variant="caption" tone="muted">
        {days === null
          ? '며칠 치인지 적지 않았어요'
          : `${days}일 치, ${shortDay(item.from)}부터 ${shortDay(item.to)}까지`}
      </AppText>
      {scheduled ? (
        <AppText variant="caption" tone="muted">
          먹었다고 표시한 날: {takenDays}일
        </AppText>
      ) : null}
      <AppText variant="caption" bold tone={item.confirmed ? 'primary' : 'warning'}>
        {item.confirmed ? '✓ 확인함' : '⚠ 확인 안 됨'}
      </AppText>
    </View>
  );
}

export function PrescriptionSection({
  visitId,
  patientId,
}: {
  visitId: string;
  patientId: string;
}) {
  const { data, error, refetch } = usePrescriptions(patientId);
  const confirm = useConfirmPrescription();
  const [editing, setEditing] = useState<Prescription | 'new' | null>(null);
  const [adding, setAdding] = useState<Prescription | null>(null);

  if (!data) {
    return (
      <Section title="받은 약">
        {error ? (
          <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
        ) : (
          <Loading />
        )}
      </Section>
    );
  }
  const result = checkVisit(data, visitId);
  if (!result) return null;
  const { visit, compared, findings, unknown } = result;
  return (
    <>
      {editing ? (
        <PrescriptionSheet
          visitId={visitId}
          prescription={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
        />
      ) : null}
      {adding ? (
        <MedicineSheet
          medicine={null}
          patientId={patientId}
          draft={{
            name: adding.item.name,
            memo: [adding.instruction, adding.item.dosage].filter(Boolean).join(' '),
          }}
          onClose={() => setAdding(null)}
        />
      ) : null}
      <Section
        flush
        title="받은 약"
        count={visit.prescriptions.length}
        aside="약 봉투와 맞는지 봐 주세요"
      >
        {visit.prescriptions.map((prescription) => (
          <Block key={prescription.item.id}>
            <PrescriptionLines prescription={prescription} />
            <View style={styles.actions}>
              {prescription.item.confirmed ? null : (
                <Pill
                  variant="neutral"
                  label="맞아요"
                  accessibilityLabel={`${prescription.item.name} 맞아요`}
                  disabled={confirm.isPending}
                  onPress={() => confirm.mutate(prescription.item.id)}
                />
              )}
              <Pill
                label="고치기"
                accessibilityLabel={`${prescription.item.name} 받은 약 고치기`}
                onPress={() => setEditing(prescription)}
              />
              {prescription.scheduled ? null : (
                <Pill
                  label="약 시간표에 넣기"
                  accessibilityLabel={`${prescription.item.name} 약 시간표에 넣기`}
                  onPress={() => setAdding(prescription)}
                />
              )}
            </View>
          </Block>
        ))}
        <Block>
          {visit.prescriptions.length === 0 ? (
            <AppText tone="muted">이 진료에서 받은 약이 없어요.</AppText>
          ) : null}
          {confirm.error ? <Notice tone="danger" message={errorMessage(confirm.error)} /> : null}
          <Button
            label="받은 약 추가"
            icon="plus"
            variant="secondary"
            onPress={() => setEditing('new')}
          />
        </Block>
      </Section>
      {visit.prescriptions.length > 0 ? (
        <Section title="함께 먹는 약 확인">
          <AppText tone="muted">
            {compared.length > 0
              ? `이 진료 전 3개월 동안 드신 약과, 드시는 기간이 겹치는 약 ${compared.length}개와 자동으로 비교했어요.`
              : '최근 3개월 동안 드신 다른 약이 없어, 이 진료의 약끼리만 비교했어요.'}
          </AppText>
          <FindingList findings={findings} unknown={unknown} patientId={patientId} />
        </Section>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 8, marginVertical: -6 },
});
