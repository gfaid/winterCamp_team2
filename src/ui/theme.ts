export const colors = {
  /** 구역 사이로 보이는 따뜻한 크림색 띠 */
  background: '#FBF1E4',
  surface: '#FFFDF8',
  text: '#43301F',
  textMuted: '#705B4A',
  icon: '#84705F',
  chevron: '#B09A86',
  divider: '#F2E6D6',
  border: '#E8D8C3',
  controlBorder: '#A8907A',
  primary: '#A8540F',
  primaryPressed: '#86420A',
  onPrimary: '#FFFFFF',
  primarySoft: '#FFEBD3',
  /** 덜 중요한 버튼 */
  neutral: '#F8EDDF',
  neutralPressed: '#EDDDC7',
  /** 고른 항목 */
  selected: '#5A3F2C',
  ticket: '#FFE3B8',
  ticketLine: '#E5A24F',
  danger: '#B93A2A',
  dangerSoft: '#FCE7E2',
  warningSoft: '#FFF1C9',
  warningText: '#5C4300',
} as const;

/** 그림에만 쓰는 색 */
export const artColors = {
  person: '#B3A397',
  personBack: '#EFE6DC',
} as const;

export const spacing = { xs: 4, sm: 8, md: 16, lg: 20, xl: 32 } as const;
export const radius = { sm: 14, md: 18, lg: 20, xl: 26 } as const;

/** 파일은 app/_layout.tsx에서 불러온다. 굵기마다 글꼴이 달라 fontWeight를 쓰지 않는다. */
export const fonts = {
  display: 'Jua',
  regular: 'NanumGothic',
  bold: 'NanumGothicBold',
} as const;

// 계약 7절: 본문 18 이상, 핵심 문장과 질문 24 이상, 버튼 높이 56 이상. caption은 날짜, 출처 같은 덧붙임에만 쓴다.
export const fontSize = {
  caption: 16,
  body: 18,
  bodyLarge: 20,
  heading: 21,
  key: 24,
  title: 27,
} as const;
export const MIN_TOUCH_HEIGHT = 56;

/** 화면 위 제목 줄. Stack과 Tabs가 같은 모양을 쓴다. */
export const headerOptions = {
  headerTitleStyle: { fontFamily: fonts.display, fontSize: fontSize.heading, fontWeight: 'normal' },
  headerTitleAlign: 'left',
  headerShadowVisible: false,
  headerTintColor: colors.text,
  headerStyle: { backgroundColor: colors.surface },
} as const;
