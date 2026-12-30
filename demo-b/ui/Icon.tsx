import Svg, { Path } from 'react-native-svg';

import { colors } from './theme';

const LINES = {
  back: 'm15 5-7 7 7 7',
  right: 'm9 5 7 7-7 7',
  down: 'm5 9 7 7 7-7',
  up: 'm5 15 7-7 7 7',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  close: 'M6 6l12 12M18 6 6 18',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  filter: 'M4 7h16M7 12h10M10 17h4',
  bell: 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.500 2h-15zM10 21h4',
  search: 'M17 10.500a6.500 6.500 0 1 1-13 0a6.500 6.500 0 1 1 13 0M15.500 15.500L20.500 20.500',
  home: 'M4 10.500 12 4l8 6.500V19a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 19zM9.500 20.500v-5.500h5v5.500',
  records: 'M4 12a8 8 0 1 0 2.500-5.800M4 4.500V8.500h4M12 8v4.300l3 1.700',
  visit:
    'M9 4.500H7A2 2 0 0 0 5 6.500V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V6.500a2 2 0 0 0-2-2h-2M10 3h4a1 1 0 0 1 1 1v2H9V4a1 1 0 0 1 1-1zM12 10.500v6M9 13.500h6',
  calendar:
    'M6 5.500h12a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7.500a2 2 0 0 1 2-2zM4 10.500h16M8.500 3.500v4M15.500 3.500v4',
  pill: 'M10.500 20.500a4.950 4.950 0 0 1-7-7l10-10a4.950 4.950 0 0 1 7 7zM8.500 8.500l7 7',
  user: 'M12 11.500a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.500 20.500c.6-4 3.700-5.500 7.500-5.500s6.900 1.500 7.500 5.500',
  pin: 'M12 21s7-6.500 7-11.500a7 7 0 0 0-14 0C5 14.500 12 21 12 21zM14.300 9.500a2.300 2.300 0 1 1-4.600 0a2.300 2.300 0 1 1 4.600 0',
  family:
    'M12.500 8a3.500 3.500 0 1 1-7 0a3.500 3.500 0 1 1 7 0M2.500 20c0-4 2.500-6.500 6.500-6.500s6.500 2.500 6.500 6.500M16 5a3 3 0 0 1 0 6M18 14c2.300.7 3.500 2.700 3.500 6',
  mic: 'M12 3.500a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3zM5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3',
  clock: 'M20 12a8 8 0 1 1-16 0a8 8 0 1 1 16 0M12 7.500V12l3 2',
  play: 'M8 5.500v13l10.500-6.500z',
  pause: 'M8.500 5.500v13M15.500 5.500v13',
  rewind: 'M4 12a8 8 0 1 0 2.500-5.800M4 4.500V8.500h4',
  forward: 'M20 12a8 8 0 1 1-2.500-5.800M20 4.500V8.500h-4',
  phone:
    'M6.500 4h3l1.500 4-2 1.500a11 11 0 0 0 5.500 5.500l1.500-2 4 1.500v3a2 2 0 0 1-2.200 2A15.500 15.500 0 0 1 4.500 6.200 2 2 0 0 1 6.500 4z',
  route:
    'M8.500 18.500a2.500 2.500 0 1 1-5 0a2.500 2.500 0 1 1 5 0M8.500 18.500H16a3.500 3.500 0 0 0 0-7H9a3.500 3.500 0 0 1 0-7h6.500M12.500 1.800l3 2.700-3 2.700',
  chat: 'M6 5h12a2.500 2.500 0 0 1 2.500 2.500v7A2.500 2.500 0 0 1 18 17h-6l-4.500 3.500V17H6a2.500 2.500 0 0 1-2.500-2.500v-7A2.500 2.500 0 0 1 6 5z',
  send: 'M12 19V5M5.500 11.500 12 5l6.500 6.500',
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
        fill={name === 'play' ? color : 'none'}
        strokeWidth={name === 'pause' ? strokeWidth * 2 : strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
