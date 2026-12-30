// 보호자가 피보호자 프로필로 넘어갈 때 쓰는 토큰. 실제 서비스라면 서버 함수가 짧은 시간만 쓰는 토큰을 준다.
const linked = async (query, guardianId, wardId) =>
  (
    await query(
      `select 1 from public.family_links
       where guardian_id = $1 and ward_id = $2 and status = 'accepted'`,
      [guardianId, wardId],
    )
  ).length > 0;

/** 우리 가족 피보호자의 프로필만 연다. 넘어간 프로필에서 또 다른 사람으로 넘어갈 수는 없다. */
export async function actAs(query, { wardId }, claims, sessionFor) {
  if (!claims.sub || claims.act || !(await linked(query, claims.sub, wardId))) {
    return { session: null };
  }
  return { session: await sessionFor(wardId, { act: { sub: claims.sub } }) };
}

/** 요청마다 다시 확인해, 보호자가 바뀌면 바로 막는다. 계정은 본인만 지울 수 있다. */
export async function allowed(query, claims, path, body) {
  if (!claims.act) return true;
  if (path === '/functions/v1/delete-data' && body?.target === 'account') return false;
  return linked(query, claims.act.sub, claims.sub);
}
