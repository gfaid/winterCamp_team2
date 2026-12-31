// 연습용 가족의 계정 (server/seed.js). SAMPLE=off로 켠 서버에서는 로그인 화면에 보이지 않는다.
import { DEMO_ACCOUNTS as ALL } from '../../demo-b/src/home/demoAccounts';

declare global {
  /** 서버가 index.html에 넣어 주는 설정 (server/main.js) */
  var __careMate: { sample: boolean; realAi: boolean };
}

export const DEMO_ACCOUNTS = globalThis.__careMate.sample ? ALL : [];
