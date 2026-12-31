// 묶은 서버(mvp/dist)를 임시 폴더에서 켜고, 앱과 똑같이 supabase-js로 불러 본다: npm run test:mvp
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

import { createClient } from '@supabase/supabase-js';

const SERVER = fileURLToPath(new URL('../dist/server.mjs', import.meta.url));
const PORT = 8799;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const YOUNGSU = '11111111-1111-4111-8111-111111111111';
const MIKYUNG = '22222222-2222-4222-8222-222222222222';
const SOONJA = '33333333-3333-4333-8333-333333333333';
const HANEUL = '44444444-4444-4444-8444-444444444444';
const FAMILY = '50000000-0000-4000-8000-000000000001';
const PAST_VISIT = '70000000-0000-4000-8000-000000000003';
const PAST_AUDIO = `${SOONJA}/${PAST_VISIT}.mp3`;

const data = mkdtempSync(path.join(tmpdir(), 'caremate-test-'));
let server;

async function start() {
  server = spawn(process.execPath, [SERVER], {
    env: { ...process.env, PORT, HOST: '127.0.0.1', DATA_DIR: data, LLM_API_KEY: '', SAMPLE: '' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((resolve, reject) => {
    server.stdout.on('data', (text) => String(text).includes('켜졌어요') && resolve());
    server.once('exit', () => reject(new Error('서버가 켜지지 않았어요.')));
  });
}
async function stop() {
  const gone = new Promise((resolve) => server.once('exit', resolve));
  server.kill();
  await gone;
}

const client = (headers = {}) =>
  createClient(ORIGIN, 'caremate-mvp', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers },
  });
async function signIn(name) {
  const user = client();
  const { error } = await user.auth.signInWithPassword({
    email: `${name}@demo.caremate.test`,
    password: 'test1234',
  });
  assert.equal(error, null);
  return user;
}
const ok = async (query) => {
  const { data: found, error } = await query;
  assert.equal(error, null, JSON.stringify(error));
  return found;
};
const refused = async (query) => {
  const { error } = await query;
  assert.ok(error, '막혀야 하는데 됐어요.');
  return error;
};
const actAs = async (user, wardId) => {
  const { session } = await ok(user.functions.invoke('act-as', { body: { wardId } }));
  if (!session) return null;
  return client({ Authorization: `Bearer ${session.access_token}` });
};
async function until(check, ms = 5000) {
  for (let left = ms; left > 0; left -= 50) {
    const found = await check();
    if (found) return found;
    await wait(50);
  }
  assert.fail('기다려도 바뀌지 않았어요.');
}

before(start);
after(async () => {
  await stop();
  rmSync(data, { recursive: true, force: true });
});

test('로그인하지 않으면 아무것도 볼 수 없다', async () => {
  for (const table of ['visits', 'profiles', 'hospitals', 'users', 'sessions', 'settings']) {
    await refused(client().from(table).select('*'));
  }
  const response = await fetch(`${ORIGIN}/rest/v1/visits`, {
    headers: { authorization: 'Bearer aaa.bbb.ccc' },
  });
  assert.equal(response.status, 401);
});

test('비밀번호와 서명 비밀은 로그인해도 볼 수 없다', async () => {
  const soonja = await signIn('soonja');
  for (const table of ['users', 'sessions', 'settings']) {
    await refused(soonja.from(table).select('*'));
  }
});

test('가입하고, 틀린 비밀번호와 약한 비밀번호는 막는다', async () => {
  const email = 'new@example.com';
  const weak = await client().auth.signUp({ email, password: '1234' });
  assert.equal(weak.error.code, 'weak_password');
  const person = client();
  const made = await person.auth.signUp({ email, password: 'long-enough' });
  assert.equal(made.error, null);
  assert.equal((await ok(person.from('profiles').select('id'))).length, 1);
  assert.equal((await ok(person.from('visits').select('id'))).length, 0);
  const again = await client().auth.signUp({ email, password: 'long-enough' });
  assert.equal(again.error.code, 'user_already_exists');
  for (let i = 0; i < 10; i++) {
    const { error } = await client().auth.signInWithPassword({ email, password: 'wrong-one' });
    assert.equal(error.code, 'invalid_credentials');
  }
  const blocked = await client().auth.signInWithPassword({ email, password: 'long-enough' });
  assert.equal(blocked.error.code, 'over_request_rate_limit');
});

test('로그아웃하면 다시 받는 토큰을 못 쓴다', async () => {
  const soonja = await signIn('soonja');
  const { refresh_token } = (await soonja.auth.getSession()).data.session;
  assert.equal((await client().auth.refreshSession({ refresh_token })).error, null);
  await soonja.auth.signOut();
  assert.ok((await client().auth.refreshSession({ refresh_token })).error);
});

test('보호자는 피보호자의 기록을 보고, 보호자가 아닌 가족은 못 본다', async () => {
  const mine = await ok((await signIn('soonja')).from('visits').select('id'));
  const guardian = await ok(
    (await signIn('youngsu')).from('visits').select('id').eq('patient_id', SOONJA),
  );
  assert.equal(mine.length, 3);
  assert.equal(guardian.length, 3);
  const mikyung = await signIn('mikyung');
  assert.equal((await ok(mikyung.from('visits').select('id'))).length, 0);
  assert.equal((await ok(mikyung.from('summary_sentences').select('id'))).length, 0);
});

test('보호자는 피보호자 프로필로 넘어가고, 남은 넘어가지 못한다', async () => {
  const youngsu = await signIn('youngsu');
  const asSoonja = await actAs(youngsu, SOONJA);
  await ok(
    asSoonja
      .from('questions')
      .insert({ patient_id: SOONJA, author_id: SOONJA, text: '가', source: 'patient' }),
  );
  // 넘어간 프로필에서 또 넘어가거나 계정을 지울 수 없다.
  assert.equal(await actAs(asSoonja, HANEUL), null);
  await refused(asSoonja.functions.invoke('delete-data', { body: { target: 'account' } }));
  assert.equal(await actAs(await signIn('mikyung'), SOONJA), null);
  assert.equal(await actAs(await signIn('soonja'), YOUNGSU), null);
});

test('보호자는 두 명까지이고, 서로의 정보를 고치지 못한다. 풀리면 바로 막힌다', async () => {
  const youngsu = await signIn('youngsu');
  const mikyung = await signIn('mikyung');
  const guardians = (list) =>
    youngsu.rpc('set_family_guardians', { subscription_id: FAMILY, guardians: list });
  await refused(guardians([YOUNGSU, MIKYUNG, SOONJA]));
  await refused(
    mikyung.rpc('set_family_guardians', { subscription_id: FAMILY, guardians: [MIKYUNG] }),
  );
  await ok(guardians([YOUNGSU, MIKYUNG]));
  const asSoonja = await actAs(mikyung, SOONJA);
  assert.ok(asSoonja);
  assert.equal(await actAs(mikyung, YOUNGSU), null);
  assert.equal(await actAs(youngsu, MIKYUNG), null);
  await refused(
    mikyung.from('medicines').insert({ user_id: YOUNGSU, name: '가', memo: '', times: ['08:00'] }),
  );
  await ok(guardians([YOUNGSU]));
  await refused(asSoonja.from('visits').select('id'));
});

test('서버만 부르는 저장은 앱에서 부를 수 없다', async () => {
  const soonja = await signIn('soonja');
  await refused(
    soonja.rpc('save_visit_summary', { visit_id: PAST_VISIT, summary: {}, segments: [] }),
  );
  await refused(
    soonja.from('notifications').insert({ user_id: SOONJA, type: 'x', title: 'x', body: 'x' }),
  );
});

test('녹음은 본인과 보호자만 듣고, 중간부터 들을 수 있다', async () => {
  const youngsu = await signIn('youngsu');
  const { signedUrl } = await ok(
    youngsu.storage.from('recordings').createSignedUrl(PAST_AUDIO, 60),
  );
  const part = await fetch(signedUrl, { headers: { range: 'bytes=100-199' } });
  assert.equal(part.status, 206);
  assert.equal((await part.arrayBuffer()).byteLength, 100);
  assert.equal(part.headers.get('content-type'), 'audio/mpeg');
  assert.equal((await fetch(signedUrl.replace(/.$/, '!'))).status, 404);

  const mikyung = await signIn('mikyung');
  await refused(mikyung.storage.from('recordings').createSignedUrl(PAST_AUDIO, 60));
  await refused(mikyung.storage.from('recordings').upload(PAST_AUDIO, 'x', { upsert: true }));
  await refused(youngsu.storage.from('recordings').upload(PAST_AUDIO, 'x', { upsert: true }));
  await refused(mikyung.storage.from('recordings').upload(`${MIKYUNG}/../../x.mp3`, 'x'));
});

test('바깥 파일은 열리지 않는다', async () => {
  for (const name of [
    '/..%2f..%2fserver.mjs',
    '/%2e%2e/%2e%2e/data/caremate.sqlite',
    '/server.mjs',
  ]) {
    const text = await (await fetch(ORIGIN + name)).text();
    assert.ok(!text.includes('SQLite format') && !text.includes('createServer'));
  }
});

test('진료를 받으면 질문, 요약, 알림이 이어진다', async (t) => {
  const soonja = await signIn('soonja');
  const youngsu = await signIn('youngsu');
  const news = [];
  t.after(() => youngsu.realtime.disconnect());
  youngsu.realtime.setAuth((await youngsu.auth.getSession()).data.session.access_token);
  await new Promise((resolve, reject) =>
    youngsu
      .channel('news')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${YOUNGSU}`,
        },
        (change) => news.push(change.new),
      )
      .subscribe((status, error) => (status === 'SUBSCRIBED' ? resolve() : error && reject(error))),
  );

  const { id } = await ok(
    soonja
      .from('visits')
      .insert({
        patient_id: SOONJA,
        hospital_id: '60000000-0000-4000-8000-000000000001',
        status: 'in_progress',
        consent: 'granted',
        consent_at: new Date().toISOString(),
        started_at: new Date().toISOString(),
      })
      .select('id')
      .single(),
  );
  // 남의 진료에는 받아쓰기 열쇠를 주지 않는다.
  await refused(youngsu.functions.invoke('stt-token', { body: { visitId: id } }));
  const key = await ok(soonja.functions.invoke('stt-token', { body: { visitId: id } }));
  assert.equal(key.apiKey, `practice-${id}`);

  const lines = [
    ['doctor', '피검사에서 혈당이 조금 높게 나왔어요.'],
    ['patient', '네, 요즘 단 음료를 자주 마셨어요.'],
    ['doctor', '단 음료를 줄이고 2주 뒤에 다시 검사할게요.'],
  ];
  await ok(
    soonja.from('transcript_segments').insert(
      lines.map(([speaker, text], i) => ({
        visit_id: id,
        seq: i + 1,
        speaker,
        text,
        start_ms: i * 3000,
        end_ms: i * 3000 + 2500,
      })),
    ),
  );
  await ok(
    soonja
      .from('visits')
      .update({ status: 'processing', ended_at: new Date().toISOString() })
      .eq('id', id),
  );
  await ok(soonja.functions.invoke('summarize-visit', { body: { visitId: id } }));
  await until(async () => {
    const visit = await ok(soonja.from('visits').select('status').eq('id', id).single());
    assert.notEqual(visit.status, 'failed');
    return visit.status === 'done';
  });
  const sentences = await ok(soonja.from('summary_sentences').select('text').eq('visit_id', id));
  assert.ok(sentences.length > 0);

  await until(() => news.length > 0);
  // 알림에는 병명, 약, 병원 이름이 없다.
  for (const { body, title } of news) assert.doesNotMatch(title + body, /혈당|암로디핀|가온내과/);
});

test('서버를 껐다 켜도 기록과 로그인이 남는다', async () => {
  const soonja = await signIn('soonja');
  const { refresh_token } = (await soonja.auth.getSession()).data.session;
  const count = async (user) => (await ok(user.from('visits').select('id'))).length;
  const visits = await count(soonja);
  await stop();
  await start();
  const again = client();
  assert.equal((await again.auth.refreshSession({ refresh_token })).error, null);
  assert.equal(await count(again), visits);
});
