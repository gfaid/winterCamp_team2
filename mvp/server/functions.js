// 서버 함수. supabase/functions의 것을 고치지 않고 그대로 돌리고, 데모B에만 있던 두 가지를 더한다.
import { randomBytes } from 'node:crypto';

import { answerFromRecords } from '../../demo-b/server/askRecords';
import { actAs, ANON_KEY, createToken } from './auth';
import { all, transaction } from './db';
import { canView } from './access';
import { fromDb, toDb } from './types';

const YEAR = 365 * 24 * 3600;
const AI = new Set(['summarize-visit', 'generate-questions', 'explain-sentence']);

/** 키가 없으면 가상 진료에 맞춰 준비한 답을 쓴다 (anthropic.js). */
export const EXAMPLE_KEY = 'example';
export const usesRealAi = () => Boolean(process.env.LLM_API_KEY);

let handlers;

/** 서버 함수가 기대하는 Deno의 이름만 만들어 준다. */
export async function loadFunctions(origin) {
  const environment = {
    SUPABASE_URL: origin,
    SUPABASE_ANON_KEY: ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: createToken({ role: 'service_role' }, 10 * YEAR),
    LLM_PROVIDER: process.env.LLM_PROVIDER,
    LLM_MODEL: process.env.LLM_MODEL,
    LLM_API_KEY: process.env.LLM_API_KEY || EXAMPLE_KEY,
    CRON_SECRET: randomBytes(32).toString('hex'),
  };
  let current;
  globalThis.Deno = {
    env: { get: (name) => environment[name] },
    serve: (handler) => (current = handler),
  };
  globalThis.EdgeRuntime = { waitUntil: (task) => void task.catch(() => undefined) };

  handlers = {};
  const load = async (name, module) => {
    await module();
    handlers[name] = current;
  };
  await load('delete-data', () => import('../../supabase/functions/delete-data/index.ts'));
  await load(
    'explain-sentence',
    () => import('../../supabase/functions/explain-sentence/index.ts'),
  );
  await load(
    'generate-questions',
    () => import('../../supabase/functions/generate-questions/index.ts'),
  );
  await load('notify', () => import('../../supabase/functions/notify/index.ts'));
  await load('purge-audio', () => import('../../supabase/functions/purge-audio/index.ts'));
  await load('summarize-visit', () => import('../../supabase/functions/summarize-visit/index.ts'));
  await load('stt-token', () => import('./practiceStt.ts'));
  return () => purgeAudio(environment.CRON_SECRET);
}

/** 30일이 지난 녹음을 지운다. */
const purgeAudio = (secret) =>
  handlers['purge-audio'](
    new Request('http://localhost/', {
      method: 'POST',
      headers: { authorization: `Bearer ${secret}` },
      body: '{}',
    }),
  );

/** 기록에서 맞는 문장을 찾아 준다. 새 문장을 만들지 않는다. */
function askRecords(claims, { patientId, visitId, question }) {
  const visits = transaction(claims, () => {
    const found = all(
      `select t.id, coalesce(t.started_at, t.created_at) as date, h.name as hospital,
         s.next_visit_date as next, s.next_visit_confirmed as next_confirmed,
         s.symptoms, s.findings, s.tests, s.precautions, s.lifestyle
       from visits t left join hospitals h on h.id = t.hospital_id
         left join visit_summaries s on s.visit_id = t.id
       where t.patient_id = ? and t.status = 'done' and t.id = coalesce(?, t.id)
         and ${canView('t.patient_id', 'summary')}
       order by t.created_at desc`,
      toDb(patientId, 'UUID'),
      toDb(visitId, 'UUID'),
    );
    return found.map((visit) => ({
      ...visit,
      ...Object.fromEntries(
        ['symptoms', 'findings', 'tests', 'precautions', 'lifestyle'].map((name) => [
          name,
          fromDb(visit[name], 'JSON'),
        ]),
      ),
      sentences: all(
        'select text from summary_sentences where visit_id = ? order by ord',
        visit.id,
      ).map((sentence) => sentence.text),
      medications: all(
        'select name, dosage, instruction, confirmed from visit_medications where visit_id = ?',
        visit.id,
      ),
    }));
  });
  return answerFromRecords(String(question ?? ''), visits);
}

const extra = {
  'act-as': (claims, body) => actAs(claims, body?.wardId),
  'ask-records': askRecords,
};

// 주소가 알려져도 AI 비용이 끝없이 나가지 않게 하루 횟수를 정해 둔다.
const DEFAULT_LIMIT = 300;
let used = { day: '', count: 0 };
function overLimit() {
  const day = new Date().toDateString();
  if (used.day !== day) used = { day, count: 0 };
  used.count += 1;
  return used.count > Number(process.env.AI_DAILY_LIMIT || DEFAULT_LIMIT);
}

/** request: 앱이 보낸 요청을 웹 표준 Request로 바꾼 것 */
export async function callFunction(name, claims, request) {
  if (Object.hasOwn(extra, name)) {
    if (!claims.sub) return Response.json({ message: 'not allowed' }, { status: 401 });
    return Response.json(extra[name](claims, await request.json()));
  }
  // 오래된 녹음 지우기는 서버가 스스로 한다.
  if (!Object.hasOwn(handlers, name) || name === 'purge-audio') {
    return Response.json({ message: 'not found' }, { status: 404 });
  }
  if (AI.has(name) && usesRealAi() && claims.sub && overLimit()) {
    const message = '오늘 쓸 수 있는 AI 횟수를 다 썼어요. 내일 다시 시도해 주세요';
    return Response.json({ error: { code: 'ai_limit', message } }, { status: 429 });
  }
  return handlers[name](request);
}
