// 데모마다 더하는 기능. 비어 있으면 저장소의 앱과 서버를 그대로 쓴다(데모A).
import extension from 'demo:extension';

/**
 * - prepare({ exec, query, asCaller }): 마이그레이션과 데모 데이터를 넣은 뒤 표와 데이터를 더한다.
 * - functions: 이름 → (body, claims, { sessionFor }) => 답. sessionFor(userId, claims)는 로그인한 상태를 만든다.
 *   저장소에 없는 서버 함수를 흉내 낸다.
 * - storage: { exists(path, claims), upload(path, blob), list(prefix), remove(paths) }
 *   저장소 파일을 흉내 낸다. 없으면 파일은 늘 없다.
 * - onLogin(): 비밀번호로 로그인할 때마다 부른다.
 * - allow(claims, path, body): 요청을 받아도 되는지. 거짓이면 403으로 답한다.
 */
export const {
  prepare = async () => undefined,
  functions = {},
  storage = null,
  allow = () => true,
  onLogin = async () => undefined,
} = extension;
