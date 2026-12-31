// 카카오맵 JavaScript API. 문서: https://apis.map.kakao.com/web/documentation/
import { useSyncExternalStore } from 'react';

import { distanceM, NEAR_M, type Point } from './geo';
import { departmentsOf, type Place } from './places';

type LatLng = { getLat(): number; getLng(): number };
export type Overlay = {
  setMap(map: KakaoMapObject | null): void;
  setPosition(position: LatLng): void;
};
export type KakaoMapObject = {
  setBounds(bounds: object, ...padding: number[]): void;
  relayout(): void;
  getLevel(): number;
  setLevel(level: number, options?: { animate: boolean }): void;
};
type KakaoPlace = {
  id: string;
  place_name: string;
  category_name: string;
  category_group_code: string;
  phone: string;
  address_name: string;
  road_address_name: string;
  x: string;
  y: string;
};
type KakaoMaps = {
  load(ready: () => void): void;
  LatLng: new (lat: number, lng: number) => LatLng;
  LatLngBounds: new () => { extend(point: LatLng): void };
  Map: new (container: HTMLElement, options: { center: LatLng; level: number }) => KakaoMapObject;
  CustomOverlay: new (options: {
    map: KakaoMapObject;
    position: LatLng;
    content: HTMLElement;
    clickable?: boolean;
    xAnchor?: number;
    yAnchor?: number;
    zIndex?: number;
  }) => Overlay;
  Circle: new (options: {
    map: KakaoMapObject;
    center: LatLng;
    radius: number;
    strokeWeight: number;
    strokeColor: string;
    strokeOpacity: number;
    fillColor: string;
    fillOpacity: number;
  }) => { setMap(map: KakaoMapObject | null): void };
  event: {
    addListener(
      target: KakaoMapObject,
      type: 'click',
      handler: (event: { latLng: LatLng }) => void,
    ): void;
  };
  services: {
    Status: { OK: string; ZERO_RESULT: string };
    SortBy: { DISTANCE: string };
    Places: new () => {
      keywordSearch(
        keyword: string,
        done: (result: KakaoPlace[], status: string) => void,
        options: { category_group_code: string; location: LatLng; radius: number; sort?: string },
      ): void;
    };
  };
};

declare global {
  var kakao: { maps: KakaoMaps } | undefined;
}

export type KakaoStatus = 'off' | 'loading' | 'ready' | 'failed';

/** 키는 index.html 위쪽의 meta에 적는다. 등록한 사이트에서만 쓸 수 있는, 공개되는 키다. */
const appKey = () =>
  document.querySelector('meta[name="kakao-map-key"]')?.getAttribute('content')?.trim() ?? '';

const WAIT_MS = 8000;
let status: KakaoStatus = 'off';
let started = false;
const listeners = new Set<() => void>();

function settle(next: KakaoStatus) {
  if (status === 'ready' || status === 'failed') return;
  status = next;
  listeners.forEach((listener) => listener());
}

function start() {
  const key = appKey();
  if (started || !key) return;
  started = true;
  settle('loading');
  const script = document.createElement('script');
  script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(key)}&libraries=services&autoload=false`;
  script.onload = () => globalThis.kakao?.maps.load(() => settle('ready'));
  script.onerror = () => settle('failed');
  document.head.append(script);
  setTimeout(() => settle('failed'), WAIT_MS);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  start();
  return () => void listeners.delete(listener);
}

/** 키가 없거나 열지 못하면 화면은 그린 지도를 쓴다. */
export const useKakao = () => useSyncExternalStore(subscribe, () => status);

export const toLatLng = ({ lat, lng }: Point) => new globalThis.kakao!.maps.LatLng(lat, lng);

const HOSPITAL = 'HP8';
const PHARMACY = 'PM9';

const toPlace = (item: KakaoPlace): Place => ({
  key: `k-${item.id}`,
  kind: item.category_group_code === PHARMACY ? 'pharmacy' : 'hospital',
  hospitalId: null,
  name: item.place_name,
  address: item.road_address_name || item.address_name,
  phone: item.phone,
  lat: Number(item.y),
  lng: Number(item.x),
  departments: departmentsOf(item.place_name, item.category_name),
  sample: false,
  mine: null,
});

function search(keyword: string, code: string, me: Point, nearest: boolean): Promise<Place[]> {
  const { Places, SortBy, Status } = globalThis.kakao!.maps.services;
  return new Promise((resolve, reject) => {
    new Places().keywordSearch(
      keyword,
      (result, state) => {
        if (state === Status.OK) resolve(result.map(toPlace));
        else if (state === Status.ZERO_RESULT) resolve([]);
        else reject(new Error('kakao_search_failed'));
      },
      {
        category_group_code: code,
        location: toLatLng(me),
        radius: NEAR_M,
        ...(nearest ? { sort: SortBy.DISTANCE } : {}),
      },
    );
  });
}

/** 카카오맵에서 병원과 약국만 찾는다. 찾는 말이 없으면 내 위치에서 가까운 곳을 찾는다. */
export async function searchKakao(keyword: string, me: Point): Promise<Place[]> {
  const [hospitals, pharmacies] = await Promise.all([
    search(keyword || '병원', HOSPITAL, me, !keyword),
    search(keyword || '약국', PHARMACY, me, !keyword),
  ]);
  // 카카오는 이름이 잘 맞는 순서로 준다. 찾아가야 하므로 가까운 순서로 바꾼다.
  return [...hospitals, ...pharmacies].sort((a, b) => distanceM(me, a) - distanceM(me, b));
}

export type Travel = 'walk' | 'traffic' | 'car';

/** 카카오맵 길찾기 주소. 키 없이 쓸 수 있다. */
export function directionsUrl(place: Place, by: Travel, me: Point): string {
  const spot = (name: string, { lat, lng }: Point) =>
    `${encodeURIComponent(name.replace(/[,/]/g, ' '))},${lat},${lng}`;
  return `https://map.kakao.com/link/by/${by}/${spot('내 위치', me)}/${spot(place.name, place)}`;
}
