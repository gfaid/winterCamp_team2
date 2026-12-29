import { type ReactNode, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { colors, type Tint, tints } from './theme';

const GRADIENTS = {
  peach: ['#FFDCB5', '#FFB36B'],
  orange: ['#F9AB66', '#EC7F2B'],
  pink: ['#FFD0C2', '#F59A82'],
  coral: ['#FFC4A8', '#F38B6B'],
  mint: ['#CFE9CF', '#8CC79A'],
  sun: ['#FFE9AC', '#FFC365'],
  white: ['#FFFFFF', '#F7EADB'],
} as const;
type Paint = (name: keyof typeof GRADIENTS) => string;

const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** 시안에 있던 그림. 48 × 48 */
const ART = {
  mic: (p: Paint) => (
    <>
      <Path d="M12 23a12 12 0 0 0 24 0" stroke="#FFB36B" strokeWidth={3.4} {...line} />
      <Path d="M24 35v6M17 42.500h14" stroke="#E67E28" strokeWidth={3.6} {...line} />
      <Rect x={16} y={4} width={16} height={26} rx={8} fill={p('pink')} />
      <Path d="M21 11v7" stroke="#FFF" strokeWidth={3} opacity={0.8} {...line} />
    </>
  ),
  question: (p: Paint) => (
    <>
      <Path d="M20 15h18a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6v6l-7-6H20z" fill={p('sun')} />
      <Path
        d="M11 6h21a7 7 0 0 1 7 7v11a7 7 0 0 1-7 7H20l-8 7v-7h-1a7 7 0 0 1-7-7V13a7 7 0 0 1 7-7Z"
        fill={p('orange')}
      />
      <G fill="#FFF">
        <Circle cx={14} cy={18.5} r={2.3} />
        <Circle cx={21.5} cy={18.5} r={2.3} />
        <Circle cx={29} cy={18.5} r={2.3} />
      </G>
    </>
  ),
  folder: (p: Paint) => (
    <>
      <Path
        d="M5 14a5 5 0 0 1 5-5h8l4 5h16a5 5 0 0 1 5 5v16a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5z"
        fill="#FFC365"
      />
      <Rect x={11} y={12} width={26} height={20} rx={4} fill="#FFF" />
      <Path
        d="M4 23a4 4 0 0 1 4-4h32a4 4 0 0 1 4 4l-2 13a5 5 0 0 1-5 4H11a5 5 0 0 1-5-4z"
        fill={p('sun')}
      />
      <Path d="M24 25v8M20 29h8" stroke="#FFF" strokeWidth={3.2} {...line} />
    </>
  ),
  hospital: (p: Paint) => (
    <>
      <Rect x={4} y={21} width={40} height={22} rx={5} fill={p('peach')} />
      <Rect x={12} y={7} width={24} height={36} rx={6} fill={p('white')} />
      <Circle cx={24} cy={17} r={7} fill={p('pink')} />
      <Path d="M24 13.500v7M20.500 17h7" stroke="#FFF" strokeWidth={2.6} {...line} />
      <Rect x={19} y={31} width={10} height={12} rx={3} fill={p('orange')} />
    </>
  ),
  calendar: (p: Paint) => (
    <>
      <Rect x={5} y={8} width={38} height={35} rx={9} fill={p('white')} />
      <Path d="M5 17a9 9 0 0 1 9-9h20a9 9 0 0 1 9 9v2H5z" fill={p('mint')} />
      <Path d="M15 4.500v8M33 4.500v8" stroke="#5FA673" strokeWidth={3.6} {...line} />
      <Path d="m17 30 5 5 9-10" stroke="#E67E28" strokeWidth={3.8} {...line} />
    </>
  ),
  health: (p: Paint) => (
    <>
      <Path
        d="M24 42C8 32 4 24 5 17 6.500 8 18 5 24 14c6-9 17.500-6 19 3 1 7-3 15-19 25Z"
        fill={p('coral')}
      />
      <Path d="M10 24h7l3-6 6 12 3-6h9" stroke="#FFF" strokeWidth={3} {...line} />
    </>
  ),
  clipboard: (p: Paint) => (
    <>
      <Rect x={9} y={8} width={30} height={35} rx={8} fill={p('peach')} />
      <Rect x={13} y={13} width={22} height={26} rx={4.5} fill="#FFF" />
      <Rect x={17} y={4} width={14} height={9} rx={4.5} fill={p('orange')} />
      <Path d="M24 19v8M20 23h8" stroke="#F59A82" strokeWidth={3.2} {...line} />
      <Path d="M18 33h12" stroke="#FFDCB5" strokeWidth={2.8} {...line} />
    </>
  ),
  pill: (p: Paint) => (
    <>
      <G transform="rotate(-42 24 24)">
        <Rect x={4} y={15} width={38} height={18} rx={9} fill={p('white')} />
        <Path d="M23 15h10a9 9 0 0 1 0 18H23z" fill={p('pink')} />
        <Path d="M12 20h8" stroke="#FFF" strokeWidth={2.6} {...line} />
      </G>
      <Circle cx={36} cy={37} r={7.5} fill={p('sun')} />
      <Path d="M32 37h8" stroke="#FFF" strokeWidth={2.4} {...line} />
    </>
  ),
  stethoscope: (p: Paint) => (
    <>
      <Path d="M11 6v10a9 9 0 0 0 18 0V6" stroke="#E67E28" strokeWidth={3.8} {...line} />
      <Path d="M20 25v7a9 9 0 0 0 18 0v-5" stroke="#FFB36B" strokeWidth={3.8} {...line} />
      <Circle cx={38} cy={22} r={7} fill={p('pink')} />
      <Circle cx={38} cy={22} r={2.6} fill="#FFF" />
    </>
  ),
  leaf: (p: Paint) => (
    <>
      <Path d="M8 40C4 18 18 6 42 7c1 22-10 36-32 30" fill={p('mint')} />
      <Path d="M8 42c4-12 12-19 22-24" stroke="#FFF" strokeWidth={3} {...line} />
    </>
  ),
  shield: (p: Paint) => (
    <>
      <Path
        d="M24 4c5 4 10 5.500 17 6 0 16-4 27-17 34C11 37 7 26 7 10c7-.5 12-2 17-6Z"
        fill={p('mint')}
      />
      <Path d="m16 24 6 6 11-12" stroke="#FFF" strokeWidth={4.2} {...line} />
    </>
  ),
  people: (p: Paint) => (
    <>
      <Circle cx={33} cy={16} r={7} fill={p('sun')} />
      <Path d="M21 41c0-10 5-15 12-15s11 5 11 13a2 2 0 0 1-2 2z" fill={p('sun')} />
      <Circle cx={17} cy={14} r={8.5} fill={p('peach')} />
      <Path
        d="M3 41c0-11 6-16 14-16s14 5 14 16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"
        fill={p('orange')}
      />
    </>
  ),
  bell: (p: Paint) => (
    <>
      <Path d="M19 38a5 5 0 0 0 10 0z" fill={p('orange')} />
      <Path
        d="M24 5c8 0 13 6 13 14v9l4 7a2 2 0 0 1-2 3H9a2 2 0 0 1-2-3l4-7v-9C11 11 16 5 24 5Z"
        fill={p('sun')}
      />
      <Path d="M18 15c1-3 3-4 5-4.500" stroke="#FFF" strokeWidth={3} {...line} />
    </>
  ),
  person: (p: Paint) => (
    <>
      <Circle cx={24} cy={24} r={24} fill={tints.orange} />
      <Circle cx={24} cy={19} r={8} fill={p('peach')} />
      <Path d="M9 42c1-10 7-14 15-14s14 4 15 14a24 24 0 0 1-30 0z" fill={p('orange')} />
    </>
  ),
  check: () => (
    <>
      <Circle cx={24} cy={24} r={24} fill={colors.primary} />
      <Path d="M13 25l7 7 15-16" stroke={colors.onPrimary} strokeWidth={4.6} {...line} />
    </>
  ),
} satisfies Record<string, (paint: Paint) => ReactNode>;

export type ArtName = keyof typeof ART | 'clinic';

/** 색이 있는 그림. clinic은 기존 화면이 부르는 이름이고 병원 그림 타일로 보인다. */
export function Art({ name, size = 44 }: { name: ArtName; size?: number }) {
  // 숨은 화면의 그라데이션을 가리키면 색이 사라지므로 그림마다 이름을 다르게 한다.
  const id = useId();
  if (name === 'clinic') return <ArtTile name="hospital" tint="blue" size={size + 14} />;
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <Defs>
        {Object.entries(GRADIENTS).map(([key, [from, to]]) => (
          <LinearGradient key={key} id={`${id}${key}`} x1="0" y1="0" x2="0.6" y2="1">
            <Stop offset="0" stopColor={from} />
            <Stop offset="1" stopColor={to} />
          </LinearGradient>
        ))}
      </Defs>
      {ART[name]((key) => `url(#${id}${key})`)}
    </Svg>
  );
}

/** 옅은 색 네모 위의 그림 */
export function ArtTile({ name, tint, size = 52 }: { name: ArtName; tint: Tint; size?: number }) {
  return (
    <View
      style={[
        styles.tile,
        { width: size, height: size, borderRadius: size * 0.32, backgroundColor: tints[tint] },
      ]}
    >
      <Art name={name} size={size * 0.62} />
    </View>
  );
}

const PETAL =
  'M-16 0V-16C-17 -21 -19 -28.05 -19 -38.12C-19 -44.96 -15.2 -48 -9.5 -48C-5.13 -48 -1.71 -46 0 -42C1.71 -46 5.13 -48 9.5 -48C15.2 -48 19 -44.96 19 -38.12C19 -28.05 17 -21 16 -16V0Z';

/** 네잎클로버 로고 */
export function Logo({ size = 34 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="-54 -54 108 108" aria-hidden>
      <Path d="M8 8C20 20 26 34 38 40" stroke={colors.primary} strokeWidth={7} {...line} />
      {[0, 90, 180, 270].map((turn) => (
        <Path key={turn} d={PETAL} fill={colors.primary} transform={`rotate(${turn})`} />
      ))}
      <Rect x={-16} y={-16} width={32} height={32} fill={colors.primary} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
});
