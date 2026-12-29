import { useId } from 'react';
import { StyleSheet } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

const LINEAR = {
  sky: [
    [0, '#FFE3C2'],
    [0.42, '#FFECD6'],
    [0.74, '#FFF4E6'],
    [1, '#FFFAF4'],
  ],
  far: [
    [0, '#FBD5AD'],
    [1, '#FEEEDD'],
  ],
  near: [
    [0, '#F7C594'],
    [1, '#FDE3C8'],
  ],
  hill1: [
    [0, '#CFE8C6'],
    [1, '#A6D3A8'],
  ],
  hill2: [
    [0, '#E4F3D9'],
    [1, '#C0E0B9'],
  ],
  sun: [
    [0, '#FFE9AC'],
    [1, '#FFC365'],
  ],
  wall: [
    [0, '#FFFFFF'],
    [1, '#F7EADB'],
  ],
  roof: [
    [0, '#FFC4A8'],
    [1, '#F38B6B'],
  ],
  door: [
    [0, '#F9AB66'],
    [1, '#EC7F2B'],
  ],
  window: [
    [0, '#D6EAF3'],
    [1, '#9CC8DC'],
  ],
} as const;

const STARS = [
  [500, 14, 1.6],
  [560, 60, 2.2],
  [700, 30, 2.6],
  [770, 96, 1.6],
  [860, 50, 1.6],
  [940, 140, 2.6],
] as const;
const TREES = [
  [436, 386, 0.8],
  [768, 370, 0.9],
  [792, 378, 0.65],
  [300, 392, 1],
  [940, 384, 1.1],
] as const;

/** 시안의 하늘과 언덕, 병원 그림 */
export function Scene() {
  const id = useId();
  const paint = (name: keyof typeof LINEAR | 'planet' | 'glow') => `url(#${id}${name})`;
  return (
    <Svg
      viewBox="0 0 1200 460"
      preserveAspectRatio="xMidYMax slice"
      width="100%"
      height="100%"
      style={StyleSheet.absoluteFill}
      aria-hidden
    >
      <Defs>
        {Object.entries(LINEAR).map(([name, stops]) => (
          <LinearGradient key={name} id={`${id}${name}`} x1="0" y1="0" x2="0" y2="1">
            {stops.map(([offset, color]) => (
              <Stop key={offset} offset={offset} stopColor={color} />
            ))}
          </LinearGradient>
        ))}
        <RadialGradient id={`${id}planet`} cx="0.32" cy="0.28" r="0.85">
          <Stop offset={0} stopColor="#FFE2BD" />
          <Stop offset={0.45} stopColor="#FFC27F" />
          <Stop offset={1} stopColor="#F39A4A" />
        </RadialGradient>
        <RadialGradient id={`${id}glow`}>
          <Stop offset={0} stopColor="#FFCF96" stopOpacity={0.75} />
          <Stop offset={1} stopColor="#FFCF96" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect y={-600} width={1200} height={602} fill="#FFE3C2" />
      <Rect width={1200} height={460} fill={paint('sky')} />
      {STARS.map(([x, y, r]) => (
        <Circle key={x} cx={x} cy={y} r={r} fill="#FFC791" opacity={0.8} />
      ))}
      <Circle cx={750} cy={242} r={165} fill={paint('glow')} />
      <G transform="translate(34 6) rotate(-20 716 236)">
        <Path
          d="M566 236a150 34 0 0 1 300 0"
          fill="none"
          stroke="#F7B878"
          strokeWidth={2.5}
          opacity={0.55}
        />
        <Circle cx={716} cy={236} r={88} fill={paint('planet')} />
        <Circle cx={684} cy={212} r={13} fill="#FFF" opacity={0.22} />
        <Circle cx={742} cy={198} r={7} fill="#FFF" opacity={0.22} />
        <Circle cx={752} cy={262} r={17} fill="#E07F2E" opacity={0.25} />
        <Circle cx={700} cy={280} r={8} fill="#E07F2E" opacity={0.22} />
        <Path
          d="M566 236a150 34 0 0 0 300 0"
          fill="none"
          stroke="#F7B878"
          strokeWidth={3.5}
          strokeLinecap="round"
        />
        <Circle cx={610} cy={260} r={9} fill={paint('sun')} />
      </G>
      <G fill="#FFF" opacity={0.85}>
        <Path d="M440 262a15 15 0 0 1 29-5 12 12 0 0 1 18 11h-60a9 9 0 0 1 13-6Z" />
        <Path d="M880 230a18 18 0 0 1 34-6 14 14 0 0 1 21 13h-70a10 10 0 0 1 15-7Z" />
      </G>
      <Path
        d="M0 360 90 290l70 46 110-86 90 74 78-52 92 72 92-64 88 58 100-86 110 82 90-62 90 70 100-50v230H0Z"
        fill={paint('far')}
      />
      <Path
        d="M0 400l130-62 96 50 120-74 96 66 104-40 90 46 130-60 120 58 124-68 110 60 180-52v136H0Z"
        fill={paint('near')}
        opacity={0.85}
      />
      <Path
        d="M0 392c160-46 300 14 470-14s230-46 370-14 230 20 360-10v106H0Z"
        fill={paint('hill1')}
      />
      {TREES.map(([x, y, scale]) => (
        <G key={x} transform={`translate(${x} ${y}) scale(${scale})`}>
          <Rect x={-2} y={-9} width={4} height={12} rx={2} fill="#B98A62" />
          <Ellipse cx={0} cy={-22} rx={11} ry={16} fill="#7DBB8B" />
          <Ellipse cx={-3} cy={-26} rx={5} ry={8} fill="#A8D6AC" opacity={0.8} />
        </G>
      ))}
      <G transform="translate(478 322)">
        <Rect x={0} y={16} width={62} height={46} rx={6} fill={paint('wall')} />
        <Path d="M-5 20 31-4l36 24Z" fill={paint('roof')} />
        <Circle cx={31} cy={13} r={8.5} fill="#FFF" />
        <Path d="M31 8.500v9M26.500 13h9" stroke="#F28C38" strokeWidth={3} strokeLinecap="round" />
        <Rect x={24} y={38} width={14} height={24} rx={5} fill={paint('door')} />
        <Rect x={7} y={30} width={11} height={11} rx={3} fill={paint('window')} />
        <Rect x={44} y={30} width={11} height={11} rx={3} fill={paint('window')} />
      </G>
      <Path d="M0 440c200-50 380-6 560-26s300-40 640 4v42H0Z" fill={paint('hill2')} />
    </Svg>
  );
}
