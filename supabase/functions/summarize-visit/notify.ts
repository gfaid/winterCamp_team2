// 파트3의 notify 함수를 부른다. 받는 사람과 문구는 서버가 정한다.
export async function sendSummaryReady(visitId: string, authorization: string): Promise<void> {
  const response = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/notify`, {
    method: "POST",
    headers: {
      Authorization: authorization, // 원래 요청의 JWT를 그대로 전달
      apikey: Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ type: "summary_ready", visitId }),
    signal: AbortSignal.timeout(10_000),
  });
  await response.body?.cancel();
  if (!response.ok) throw new Error("notify failed");
}
