// 표마다 누가 무엇을 할 수 있는지. Supabase의 RLS 규칙(supabase/migrations, demo-b/server/schema.sql)과 같다.
// 규칙은 SQL 조건이고 t는 그 표의 줄이다. 규칙이 없으면 할 수 없다. 서버(service_role)는 규칙을 보지 않는다.
const isMe = (who) => `${who} = uid()`;

/** 본인이거나, 그 범위를 볼 수 있는 보호자. scope: summary, questions, audio, arrival */
export const canView = (who, scope) => `(${who} = uid() or exists (
  select 1 from family_links l
  where l.ward_id = ${who} and l.guardian_id = uid() and l.status = 'accepted' and l.share_${scope} = 1))`;

const patientOf = (visit) => `(select p.patient_id from visits p where p.id = ${visit})`;

const canSeeProfile = (who) => `(${who} = uid()
  or exists (select 1 from subscription_members m where m.user_id = ${who} and m.subscription_id = my_subscription())
  or exists (select 1 from family_links l where l.status <> 'revoked'
    and ((l.guardian_id = uid() and l.ward_id = ${who}) or (l.ward_id = uid() and l.guardian_id = ${who}))))`;

const everything = (rule) => ({ select: rule, insert: rule, update: rule, delete: rule });

export const POLICIES = {
  profiles: { select: canSeeProfile('t.id'), update: isMe('t.id') },
  health_profiles: everything(isMe('t.user_id')),
  user_consents: { select: isMe('t.user_id') },
  // 구독과 가족 관계는 rpc.js의 함수로만 바꾼다.
  subscriptions: { select: 't.id = my_subscription()' },
  subscription_members: { select: 't.subscription_id = my_subscription()' },
  family_links: { select: 'uid() in (t.guardian_id, t.ward_id)' },
  // 알림 받을 휴대폰은 본인으로 로그인해서만 바꾼다.
  push_tokens: { select: isMe('t.user_id'), delete: `${isMe('t.user_id')} and acting() is null` },
  notifications: { select: isMe('t.user_id'), update: isMe('t.user_id') },

  hospitals: { select: 'uid() is not null', insert: isMe('t.created_by') },
  pharmacies: { select: 'uid() is not null' },
  user_hospitals: everything(isMe('t.user_id')),
  visits: {
    select: canView('t.patient_id', 'summary'),
    // 보호자는 녹음하지 않은 지난 진료만 대신 적을 수 있다.
    insert: `(${isMe('t.patient_id')} or (${canView('t.patient_id', 'summary')}
      and t.status = 'done' and t.consent = 'declined' and t.audio_path is null))`,
    update: isMe('t.patient_id'),
    delete: isMe('t.patient_id'),
  },
  // 대화 전문은 본인만 볼 수 있다. 보호자에게는 요약만 공유한다.
  transcript_segments: everything(isMe(patientOf('t.visit_id'))),

  visit_summaries: {
    select: canView(patientOf('t.visit_id'), 'summary'),
    update: canView(patientOf('t.visit_id'), 'summary'),
  },
  summary_sentences: { select: canView(patientOf('t.visit_id'), 'summary') },
  visit_medications: everything(canView(patientOf('t.visit_id'), 'summary')),
  questions: {
    select: canView('t.patient_id', 'questions'),
    // 피보호자 프로필로 들어온 보호자의 질문에는 실제로 쓴 사람(acting)이 남는다.
    insert: `((t.author_id = uid() and ${canView('t.patient_id', 'questions')}
        and t.source = case when t.patient_id = uid() then 'patient' else 'guardian' end)
      or (t.patient_id = uid() and t.author_id = acting() and t.source = 'guardian'))`,
    update: canView('t.patient_id', 'questions'),
    delete: canView('t.patient_id', 'questions'),
  },

  medicines: everything(canView('t.user_id', 'summary')),
  medicine_intakes: everything(
    `exists (select 1 from medicines m where m.id = t.medicine_id and ${canView('m.user_id', 'summary')})`,
  ),
  appointments: everything(canView('t.user_id', 'summary')),
  family_posts: {
    select: 't.subscription_id = my_subscription()',
    insert: 't.subscription_id = my_subscription() and t.author_id = coalesce(acting(), uid())',
    delete: isMe('t.author_id'),
  },
};

/** 앱이 바꿀 수 있는 열이 정해진 표 */
export const EDITABLE = { notifications: ['read_at'] };

/** 서버도 REST로는 열지 않는 표. auth.js만 쓴다. */
export const HIDDEN = new Set(['users', 'sessions', 'settings']);

/** 피보호자 프로필에서 대신 쓴 질문과 가족 대화에는 실제로 쓴 사람을 남긴다. */
export function signAsGuardian(table, row, claims) {
  if (!claims.act || (table !== 'questions' && table !== 'family_posts')) return row;
  return {
    ...row,
    author_id: claims.act.sub,
    ...(table === 'questions' ? { source: 'guardian' } : {}),
  };
}
