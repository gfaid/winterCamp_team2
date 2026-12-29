import type { LocationRegion } from 'expo-location';

/** iOS는 앱 하나가 감시할 수 있는 영역이 20개까지다. */
export const MAX_REGIONS = 20;
/** DB 제약(user_hospitals.radius_m)과 같다. */
export const MIN_RADIUS_M = 100;
export const MAX_RADIUS_M = 500;
export const DEFAULT_RADIUS_M = 150;
export const RADIUS_STEP_M = 50;

export type ArrivalHospital = {
  hospitalId: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  radiusM: number;
  alertEnabled: boolean;
};

export function clampRadius(radiusM: number): number {
  if (!Number.isFinite(radiusM)) return DEFAULT_RADIUS_M;
  return Math.min(MAX_RADIUS_M, Math.max(MIN_RADIUS_M, Math.round(radiusM)));
}

/** 알림을 켠 병원만 감시 영역으로 바꾼다. 영역 식별자는 병원 id다. */
export function buildRegions(hospitals: readonly ArrivalHospital[]): LocationRegion[] {
  return hospitals
    .filter((h) => h.alertEnabled && Number.isFinite(h.lat) && Number.isFinite(h.lng))
    .slice(0, MAX_REGIONS)
    .map((h) => ({
      identifier: h.hospitalId,
      latitude: h.lat,
      longitude: h.lng,
      radius: clampRadius(h.radiusM),
      notifyOnEnter: true,
      notifyOnExit: false,
    }));
}
