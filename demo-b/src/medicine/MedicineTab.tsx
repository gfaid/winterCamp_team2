import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ConsentGate } from '@/features/medicines/ConsentGate';
import { ScheduleScreen } from '@/features/medicines/ScheduleScreen';
import { Button, Segments } from '@/ui';
import { PrescriptionsScreen } from '@b/prescriptions/PrescriptionsScreen';

import { MedicinesScreen } from './MedicinesScreen';
import { NowScreen } from './NowScreen';

type MedicineView = 'now' | 'schedule' | 'courses' | 'prescriptions';
const VIEWS: { value: MedicineView; label: string }[] = [
  { value: 'now', label: '먹는 약' },
  { value: 'schedule', label: '약 시간' },
  { value: 'courses', label: '약 일정' },
  { value: 'prescriptions', label: '처방 확인' },
];

/** 약에 관한 것을 모은 탭. 다른 화면에서 바로 열 수 있게 고른 것을 주소에 둔다. */
export function MedicineTab() {
  const router = useRouter();
  const { view } = useLocalSearchParams<{ view?: string }>();
  const value = VIEWS.find((option) => option.value === view)?.value ?? 'now';
  return (
    <View style={styles.fill}>
      <View style={styles.head}>
        <Segments
          label="복약 보기"
          options={VIEWS}
          value={value}
          onChange={(next) => router.setParams({ view: next })}
        />
        {value === 'courses' ? (
          <Button
            variant="outline"
            label="기능 확인하기 (시험용)"
            onPress={() => router.push('/medicines/try' as Href)}
          />
        ) : null}
      </View>
      {value === 'now' ? <NowScreen /> : null}
      {value === 'schedule' ? <MedicinesScreen /> : null}
      {value === 'courses' ? (
        <ConsentGate>
          <ScheduleScreen />
        </ConsentGate>
      ) : null}
      {value === 'prescriptions' ? <PrescriptionsScreen /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  head: { paddingHorizontal: 16, paddingBottom: 12, gap: 10 },
});
