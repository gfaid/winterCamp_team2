import { assertEquals } from "@std/assert";

import { admin, cleanUp, newUser, ok } from "./helpers.ts";

Deno.test("마지막 한 자리에 여러 명이 동시에 참여해도 인원을 넘지 않는다", async () => {
  try {
    for (let round = 0; round < 5; round++) {
      const owner = await newUser("구독자");
      const rivals = await Promise.all([1, 2, 3].map((n) => newUser(`참여자${n}`)));
      const sub = await ok(owner.db.rpc("create_subscription", { max_members: 2 }));
      const codes = await Promise.all(rivals.map(() => ok(owner.db.rpc("create_invite"))));

      const results = await Promise.all(
        rivals.map((user, i) => user.db.rpc("join_subscription", { code: codes[i]![0].code })),
      );
      assertEquals(results.filter((r) => !r.error).length, 1);
      assertEquals(results.flatMap((r) => r.error ? [r.error.message] : []), ["subscription_full", "subscription_full"]);
      const members = await ok(admin.from("subscription_members").select("user_id").eq("subscription_id", sub));
      assertEquals(members!.length, 2);
    }
  } finally {
    await cleanUp();
  }
});

Deno.test("한 초대 코드를 두 명이 동시에 쓰면 한 명만 참여한다", async () => {
  try {
    const owner = await newUser("구독자");
    const rivals = await Promise.all([1, 2].map((n) => newUser(`참여자${n}`)));
    await ok(owner.db.rpc("create_subscription", { max_members: 4 }));
    const [invite] = await ok(owner.db.rpc("create_invite"));
    const results = await Promise.all(
      rivals.map((user) => user.db.rpc("join_subscription", { code: invite.code })),
    );
    assertEquals(results.map((r) => r.error?.message ?? "ok").sort(), ["invite_used", "ok"]);
  } finally {
    await cleanUp();
  }
});
