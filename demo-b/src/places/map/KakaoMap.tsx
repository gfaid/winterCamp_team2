import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors } from '@/ui';

import type { Point } from '../geo';
import { type KakaoMapObject, type Overlay, toLatLng } from '../kakao';
import type { Place } from '../places';
import { type MapProps, PIN, pinColor, pinLabel, showsName } from './types';
import { ZoomButton } from './ZoomButton';

const svg = (inner: string) =>
  `<svg width="${PIN.width}" height="${PIN.height}" style="display:block" aria-hidden="true">${inner}</svg>`;

/** 카카오맵 위에 얹는 핀. 가게 이름은 바깥에서 온 글자라 textContent로만 넣는다. */
function pinElement(place: Place, on: boolean, named: boolean, press?: () => void): HTMLElement {
  const color = pinColor(place, on);
  const pill = place.kind === 'pharmacy';
  const element = document.createElement('button');
  element.type = 'button';
  element.disabled = !press;
  element.setAttribute('aria-label', `지도에서 ${pinLabel(place)}`);
  element.setAttribute('aria-pressed', String(on));
  element.style.cssText =
    'position:relative;display:block;width:56px;height:56px;padding:0 6px;border:0;background:none;cursor:pointer';
  element.innerHTML = svg(
    `<path d="${PIN.shape}" fill="${color}" stroke="#fff" stroke-width="2"/><circle cx="22" cy="21" r="10.5" fill="#fff"/><path d="${pill ? PIN.capsule : PIN.cross}" stroke="${color}" stroke-width="${pill ? 6 : 3.6}" stroke-linecap="round"/>`,
  );
  if (named) {
    const name = document.createElement('span');
    name.textContent = place.name;
    name.style.cssText = `pointer-events:none;position:absolute;top:100%;left:50%;transform:translateX(-50%);padding:0 8px;border-radius:8px;background:rgba(255,255,255,.92);color:${colors.text};font:15px/22px PretendardBold,sans-serif;white-space:nowrap`;
    element.append(name);
  }
  if (press) element.addEventListener('click', press);
  return element;
}

function dotElement(): HTMLElement {
  const element = document.createElement('div');
  element.style.cssText =
    'pointer-events:none;width:18px;height:18px;border:3px solid #fff;border-radius:50%;background:#2f6fa3;box-shadow:0 0 0 7px rgba(47,111,163,.2)';
  return element;
}

function pickedElement(): HTMLElement {
  const element = document.createElement('div');
  element.innerHTML = svg(
    `<path d="${PIN.shape}" fill="${colors.accent}" stroke="#fff" stroke-width="2"/><circle cx="22" cy="21" r="8" fill="#fff"/>`,
  );
  return element;
}

/** 카카오맵. useKakao()가 ready일 때만 그린다. */
export function KakaoMap({
  label,
  places,
  selected,
  onSelect,
  fit,
  circle,
  me,
  onPick,
  picked,
  height = 320,
  hideNames,
}: MapProps) {
  const container = useRef<ComponentRef<typeof View>>(null);
  const [map, setMap] = useState<KakaoMapObject | null>(null);
  const handlers = useRef({ onSelect, onPick });
  useEffect(() => {
    handlers.current = { onSelect, onPick };
  });

  useEffect(() => {
    const { maps } = globalThis.kakao!;
    const node = container.current as unknown as HTMLElement;
    const created = new maps.Map(node, { center: toLatLng(me), level: 5 });
    maps.event.addListener(created, 'click', ({ latLng }) =>
      handlers.current.onPick?.({ lat: latLng.getLat(), lng: latLng.getLng() }),
    );
    setMap(created);
    return () => node.replaceChildren();
    // 지도는 한 번만 만든다. 내 위치는 아래에서 따로 옮긴다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fitKey = fit.map((point) => `${point.lat},${point.lng}`).join(' ');
  useEffect(() => {
    if (!map) return;
    const area = new globalThis.kakao!.maps.LatLngBounds();
    for (const pair of fitKey.split(' ')) {
      const [lat = 0, lng = 0] = pair.split(',').map(Number);
      area.extend(toLatLng({ lat, lng }));
    }
    map.relayout();
    map.setBounds(area, 60, 30, 30, 30);
  }, [map, fitKey]);

  useEffect(() => {
    if (!map) return;
    const pins = places.map((place) => {
      const on = place.key === selected;
      const press = handlers.current.onSelect
        ? () => handlers.current.onSelect?.(place.key)
        : undefined;
      return new globalThis.kakao!.maps.CustomOverlay({
        map,
        position: toLatLng(place),
        content: pinElement(place, on, !hideNames && showsName(place, on, places.length), press),
        clickable: true,
        yAnchor: 0.9,
        zIndex: on ? 3 : place.mine ? 2 : 1,
      });
    });
    return () => pins.forEach((pin) => pin.setMap(null));
  }, [map, places, selected, hideNames]);

  useDot(map, me, dotElement);
  useDot(map, picked ?? null, pickedElement);

  useEffect(() => {
    if (!map || !circle) return;
    const area = new globalThis.kakao!.maps.Circle({
      map,
      center: toLatLng(circle),
      radius: circle.radiusM,
      strokeWeight: 2,
      strokeColor: colors.accent,
      strokeOpacity: 1,
      fillColor: colors.primary,
      fillOpacity: 0.18,
    });
    return () => area.setMap(null);
  }, [map, circle]);

  // 카카오맵은 숫자가 작을수록 크게 보인다.
  const zoom = (step: number) => map?.setLevel(map.getLevel() + step, { animate: true });

  return (
    <View accessibilityLabel={label} style={[styles.map, { height }]}>
      <View ref={container} style={StyleSheet.absoluteFill} />
      <View style={styles.zoom}>
        <ZoomButton icon="plus" label="지도 크게" onPress={() => zoom(-1)} />
        <ZoomButton icon="minus" label="지도 작게" onPress={() => zoom(1)} />
      </View>
    </View>
  );
}

/** 지도 위의 점 하나. 자리가 바뀌면 다시 만들지 않고 옮긴다. */
function useDot(map: KakaoMapObject | null, at: Point | null, create: () => HTMLElement) {
  const overlay = useRef<Overlay | null>(null);
  const shown = at !== null;
  const latest = useRef(at);
  useEffect(() => {
    latest.current = at;
    if (at) overlay.current?.setPosition(toLatLng(at));
  }, [at]);
  useEffect(() => {
    if (!map || !shown) return;
    const made = new globalThis.kakao!.maps.CustomOverlay({
      map,
      position: toLatLng(latest.current!),
      content: create(),
      yAnchor: create === pickedElement ? 0.93 : 0.5,
      zIndex: 2,
    });
    overlay.current = made;
    return () => {
      made.setMap(null);
      overlay.current = null;
    };
  }, [map, shown, create]);
}

const styles = StyleSheet.create({
  map: { overflow: 'hidden', borderRadius: 20, isolation: 'isolate' },
  zoom: { position: 'absolute', right: 10, top: 10, gap: 8, zIndex: 10 },
});
