/** 계약의 실패 응답 `{ error: { code, message } }`로 바뀌는 오류. message는 사용자에게 보여도 되는 말만 쓴다. */
export class AppError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
    this.name = "AppError";
  }
}

export const unauthorized = () => new AppError(401, "unauthorized", "다시 로그인해 주세요");
export const forbidden = () => new AppError(403, "forbidden", "볼 수 있는 권한이 없어요");
export const notFound = () => new AppError(404, "not_found", "찾을 수 없어요");
