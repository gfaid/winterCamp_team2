// 여러 표를 함께 바꾸는 일. Supabase의 데이터베이스 함수와 이름, 값, 오류가 같다.
// rest.js가 한 번에 처리(transaction)하는 안에서 부르므로, 오류를 던지면 모두 되돌아간다.
import { randomInt } from 'node:crypto';

import { canView } from './access';
import { all, get, mySubscription, run } from './db';
import { RestError, toDb } from './types';

const fail = (message) => new RestError(400, 'P0001', message);
const HOUR = 3_600_000;
const later = (ms) => new Date(Date.now() + ms).toISOString();

/** 가족, 요금제, 동의, 알림 받을 휴대폰은 본인으로 로그인해서만 바꾼다. */
function inPerson(claims) {
  if (claims.act) throw fail('only_in_person');
  return claims.sub;
}

function ownedSubscription(claims) {
  const found = get(
    'select id, max_members from subscriptions where owner_id = ?',
    inPerson(claims),
  );
  if (!found) throw fail('not_owner');
  return found;
}

const memberCount = (subscription) =>
  get('select count(*) as n from subscription_members where subscription_id = ?', subscription).n;

const isMember = (subscription, user) =>
  get(
    'select 1 from subscription_members where subscription_id = ? and user_id = ?',
    subscription,
    user,
  ) !== undefined;

const revoke = (links) => {
  for (const { id } of links) {
    run("update family_links set status = 'revoked', accepted_at = null where id = ?", id);
  }
};

/** 가족마다 정한 보호자에 맞춰, 보호자와 보호자가 아닌 가족을 모두 잇는다. */
export function syncFamilyLinks(subscription) {
  revoke(
    all(
      `select l.id from family_links l where l.status <> 'revoked'
       and exists (select 1 from subscription_members m
         where m.subscription_id = ? and m.user_id in (l.guardian_id, l.ward_id))
       and not exists (select 1 from subscription_members g
         join subscription_members w on w.subscription_id = g.subscription_id
         where g.user_id = l.guardian_id and g.guardian = 1 and w.user_id = l.ward_id and w.guardian = 0)`,
      subscription,
    ),
  );
  run(
    `insert into family_links (guardian_id, ward_id, relation, requested_by, status, accepted_at,
       share_summary, share_questions, share_audio, share_arrival)
     select g.user_id, w.user_id, 'other', g.user_id, 'accepted', now(), 1, 1, 1, 1
     from subscription_members g join subscription_members w on w.subscription_id = g.subscription_id
     where g.subscription_id = ? and g.guardian = 1 and w.guardian = 0
     on conflict (guardian_id, ward_id) do update set status = 'accepted',
       accepted_at = coalesce(family_links.accepted_at, now()),
       share_summary = 1, share_questions = 1, share_audio = 1, share_arrival = 1
     where family_links.status <> 'accepted'`,
    subscription,
  );
}

function detachMember(subscription, user) {
  revoke(
    all(
      `select l.id from family_links l where l.status <> 'revoked' and ? in (l.guardian_id, l.ward_id)
       and exists (select 1 from subscription_members m where m.subscription_id = ? and m.user_id <> ?
         and m.user_id in (l.guardian_id, l.ward_id))`,
      user,
      subscription,
      user,
    ),
  );
  run(
    'delete from subscription_members where subscription_id = ? and user_id = ?',
    subscription,
    user,
  );
}

function checkSize(size) {
  if (!Number.isInteger(size) || size < 2 || size > 4) throw fail('invalid_max_members');
}

// 헷갈리는 0, O, 1, I를 뺀 32글자
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SCOPES = ['summary', 'questions', 'audio', 'arrival'];

const forUsers = {
  can_view(_claims, { p_patient, p_scope }) {
    if (!SCOPES.includes(p_scope)) return false;
    const patient = toDb(p_patient, 'UUID');
    return (
      get(`select ${canView('t.id', p_scope)} as ok from (select ? as id) t`, patient).ok === 1
    );
  },

  // ───────────── 가입과 동의 ─────────────
  complete_onboarding(claims, input) {
    const me = inPerson(claims);
    const name = String(input.display_name ?? '').trim();
    if (name.length < 1 || name.length > 30) throw fail('invalid_name');
    if (input.privacy !== true || input.health_record !== true) {
      throw fail('required_consent_missing');
    }
    run(
      'update profiles set display_name = ?, is_minor = ? where id = ?',
      name,
      input.is_minor === true ? 1 : 0,
      me,
    );
    const consents = {
      privacy: true,
      health_record: true,
      health_profile: input.health_profile === true,
    };
    for (const [kind, granted] of Object.entries(consents)) {
      run(
        'insert into user_consents (user_id, kind, version, granted) values (?, ?, ?, ?)',
        me,
        kind,
        toDb(input.version, 'TEXT'),
        granted ? 1 : 0,
      );
    }
  },
  set_health_profile_consent(claims, { granted, version }) {
    const me = inPerson(claims);
    run(
      "insert into user_consents (user_id, kind, version, granted) values (?, 'health_profile', ?, ?)",
      me,
      toDb(version, 'TEXT'),
      granted === true ? 1 : 0,
    );
    // 동의를 거두면 저장된 건강 정보도 함께 지운다.
    if (granted !== true) {
      run(
        `update health_profiles set conditions = '[]', medications = '[]', allergies = '[]', note = '',
           updated_at = now() where user_id = ?`,
        me,
      );
    }
  },

  // ───────────── 가족 플랜 ─────────────
  create_subscription(claims, { max_members }) {
    const me = inPerson(claims);
    checkSize(max_members);
    if (mySubscription()) throw fail('already_subscribed');
    const { id } = get(
      'insert into subscriptions (owner_id, max_members) values (?, ?) returning id',
      me,
      max_members,
    );
    run(
      "insert into subscription_members (subscription_id, user_id, role) values (?, ?, 'owner')",
      id,
      me,
    );
    return id;
  },
  update_max_members(claims, { max_members }) {
    const { id } = ownedSubscription(claims);
    checkSize(max_members);
    if (memberCount(id) > max_members) throw fail('below_current_members');
    run('update subscriptions set max_members = ? where id = ?', max_members, id);
  },
  create_invite(claims) {
    const { id, max_members } = ownedSubscription(claims);
    if (memberCount(id) >= max_members) throw fail('subscription_full');
    const code = Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
    return all(
      `insert into subscription_invites (code, subscription_id, expires_at) values (?, ?, ?)
       returning code, expires_at`,
      code,
      id,
      later(24 * HOUR),
    );
  },
  join_subscription(claims, { code }) {
    const me = inPerson(claims);
    const clean = String(code ?? '')
      .replace(/[\s-]/g, '')
      .toUpperCase();
    const invite = get(
      `select i.used_at, i.expires_at, s.id, s.max_members from subscription_invites i
       join subscriptions s on s.id = i.subscription_id where i.code = ? and s.status = 'active'`,
      clean,
    );
    if (!invite) throw fail('invite_invalid');
    if (mySubscription()) throw fail('already_subscribed');
    if (invite.used_at) throw fail('invite_used');
    if (invite.expires_at <= later(0)) throw fail('invite_expired');
    if (memberCount(invite.id) >= invite.max_members) throw fail('subscription_full');
    run(
      "insert into subscription_members (subscription_id, user_id, role) values (?, ?, 'member')",
      invite.id,
      me,
    );
    run('update subscription_invites set used_by = ?, used_at = now() where code = ?', me, clean);
    syncFamilyLinks(invite.id);
    return invite.id;
  },
  leave_subscription(claims) {
    const me = inPerson(claims);
    const subscription = mySubscription();
    if (!subscription) throw fail('not_a_member');
    if (get('select 1 from subscriptions where id = ? and owner_id = ?', subscription, me)) {
      if (memberCount(subscription) > 1) throw fail('owner_has_members');
      run('delete from subscriptions where id = ?', subscription);
    } else {
      detachMember(subscription, me);
      syncFamilyLinks(subscription);
    }
  },
  remove_member(claims, { user_id }) {
    const { id } = ownedSubscription(claims);
    const user = toDb(user_id, 'UUID');
    if (user === claims.sub) throw fail('cannot_remove_owner');
    if (!isMember(id, user)) throw fail('not_a_member');
    detachMember(id, user);
    syncFamilyLinks(id);
  },
  /** 플랜을 만든 사람이 가족의 보호자를 정한다. 바뀌면 다른 가족에게 알린다. */
  set_family_guardians(claims, { guardians }) {
    const { id } = ownedSubscription(claims);
    const given = Array.isArray(guardians) ? guardians : [];
    const chosen = [...new Set(given.map((user) => toDb(user, 'UUID')))];
    if (chosen.length > 2) throw fail('guardian_limit');
    if (!chosen.every((user) => isMember(id, user))) throw fail('not_a_member');
    const members = all(
      'select user_id, guardian from subscription_members where subscription_id = ?',
      id,
    );
    const changed = members.filter((m) => (m.guardian === 1) !== chosen.includes(m.user_id));
    if (changed.length === 0) return;
    for (const member of changed) {
      run(
        'update subscription_members set guardian = ? where user_id = ?',
        1 - member.guardian,
        member.user_id,
      );
    }
    syncFamilyLinks(id);
    for (const { user_id } of members) {
      if (user_id === claims.sub) continue;
      run(
        `insert into notifications (user_id, type, title, body, data) values
           (?, 'link_accepted', 'CareMate', '우리 가족의 보호자가 바뀌었어요', '{"path":"/family/guardians"}')`,
        user_id,
      );
    }
  },

  // ───────────── 알림과 처방 ─────────────
  register_push_token(claims, { token, platform }) {
    const me = inPerson(claims);
    if (
      !/^(Expo|Exponent)PushToken\[[^\]]{1,200}\]$/.test(token) ||
      !['ios', 'android'].includes(platform)
    ) {
      throw fail('invalid_token');
    }
    // 같은 휴대폰에서 계정을 바꾸면 토큰의 주인도 바뀐다.
    run(
      `insert into push_tokens (token, user_id, platform) values (?, ?, ?)
       on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform, updated_at = now()`,
      token,
      me,
      platform,
    );
  },
  /** 녹음하지 않은 진료와 받은 약을 한 번에 적는다. */
  register_visit(_claims, input) {
    const patient = toDb(input.p_patient, 'UUID');
    if (!get(`select 1 from (select ? as id) t where ${canView('t.id', 'summary')}`, patient)) {
      throw new RestError(403, '42501', 'not allowed');
    }
    const at = toDb(input.p_at, 'TIMESTAMP');
    const { id } = get(
      `insert into visits (patient_id, hospital_id, department, status, consent, started_at, ended_at, created_at)
       values (?, ?, ?, 'done', 'declined', ?, ?, ?) returning id`,
      patient,
      toDb(input.p_hospital, 'UUID'),
      toDb(input.p_department ?? '', 'TEXT'),
      at,
      at,
      at,
    );
    for (const medicine of Array.isArray(input.p_medicines) ? input.p_medicines : []) {
      run(
        `insert into visit_medications (visit_id, name, dosage, instruction, days, confirmed)
         values (?, ?, ?, ?, ?, 1)`,
        id,
        toDb(medicine.name, 'TEXT'),
        toDb(medicine.dosage ?? '', 'TEXT'),
        toDb(medicine.instruction ?? '', 'TEXT'),
        toDb(medicine.days, 'INTEGER'),
      );
    }
    return id;
  },
};

const squeeze = (name) => name.replaceAll(' ', '');

const forServer = {
  /** 요약을 한 번에 저장한다. 처음 저장한 호출만 true를 받아 알림도 한 번만 간다. */
  save_visit_summary(_claims, { p_visit, p_result }) {
    const visit = get('select status from visits where id = ?', p_visit);
    if (!visit || visit.status === 'done') return false;
    run('delete from summary_sentences where visit_id = ?', p_visit);
    for (const s of p_result.sentences) {
      run(
        `insert into summary_sentences (visit_id, ord, text, segment_seqs, start_ms, end_ms)
         values (?, ?, ?, ?, ?, ?)`,
        p_visit,
        s.ord,
        s.text,
        JSON.stringify(s.segment_seqs ?? []),
        s.start_ms ?? null,
        s.end_ms ?? null,
      );
    }
    const { summary } = p_result;
    const lists = ['symptoms', 'findings', 'tests', 'precautions', 'lifestyle'];
    // 사용자가 확인한 날짜는 덮어쓰지 않는다.
    run(
      `insert into visit_summaries (visit_id, ${lists.join(', ')}, next_visit_date) values (?, ?, ?, ?, ?, ?, ?)
       on conflict (visit_id) do update set ${lists.map((c) => `${c} = excluded.${c}`).join(', ')},
         next_visit_date = case when visit_summaries.next_visit_confirmed = 1
           then visit_summaries.next_visit_date else excluded.next_visit_date end`,
      p_visit,
      ...lists.map((name) => JSON.stringify(summary[name] ?? [])),
      summary.next_visit_date ?? null,
    );
    // 사용자가 확인한 약은 남기고, 확인 안 된 약만 새로 쓴다.
    run('delete from visit_medications where visit_id = ? and confirmed = 0', p_visit);
    const kept = all('select name from visit_medications where visit_id = ?', p_visit).map((m) =>
      squeeze(m.name),
    );
    for (const m of p_result.medications) {
      if (kept.includes(squeeze(m.name))) continue;
      run(
        'insert into visit_medications (visit_id, name, dosage, instruction) values (?, ?, ?, ?)',
        p_visit,
        m.name,
        m.dosage ?? '',
        m.instruction ?? '',
      );
    }
    run("update visits set status = 'done' where id = ?", p_visit);
    return true;
  },
};

/** 돌려줄 값이 없는 함수는 undefined를 돌려준다. */
export function callProcedure(claims, name, args) {
  const procedures = claims.role === 'service_role' ? forServer : forUsers;
  if (!Object.hasOwn(procedures, name)) throw new RestError(404, 'PGRST202', 'unknown function');
  return procedures[name](claims, args);
}
