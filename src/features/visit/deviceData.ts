/** 계정이 바뀌거나 지워질 때 이 휴대폰에 남은 진료 자료를 정리한다. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { fetchHospitals } from './arrival/data';
import { stopArrivalGeofencing, syncArrivalGeofences } from './arrival/geofencing';
import { forgetUploads } from './finish';
import { recordingFile } from './recorder';

/** 로그인하면 그 사람의 병원으로 도착 감시를 다시 켠다. 목록을 못 읽으면 그대로 둔다. */
export async function resumeArrivalAlerts(userId: string): Promise<void> {
  if (Platform.OS === 'web') return;
  await syncArrivalGeofences(await fetchHospitals(userId));
}

/**
 * 로그아웃할 때 부른다. 다음 사람에게 도착 알림이 가거나 지난 진료 내용이 남지 않게 한다.
 * 아직 올리지 못한 녹음과 문장은 그 사람이 다시 로그인하면 올릴 수 있게 남긴다.
 */
export async function clearVisitCache(): Promise<void> {
  await stopArrivalGeofencing();
  const keys = await AsyncStorage.getAllKeys();
  await AsyncStorage.multiRemove(
    keys.filter((key) => key.startsWith('visit:context:') || key.startsWith('arrival.lastNotified.')),
  );
}

/** 계정을 지운 뒤 부른다. 올리지 못한 녹음과 문장까지 모두 지운다. */
export async function eraseVisitData(patientId: string, visitIds: string[]): Promise<void> {
  await forgetUploads(patientId);
  await AsyncStorage.multiRemove(visitIds.map((id) => `visit:segments:${id}`));
  if (Platform.OS === 'web') return;
  for (const id of visitIds) {
    const file = recordingFile(id);
    if (file.exists) file.delete();
  }
}
