import type { ViewStyle } from 'react-native';

/** 공유받은 시안의 색. 이름은 src/ui/theme.ts와 같아서 기존 화면이 그대로 쓴다. */
export const colors = {
  background: '#FFF9F2',
  surface: '#FFFFFF',
  text: '#34302D',
  textMuted: '#6B625A',
  icon: '#6B625A',
  chevron: '#A89887',
  divider: '#F3E9DD',
  border: '#E6DACC',
  controlBorder: '#8F8072',
  primary: '#F28C38',
  primaryPressed: '#E27C28',
  /** 주황 바탕 위의 글자 */
  onPrimary: '#34302D',
  primarySoft: '#FFF0DF',
  /** 흰 바탕 위에서 눈에 띄는 글자 */
  accent: '#A04A0C',
  neutral: '#FFF0DF',
  neutralPressed: '#FFE3C7',
  selected: '#FFE6CB',
  /** 입력 칸과 구역 안 상자 */
  field: '#FBF5ED',
  track: '#F7EDE1',
  ticket: '#FFF0DF',
  ticketLine: '#F8D6B0',
  danger: '#B93A32',
  dangerSoft: '#FFE9E4',
  warningSoft: '#FFF3CF',
  warningText: '#735200',
} as const;

/** 그림 뒤에 까는 네모의 색 */
export const tints = {
  coral: '#FFE8E1',
  orange: '#FFF0DF',
  sun: '#FFF4D3',
  blue: '#E8F2F7',
  mint: '#E5F4E8',
} as const;
export type Tint = keyof typeof tints;

export const spacing = { xs: 4, sm: 8, md: 16, lg: 20, xl: 32 } as const;
export const radius = { sm: 15, md: 18, lg: 20, xl: 26, sheet: 32 } as const;

/** 글꼴 파일은 app/_layout.tsx에서 불러온다. 굵기마다 이름이 달라 fontWeight를 쓰지 않는다. */
export const fonts = {
  display: 'PretendardExtraBold',
  regular: 'PretendardMedium',
  bold: 'PretendardBold',
} as const;

// 계약 7절: 본문 18 이상, 핵심 문장과 질문 24 이상, 버튼 높이 56 이상. 시안의 17은 18로 올렸다.
export const fontSize = {
  caption: 16,
  body: 18,
  bodyLarge: 19,
  heading: 21,
  key: 24,
  title: 28,
} as const;
export const MIN_TOUCH_HEIGHT = 56;

export const shadow = {
  card: { boxShadow: '0 1px 2px rgba(120,78,36,.04), 0 10px 28px rgba(120,78,36,.08)' },
  button: { boxShadow: '0 8px 18px rgba(242,140,56,.26)' },
  bar: { boxShadow: '0 -6px 28px rgba(120,78,36,.10)' },
} satisfies Record<string, ViewStyle>;

/** 화면 위쪽의 은은한 살구빛 */
export const pageGlow = {
  experimental_backgroundImage:
    'radial-gradient(120% 340px at 85% -60px, #ffe9d0, transparent 75%)',
  // 웹에서 쓰는 이름
  backgroundImage: 'radial-gradient(120% 340px at 85% -60px, #ffe9d0, transparent 75%)',
  backgroundRepeat: 'no-repeat',
} as ViewStyle;
