import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSession } from '@/contracts';
import { errorMessage } from '@/lib/errorMessage';
import { today } from '@/lib/format';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import {
  AppText,
  ArtTile,
  Badge,
  Button,
  Checkbox,
  colors,
  EmptyState,
  ErrorState,
  Loading,
  Notice,
  Row,
  Screen,
  Section,
} from '@/ui';
import { dayText, shortDay, timeText } from '@b/lib/time';
import { useNow } from '@b/lib/useNow';

import { dueSlot, type Medicine } from './doses';
import { MedicineSheet } from './MedicineSheet';
import { medicinesKey, useMedicines, useTakeDoses } from './useMedicines';

/** 오늘의 약 시간표와 넣어 둔 약 */
export function MedicinesScreen() {
  const now = useNow();
  const { userId } = useSession();
  useRefreshOnFocus(medicinesKey);
  const { data, error, refetch } = useMedicines(userId);
  const take = useTakeDoses();
  const [editing, setEditing] = useState<Medicine | 'new' | null>(null);

  if (!data || !userId) {
    return error ? (
      <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
    ) : (
      <Loading />
    );
  }
  const doses = data.slots.flatMap((slot) => slot.doses);
  const taken = doses.filter((dose) => dose.taken).length;
  const due = dueSlot(data.slots, now);
  return (
    <Screen>
      {editing ? (
        <MedicineSheet
          medicine={editing === 'new' ? null : editing}
          patientId={userId}
          timed={data.medicines.flatMap(({ course_id }) => course_id ?? [])}
          onClose={() => setEditing(null)}
        />
      ) : null}
      {doses.length === 0 ? (
        <Section>
          <EmptyState
            title="아직 넣은 약이 없어요"
            message="등록한 약을 골라 먹는 시간을 적으면 알려 드려요."
          />
        </Section>
      ) : (
        <Section
          title={dayText(today(now))}
          aside={<Badge label={`${doses.length}번 중 ${taken}번 먹음`} />}
        >
          {take.isError ? <Notice tone="danger" message={errorMessage(take.error)} /> : null}
          <View>
            {data.slots.map((slot, i) => (
              <View key={slot.time} style={styles.slot}>
                <View style={styles.rail}>
                  <View
                    style={[styles.dot, slot.doses.every((dose) => dose.taken) && styles.dotDone]}
                  />
                  {i < data.slots.length - 1 ? <View style={styles.line} /> : null}
                </View>
                <View style={styles.fill}>
                  <View style={styles.head}>
                    <AppText bold tone="primary">
                      {timeText(slot.time)}
                    </AppText>
                    {due?.time === slot.time ? <Badge label="지금 드실 시간" /> : null}
                  </View>
                  {slot.doses.map((dose) => (
                    <Checkbox
                      key={dose.medicine.id}
                      label={dose.medicine.name}
                      caption={dose.medicine.memo}
                      checked={dose.taken}
                      onChange={(value) => take.mutate({ doses: [dose], taken: value })}
                    />
                  ))}
                </View>
              </View>
            ))}
          </View>
          <AppText variant="caption" tone="muted">
            깜빡한 약을 어떻게 할지는 의사나 약사에게 물어보세요.
          </AppText>
        </Section>
      )}
      {data.medicines.length > 0 ? (
        <Section flush title="내 약" count={data.medicines.length}>
          {data.medicines.map((medicine) => (
            <Row
              key={medicine.id}
              left={<ArtTile name="pill" tint="sun" />}
              title={medicine.name}
              caption={[
                medicine.times.map(timeText).join(', '),
                medicine.ends_on ? `${shortDay(medicine.ends_on)}까지` : '',
                medicine.remind ? '알림 켜짐' : '알림 꺼짐',
              ]
                .filter(Boolean)
                .join(' · ')}
              accessibilityLabel={`${medicine.name} 고치기`}
              onPress={() => setEditing(medicine)}
            />
          ))}
        </Section>
      ) : null}
      <Button label="약 시간 추가" icon="plus" onPress={() => setEditing('new')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, paddingBottom: 14 },
  slot: { flexDirection: 'row', gap: 14 },
  rail: { width: 16, alignItems: 'center', paddingTop: 7 },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 3,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  dotDone: { backgroundColor: colors.primary },
  line: { flex: 1, width: 2, marginTop: 4, marginBottom: -5, backgroundColor: colors.ticketLine },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 30 },
});
