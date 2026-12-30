export const DEMO_ACCOUNTS = [
  { name: '김순자 (환자)', email: 'soonja@demo.caremate.test' },
  { name: '김영수 (보호자)', email: 'youngsu@demo.caremate.test' },
  { name: '이미경 (배우자)', email: 'mikyung@demo.caremate.test' },
  { name: '김하늘 (자녀)', email: 'haneul@demo.caremate.test' },
];
/** 화면 위 안내에도 적힌 공개 비밀번호. 브라우저 안의 가상 데이터만 열린다. */
export const DEMO_PASSWORD = 'test1234';
export const isDemoAccount = (email: string) =>
  DEMO_ACCOUNTS.some((account) => account.email === email);
