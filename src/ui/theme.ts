export const colors = {
  background: '#F7F9FC',
  surface: '#FFFFFF',
  text: '#16202E',
  textMuted: '#4A5767',
  border: '#C3CDD9',
  primary: '#1F5FBF',
  primaryPressed: '#174A96',
  onPrimary: '#FFFFFF',
  primarySoft: '#E5EEFB',
  danger: '#B3261E',
  dangerSoft: '#FBE9E7',
  warningSoft: '#FFF4D6',
  warningText: '#5C4300',
} as const;

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
export const radius = { md: 12, lg: 20 } as const;

// 계약 7절: 본문 18 이상, 핵심 문장과 질문 24 이상, 버튼 높이 56 이상
export const fontSize = { body: 18, bodyLarge: 20, key: 26, title: 30 } as const;
export const MIN_TOUCH_HEIGHT = 56;
