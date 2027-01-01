// demo-b/src/profile/profile.ts 대신 쓴다. 약 일정에 없는 약을 누르면 이 앱의 "약 시간"을 연다.
import type { Href } from 'expo-router';

export const tabHref = (_href: Href): Href => '/times';
