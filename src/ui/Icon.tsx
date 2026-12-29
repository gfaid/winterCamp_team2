import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import { artColors, colors } from './theme';

const LINES = {
  back: 'M15 4.5L7.5 12l7.5 7.5',
  right: 'M9 5l7 7-7 7',
  down: 'M6 9.5l6 6 6-6',
  up: 'M6 15l6-6 6 6',
  plus: 'M12 5v14M5 12h14',
  filter: 'M4 7h16M7 12h10M10 17h4',
  bell: 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 21h4',
  search: 'M17 10.5a6.5 6.5 0 1 1-13 0a6.5 6.5 0 1 1 13 0M15.5 15.5L20.5 20.5',
  home: 'M4 11l8-7 8 7v9h-5.5v-6h-5v6H4z',
  records:
    'M6.5 3.5h11A1.5 1.5 0 0 1 19 5v14a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19V5a1.5 1.5 0 0 1 1.5-1.5zM9 8.5h6M9 12.5h6M9 16.5h3',
  pin: 'M12 21s7-6.5 7-11.5a7 7 0 0 0-14 0C5 14.5 12 21 12 21zM14.3 9.5a2.3 2.3 0 1 1-4.6 0a2.3 2.3 0 1 1 4.6 0',
  family:
    'M12.5 8a3.5 3.5 0 1 1-7 0a3.5 3.5 0 1 1 7 0M2.5 20c0-4 2.5-6.5 6.5-6.5s6.5 2.5 6.5 6.5M16 5a3 3 0 0 1 0 6M18 14c2.3.7 3.5 2.7 3.5 6',
} as const;

export type IconName = keyof typeof LINES;

type IconProps = { name: IconName; size?: number; color?: string; strokeWidth?: number };

/** 꾸밈용 선 그림. 뜻은 옆의 글자나 버튼의 라벨이 알려 준다. */
export function Icon({ name, size = 24, color = colors.text, strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <Path
        d={LINES[name]}
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

const ART = {
  mic: (
    <>
      <Rect x="15" y="5" width="14" height="23" rx="7" fill={colors.primary} />
      <Path
        d="M9 21a13 13 0 0 0 26 0M22 34v6M15 40h14"
        stroke={artColors.micStand}
        strokeWidth={3.5}
        strokeLinecap="round"
        fill="none"
      />
    </>
  ),
  question: (
    <>
      <Path
        d="M12 7h20a5 5 0 0 1 5 5v15a5 5 0 0 1-5 5H21l-8 7v-7h-1a5 5 0 0 1-5-5V12a5 5 0 0 1 5-5z"
        fill={artColors.peach}
      />
      <Path
        d="M17.5 16a4.5 4.5 0 1 1 6.5 4c-1.5.8-2 1.5-2 3M22 27.5v.1"
        stroke={colors.primary}
        strokeWidth={3.5}
        strokeLinecap="round"
        fill="none"
      />
    </>
  ),
  hospital: (
    <>
      <Rect x="8" y="10" width="28" height="29" rx="2" fill={artColors.peach} />
      <Rect x="8" y="10" width="28" height="8" fill={colors.primary} />
      <Path d="M22 22v11M16.5 27.5h11" stroke={artColors.cross} strokeWidth={4.5} />
    </>
  ),
  health: (
    <>
      <Rect x="8" y="7" width="28" height="33" rx="3" fill={artColors.peach} />
      <Rect x="15" y="4" width="14" height="7" rx="2" fill={colors.primary} />
      <Path
        d="M22 33c-6-4-8.5-7-8.5-10a4.5 4.5 0 0 1 8.5-2 4.5 4.5 0 0 1 8.5 2c0 3-2.5 6-8.5 10z"
        fill={artColors.heart}
      />
    </>
  ),
  person: (
    <G>
      <Circle cx="22" cy="22" r="22" fill={artColors.personBack} />
      <Circle cx="22" cy="18" r="7" fill={artColors.person} />
      <Path d="M8 39c1-9 6-12 14-12s13 3 14 12a22 22 0 0 1-28 0z" fill={artColors.person} />
    </G>
  ),
  /** 목록 앞에 붙는 병원 표시 */
  clinic: (
    <>
      <Circle cx="22" cy="22" r="22" fill={colors.primary} />
      <Path d="M22 12v20M12 22h20" stroke={colors.onPrimary} strokeWidth={6} />
    </>
  ),
  check: (
    <>
      <Circle cx="22" cy="22" r="22" fill={colors.primary} />
      <Path
        d="M12 22.7l6.6 6.6 13.2-14.3"
        stroke={colors.onPrimary}
        strokeWidth={4.8}
        fill="none"
      />
    </>
  ),
} as const;

/** 색이 있는 그림 */
export function Art({ name, size = 44 }: { name: keyof typeof ART; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 44 44" aria-hidden>
      {ART[name]}
    </Svg>
  );
}
