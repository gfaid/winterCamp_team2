// 알림이 생길 때마다 받는 사람의 휴대폰으로 푸시를 보낸다. 데모에서는 화면에 푸시 모양으로 보여 준다.
// 실제 서비스에서는 supabase/functions/notify가 Expo Push로 보낸다.
export async function sendPushes({ query, listen }) {
  await listen('push', async (id) => {
    const [push] = await query(
      `select n.id, n.user_id as "userId", p.display_name as name, u.email, n.body, n.data->>'path' as path
       from public.notifications n join public.profiles p on p.id = n.user_id join auth.users u on u.id = n.user_id
       where n.id = $1`,
      [id],
    );
    if (push) window.dispatchEvent(new CustomEvent('demo:push', { detail: push }));
  });
}
