// src/lib/errorMessage.ts 대신 쓴다. 이 앱은 서버를 쓰지 않아, 오류는 휴대폰에 읽고 쓸 때만 난다.
export const errorMessage = (_error: unknown): string =>
  '휴대폰에 저장하거나 저장한 것을 읽지 못했어요. 앱을 완전히 닫았다가 다시 열어 주세요.';
