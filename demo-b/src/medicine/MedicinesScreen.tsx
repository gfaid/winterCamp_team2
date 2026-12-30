import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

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
import { PersonPicker, usePerson } from '@b/family/PersonPicker';
import { dayText, timeText } from '@b/lib/time';
import { useNow } from '@b/lib/useNow';

import { dueSlot, type Medicine } from './doses';
import { MedicineSheet } from './MedicineSheet';
import { medicinesKey, useMedicines, useTakeDoses } from './useMedicines';

/** 오늘의 약 시간표와 넣어 둔 약. 보호자는 돌보는 사람을 골라 대신 적을 수 있다. */
export function MedicinesScreen({ patientId }: { patientId?: string }) {
  const router = useRouter();
  const now = useNow();
  const person = usePerson('summary', patientId);
  useRefreshOnFocus(medicinesKey);
  const { data, error, refetch } = useMedicines(person.id);
  const take = useTakeDoses();
  const [editing, setEditing] = useState<Medicine | 'new' | null>(null);

  if (!data || !person.id) {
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
    <Screen footer={<Button label="약 추가" icon="plus" onPress={() => setEditing('new')} />}>
      {editing ? (
        <MedicineSheet
          medicine={editing === 'new' ? null : editing}
          patientId={person.id}
          onClose={() => setEditing(null)}
        />
      ) : null}
      <PersonPicker label="누구의 약인가요?" person={person} />
      {doses.length === 0 ? (
        <Section>
          <EmptyState
            title="아직 넣은 약이 없어요"
            message="약을 추가하면 시간에 맞춰 알려 드려요."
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
        <Section
          flush
          title={person.isOther ? `${person.name}님의 약` : '내 약'}
          count={data.medicines.length}
        >
          {data.medicines.map((medicine) => (
            <Row
              key={medicine.id}
              left={<ArtTile name="pill" tint="sun" />}
              title={medicine.name}
              caption={`${medicine.times.map(timeText).join(', ')} · ${
                medicine.remind ? '알림 켜짐' : '알림 꺼짐'
              }`}
              accessibilityLabel={`${medicine.name} 고치기`}
              onPress={() => setEditing(medicine)}
            />
          ))}
        </Section>
      ) : null}
      <Section flush>
        <Row
          left={<ArtTile name="clipboard" tint="orange" />}
          title="처방 내역과 함께 먹는 약 확인"
          caption="진료마다 받은 약을 보고, 함께 드셔도 되는지 확인할 것을 찾아요"
          onPress={() =>
            router.push({
              pathname: '/prescriptions',
              params: person.isOther ? { patientId: person.id } : {},
            } as unknown as Href)
          }
        />
      </Section>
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
