import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Segments } from '@/ui';
import { PrescriptionsScreen } from '@b/prescriptions/PrescriptionsScreen';

import { MedicinesScreen } from './MedicinesScreen';

type MedicineView = 'schedule' | 'prescriptions';
const VIEWS: { value: MedicineView; label: string }[] = [
  { value: 'schedule', label: '약 시간' },
  { value: 'prescriptions', label: '처방과 약 확인' },
];

/** 약에 관한 것을 모은 탭. 다른 화면에서 바로 열 수 있게 고른 것을 주소에 둔다. */
export function MedicineTab() {
  const router = useRouter();
  const { view } = useLocalSearchParams<{ view?: string }>();
  const value: MedicineView = view === 'prescriptions' ? 'prescriptions' : 'schedule';
  return (
    <View style={styles.fill}>
      <View style={styles.head}>
        <Segments
          label="복약 보기"
          options={VIEWS}
          value={value}
          onChange={(next) => router.setParams({ view: next })}
        />
      </View>
      {value === 'schedule' ? <MedicinesScreen /> : <PrescriptionsScreen />}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  head: { paddingHorizontal: 16, paddingBottom: 12 },
});
