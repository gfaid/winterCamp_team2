// 내 위치. 처음에는 예시 위치를 쓰고, 사용자가 버튼을 누르면 브라우저에 실제 위치를 묻는다.
// 위치는 저장하지 않는다. 카카오맵에서 가까운 병원을 찾거나 길찾기를 열 때만 카카오에 보낸다.
import { useSyncExternalStore } from 'react';

import { ME, type Point } from './geo';

export type LocationStatus =
  /** 예시 위치를 쓰는 중 */
  | 'sample'
  | 'finding'
  /** 실제 위치를 쓰는 중 */
  | 'real'
  /** 사용자나 브라우저가 막았다. */
  | 'blocked'
  /** https가 아니라 브라우저가 위치를 주지 않는다. */
  | 'insecure'
  | 'failed';
type State = { me: Point; real: boolean; status: LocationStatus };

const SAMPLE: State = { me: ME, real: false, status: 'sample' };
/** 다음에 열 때도 실제 위치로 시작할지. 위치 자체는 적지 않는다. */
const CHOICE = 'caremate.use-my-location';
const WAIT_MS = 15_000;
const REUSE_MS = 60_000;

let state = SAMPLE;
let started = false;
/** 찾는 도중에 예시 위치로 돌아가면 늦게 온 답은 버린다. */
let asked = 0;
const listeners = new Set<() => void>();

function set(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

function remember(on: boolean) {
  try {
    if (on) localStorage.setItem(CHOICE, 'on');
    else localStorage.removeItem(CHOICE);
  } catch {
    // 저장소를 막아 둔 브라우저에서는 이번에만 쓴다.
  }
}

const chosen = () => {
  try {
    return localStorage.getItem(CHOICE) === 'on';
  } catch {
    return false;
  }
};

export function findMe() {
  if (!globalThis.isSecureContext) return set({ status: 'insecure' });
  if (!navigator.geolocation) return set({ status: 'failed' });
  const turn = ++asked;
  set({ status: 'finding' });
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      if (turn !== asked) return;
      remember(true);
      set({ me: { lat: coords.latitude, lng: coords.longitude }, real: true, status: 'real' });
    },
    ({ code, PERMISSION_DENIED }) => {
      if (turn !== asked) return;
      // 막혔으면 다음에 열 때 다시 묻지 않는다.
      if (code === PERMISSION_DENIED) remember(false);
      set({ status: code === PERMISSION_DENIED ? 'blocked' : 'failed' });
    },
    { enableHighAccuracy: true, timeout: WAIT_MS, maximumAge: REUSE_MS },
  );
}

export function backToSample() {
  asked += 1;
  remember(false);
  set(SAMPLE);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!started) {
    started = true;
    if (chosen()) findMe();
  }
  return () => void listeners.delete(listener);
}

export const useMyLocation = () => useSyncExternalStore(subscribe, () => state);
