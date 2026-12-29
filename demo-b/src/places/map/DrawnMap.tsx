import { useMemo, useRef, useState } from 'react';
import { type GestureResponderEvent, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import { AppText, Badge, colors } from '@/ui';

import { bounds, type Offset, offsetFrom, type Point, pointAt } from '../geo';
import { type MapProps, PIN, pinColor, pinLabel, showsName } from './types';
import { ZoomButton } from './ZoomButton';

/** 그림의 가운데(가온내과 자리). 길과 강은 여기서부터의 미터로 그린다. */
const ORIGIN: Point = { lat: 37.5665, lng: 126.978 };
const FAR = 6000;
const lines = (step: number, skip: number) =>
  Array.from({ length: Math.ceil((FAR * 2) / step) }, (_, i) => -FAR + i * step)
    .filter((_, i) => skip === 0 || i % skip !== 0)
    .map((at) => `M${at} ${-FAR}V${FAR}M${-FAR} ${at}H${FAR}`)
    .join('');
const SMALL_ROADS = lines(200, 4);
const BIG_ROADS = lines(800, 0);
const PARKS = [
  [-760, -560, 340, 170],
  [230, 30, 150, 150],
  [-560, 250, 150, 340],
  [830, -760, 330, 330],
  [-1560, 60, 330, 330],
  [1250, 240, 300, 150],
] as const;
const RIVER = `M${-FAR} 1250C-1800 900-900 1050-200 1010S1100 780 1900 960 4000 1500 ${FAR} 1100`;

const PADDING_X = 110;
const PADDING_Y = 100;
const PIN_TOUCH = 56;
const MIN_SCALE = 0.5;
const MAX_SCALE = 12;
const clampScale = (scale: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));

/** 인터넷이나 지도 키가 없을 때 쓰는 그림 지도. 자리와 거리는 실제 좌표대로다. */
export function DrawnMap({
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
  const [width, setWidth] = useState(358);
  /** 손으로 옮기거나 키운 만큼. fit이 바뀌면 처음으로 돌아간다. */
  const fitKey = fit.map((p) => `${p.lat},${p.lng}`).join(' ');
  const [moved, setMoved] = useState({ key: fitKey, x: 0, y: 0, zoom: 1 });
  const move = moved.key === fitKey ? moved : { key: fitKey, x: 0, y: 0, zoom: 1 };

  const box = useMemo(() => bounds(fit), [fit]);
  /** 1픽셀이 몇 미터인지 */
  const base = Math.max(box.width / (width - PADDING_X), box.height / (height - PADDING_Y), 0.8);
  const scale = clampScale(base / move.zoom);
  const center = pointAt(box.center, { x: move.x, y: move.y });

  const toScreen = (point: Point): Offset => {
    const { x, y } = offsetFrom(center, point);
    return { x: width / 2 + x / scale, y: height / 2 - y / scale };
  };
  const pick = ({ nativeEvent }: GestureResponderEvent) => {
    // 웹의 click에는 locationX가 없다. 키보드로 눌렀으면 가운데를 고른다.
    const { offsetX, offsetY, detail } = nativeEvent as unknown as MouseEvent;
    const [x, y] = detail === 0 ? [width / 2, height / 2] : [offsetX, offsetY];
    onPick?.(pointAt(center, { x: (x - width / 2) * scale, y: (height / 2 - y) * scale }));
  };

  // 끄는 동안 값이 계속 바뀌므로, 손을 댄 순간의 값에서 옮긴다.
  const from = useRef({ pageX: 0, pageY: 0, move, scale });
  const press = ({ nativeEvent }: GestureResponderEvent) => {
    from.current = { pageX: nativeEvent.pageX, pageY: nativeEvent.pageY, move, scale };
    return false;
  };
  const dragged = ({ nativeEvent }: GestureResponderEvent) => ({
    dx: nativeEvent.pageX - from.current.pageX,
    dy: nativeEvent.pageY - from.current.pageY,
  });
  const isDrag = (event: GestureResponderEvent) => {
    const { dx, dy } = dragged(event);
    return Math.hypot(dx, dy) > 6;
  };
  const drag = (event: GestureResponderEvent) => {
    const { dx, dy } = dragged(event);
    const { move: start, scale: at } = from.current;
    setMoved({ ...start, x: start.x - dx * at, y: start.y + dy * at });
  };
  const zoom = (times: number) => setMoved({ ...move, zoom: base / clampScale(scale / times) });

  const corner = offsetFrom(ORIGIN, center);
  const meters = [width * scale, height * scale] as const;
  const mine = toScreen(me);
  const target = picked && toScreen(picked);

  return (
    <View
      accessibilityRole="none"
      accessibilityLabel={label}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[styles.map, { height }]}
      onStartShouldSetResponderCapture={press}
      onMoveShouldSetResponderCapture={isDrag}
      onResponderMove={drag}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox={`${corner.x - meters[0] / 2} ${-corner.y - meters[1] / 2} ${meters[0]} ${meters[1]}`}
        style={StyleSheet.absoluteFill}
        aria-hidden
      >
        <Rect x={-FAR * 2} y={-FAR * 2} width={FAR * 4} height={FAR * 4} fill="#F8F2EA" />
        <G transform="rotate(-7)">
          {PARKS.map(([x, y, w, h]) => (
            <Rect key={x} x={x} y={y} width={w} height={h} rx={40} fill="#D9EDD6" />
          ))}
          <Path d={SMALL_ROADS} stroke="#FFFFFF" strokeWidth={22} />
          <Path d={RIVER} stroke="#D3E8F1" strokeWidth={260} fill="none" />
          <Path d={BIG_ROADS} stroke="#FFFFFF" strokeWidth={48} />
          <Path d={BIG_ROADS} stroke="#E9DCCB" strokeWidth={5} strokeDasharray="24 24" />
        </G>
        {circle ? (
          <Circle
            cx={offsetFrom(ORIGIN, circle).x}
            cy={-offsetFrom(ORIGIN, circle).y}
            r={circle.radiusM}
            fill={colors.primary}
            fillOpacity={0.18}
            stroke={colors.accent}
            strokeWidth={2 * scale}
          />
        ) : null}
      </Svg>
      {onPick ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="지도에서 병원 자리 고르기"
          onPress={pick}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <View pointerEvents="none" style={[styles.me, { left: mine.x - 16, top: mine.y - 16 }]}>
        <View style={styles.meDot} />
      </View>
      {places.map((place) => {
        const at = toScreen(place);
        const on = place.key === selected;
        return (
          <Pressable
            key={place.key}
            accessibilityRole="button"
            accessibilityLabel={`지도에서 ${pinLabel(place)}`}
            aria-pressed={on}
            disabled={!onSelect}
            onPress={() => onSelect?.(place.key)}
            style={[
              styles.pin,
              { left: at.x - PIN_TOUCH / 2, top: at.y - 50, zIndex: on ? 3 : place.mine ? 2 : 1 },
            ]}
          >
            <Svg width={PIN.width} height={PIN.height}>
              <Path d={PIN.shape} fill={pinColor(place, on)} stroke="#FFFFFF" strokeWidth={2} />
              <Circle cx={22} cy={21} r={10.5} fill="#FFFFFF" />
              <Path
                d={place.kind === 'pharmacy' ? PIN.capsule : PIN.cross}
                stroke={pinColor(place, on)}
                strokeWidth={place.kind === 'pharmacy' ? 6 : 3.6}
                strokeLinecap="round"
              />
            </Svg>
            {!hideNames && showsName(place, on, places.length) ? (
              <View pointerEvents="none" style={styles.nameLine}>
                <View style={styles.name}>
                  <AppText bold numberOfLines={1} style={styles.nameText}>
                    {place.name}
                  </AppText>
                </View>
              </View>
            ) : null}
          </Pressable>
        );
      })}
      {target ? (
        <View
          pointerEvents="none"
          style={[styles.pin, { left: target.x - PIN_TOUCH / 2, top: target.y - 50 }]}
        >
          <Svg width={PIN.width} height={PIN.height}>
            <Path d={PIN.shape} fill={colors.accent} stroke="#FFFFFF" strokeWidth={2} />
            <Circle cx={22} cy={21} r={8} fill="#FFFFFF" />
          </Svg>
        </View>
      ) : null}
      <View pointerEvents="none" style={styles.badge}>
        <Badge label="그린 지도" />
      </View>
      <View style={styles.zoom}>
        <ZoomButton icon="plus" label="지도 크게" onPress={() => zoom(1.6)} />
        <ZoomButton icon="minus" label="지도 작게" onPress={() => zoom(1 / 1.6)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  map: {
    overflow: 'hidden',
    borderRadius: 26,
    backgroundColor: '#F8F2EA',
    // 지도 안의 핀이 위에 뜨는 창을 가리지 않게 한다.
    isolation: 'isolate',
    // @ts-expect-error 웹에서만 쓴다. 손가락으로 끌면 화면 대신 지도가 움직인다.
    touchAction: 'none',
    userSelect: 'none',
  },
  me: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(47,111,163,.2)',
    zIndex: 3,
  },
  meDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    backgroundColor: '#2F6FA3',
  },
  pin: { position: 'absolute', width: PIN_TOUCH, height: PIN_TOUCH, alignItems: 'center' },
  // 이름은 핀보다 넓지만, 옆 핀을 누를 수 있게 누르는 자리에는 넣지 않는다.
  nameLine: { position: 'absolute', top: 52, left: -42, right: -42, alignItems: 'center' },
  name: {
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,.92)',
  },
  nameText: { fontSize: 15, lineHeight: 22 },
  badge: { position: 'absolute', top: 14, left: 14 },
  zoom: { position: 'absolute', right: 10, top: 10, gap: 8, zIndex: 4 },
});
