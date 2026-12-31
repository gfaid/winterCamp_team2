-- MVP의 SQLite 표. supabase/migrations와 demo-b/server/schema.sql을 합친 것과 이름, 열, 제약이 같다.
-- 나중에 Supabase로 옮길 때 표마다 그대로 옮긴다. 누가 무엇을 볼 수 있는지는 access.js에 있다.
-- BOOLEAN은 0과 1, TIMESTAMP는 UTC 글자(2026-12-31T00:00:00.000Z), 목록은 JSON으로 둔다 (types.js).
-- uuid(), now(), acting(), changed()는 db.js가 넣어 주는 함수다.

-- ───────────── 로그인 (Supabase Auth 자리) ─────────────
create table users (
  id UUID primary key default (uuid()),
  email TEXT not null unique,
  password_hash TEXT not null,
  created_at TIMESTAMP not null default (now())
);
create table sessions (
  token_hash TEXT primary key,
  user_id UUID not null references users(id) on delete cascade,
  created_at TIMESTAMP not null default (now())
);
create table settings (key TEXT primary key, value TEXT not null);

-- ───────────── 사용자, 구독, 가족 ─────────────
create table profiles (
  id UUID primary key references users(id) on delete cascade,
  display_name TEXT not null default '',
  is_minor BOOLEAN not null default 0,
  created_at TIMESTAMP not null default (now())
);
create table health_profiles (
  user_id UUID primary key references profiles(id) on delete cascade,
  conditions JSON not null default '[]',
  medications JSON not null default '[]',
  allergies JSON not null default '[]',
  note TEXT not null default '',
  updated_at TIMESTAMP not null default (now())
);
create table user_consents (
  id UUID primary key default (uuid()),
  user_id UUID not null references profiles(id) on delete cascade,
  kind TEXT not null check (kind in ('privacy','health_record','health_profile')),
  version TEXT not null check (length(version) between 1 and 40),
  granted BOOLEAN not null,
  decided_at TIMESTAMP not null default (now())
);
create index consents_by_user on user_consents (user_id, kind, decided_at desc);
create table subscriptions (
  id UUID primary key default (uuid()),
  owner_id UUID not null unique references profiles(id) on delete cascade,
  max_members INTEGER not null check (max_members between 2 and 4),
  status TEXT not null default 'active' check (status in ('active','canceled')),
  created_at TIMESTAMP not null default (now())
);
create table subscription_members (
  subscription_id UUID not null references subscriptions(id) on delete cascade,
  user_id UUID not null unique references profiles(id) on delete cascade,
  role TEXT not null check (role in ('owner','member')),
  guardian BOOLEAN not null default 0,
  joined_at TIMESTAMP not null default (now()),
  primary key (subscription_id, user_id)
);
create table subscription_invites (
  code TEXT primary key,
  subscription_id UUID not null references subscriptions(id) on delete cascade,
  expires_at TIMESTAMP not null,
  used_by UUID references profiles(id) on delete set null,
  used_at TIMESTAMP,
  created_at TIMESTAMP not null default (now())
);
-- 가족의 보호자에 맞춰 rpc.js가 만든다. 사람이 직접 고치지 않는다.
create table family_links (
  id UUID primary key default (uuid()),
  guardian_id UUID not null references profiles(id) on delete cascade,
  ward_id UUID not null references profiles(id) on delete cascade,
  relation TEXT not null check (relation in ('parent_of','child_of','spouse','other')),
  requested_by UUID not null references profiles(id) on delete cascade,
  requested_at TIMESTAMP not null default (now()),
  status TEXT not null default 'pending' check (status in ('pending','accepted','revoked')),
  share_summary BOOLEAN not null default 1,
  share_questions BOOLEAN not null default 1,
  share_audio BOOLEAN not null default 0,
  share_arrival BOOLEAN not null default 0,
  accepted_at TIMESTAMP,
  created_at TIMESTAMP not null default (now()),
  unique (guardian_id, ward_id),
  check (guardian_id <> ward_id)
);
create index links_by_ward on family_links (ward_id);

-- ───────────── 알림 ─────────────
create table push_tokens (
  token TEXT primary key,
  user_id UUID not null references profiles(id) on delete cascade,
  platform TEXT not null check (platform in ('ios','android')),
  updated_at TIMESTAMP not null default (now())
);
create table push_tickets (
  id TEXT primary key,
  token TEXT not null references push_tokens(token) on delete cascade on update cascade,
  created_at TIMESTAMP not null default (now())
);
create table notifications (
  id UUID primary key default (uuid()),
  user_id UUID not null references profiles(id) on delete cascade,
  type TEXT not null check (type in
    ('visit_arrived','summary_ready','link_request','link_accepted','question_added','prescription_check')),
  title TEXT not null,
  body TEXT not null,
  data JSON not null default '{}',
  event_key TEXT,
  read_at TIMESTAMP,
  created_at TIMESTAMP not null default (now()),
  unique (user_id, event_key)
);
create index notifications_by_user on notifications (user_id, created_at desc);

-- ───────────── 병원과 진료 ─────────────
create table hospitals (
  id UUID primary key default (uuid()),
  name TEXT not null,
  address TEXT not null default '',
  phone TEXT not null default '',
  lat REAL not null,
  lng REAL not null,
  created_by UUID references profiles(id) on delete set null,
  created_at TIMESTAMP not null default (now())
);
create table user_hospitals (
  user_id UUID not null references profiles(id) on delete cascade,
  hospital_id UUID not null references hospitals(id) on delete cascade,
  radius_m INTEGER not null default 150 check (radius_m between 100 and 500),
  geofence_enabled BOOLEAN not null default 1,
  primary key (user_id, hospital_id)
);
create table pharmacies (
  id UUID primary key default (uuid()),
  name TEXT not null,
  address TEXT not null,
  phone TEXT not null,
  lat REAL not null,
  lng REAL not null
);
create table visits (
  id UUID primary key default (uuid()),
  patient_id UUID not null references profiles(id) on delete cascade,
  hospital_id UUID references hospitals(id) on delete set null,
  department TEXT not null default '',
  status TEXT not null default 'arrived' check (status in ('arrived','in_progress','processing','done','failed')),
  consent TEXT not null default 'unknown' check (consent in ('unknown','granted','declined')),
  consent_at TIMESTAMP,
  started_at TIMESTAMP,
  ended_at TIMESTAMP,
  manual_note TEXT not null default '',
  audio_path TEXT,
  audio_expires_at TIMESTAMP,
  created_at TIMESTAMP not null default (now())
);
create index visits_by_patient on visits (patient_id, created_at desc);
create table transcript_segments (
  id UUID primary key default (uuid()),
  visit_id UUID not null references visits(id) on delete cascade,
  seq INTEGER not null,
  raw_speaker TEXT,
  speaker TEXT not null default 'unknown' check (speaker in ('doctor','patient','unknown')),
  text TEXT not null,
  start_ms INTEGER not null,
  end_ms INTEGER not null,
  unique (visit_id, seq)
);

-- ───────────── 요약과 질문 ─────────────
create table visit_summaries (
  visit_id UUID primary key references visits(id) on delete cascade,
  symptoms JSON not null default '[]',
  findings JSON not null default '[]',
  tests JSON not null default '[]',
  precautions JSON not null default '[]',
  lifestyle JSON not null default '[]',
  next_visit_date DATE,
  next_visit_confirmed BOOLEAN not null default 0,
  created_at TIMESTAMP not null default (now())
);
create table summary_sentences (
  id UUID primary key default (uuid()),
  visit_id UUID not null references visits(id) on delete cascade,
  ord INTEGER not null,
  text TEXT not null,
  segment_seqs JSON not null default '[]',
  start_ms INTEGER,
  end_ms INTEGER,
  explanation TEXT,
  unique (visit_id, ord)
);
create table visit_medications (
  id UUID primary key default (uuid()),
  visit_id UUID not null references visits(id) on delete cascade,
  name TEXT not null,
  dosage TEXT not null default '',
  instruction TEXT not null default '',
  days INTEGER check (days between 1 and 365),
  confirmed BOOLEAN not null default 0
);
create index medications_by_visit on visit_medications (visit_id);
create table questions (
  id UUID primary key default (uuid()),
  patient_id UUID not null references profiles(id) on delete cascade,
  visit_id UUID references visits(id) on delete set null,
  author_id UUID references profiles(id) on delete set null,
  source TEXT not null check (source in ('ai','patient','guardian')),
  text TEXT not null,
  status TEXT not null default 'pending' check (status in ('pending','asked','dismissed')),
  answer_note TEXT not null default '',
  evidence_visit_id UUID references visits(id) on delete set null,
  evidence_label TEXT,
  created_at TIMESTAMP not null default (now())
);
create index questions_by_patient on questions (patient_id, status, created_at);
/* 처방 자동 확인이 이미 알린 내용. 서버만 읽고 쓴다. */
create table prescription_checks (
  visit_id UUID primary key references visits(id) on delete cascade,
  alerted JSON not null default '[]',
  checked_at TIMESTAMP not null default (now())
);

-- ───────────── 약, 일정, 가족 대화 ─────────────
create table medicines (
  id UUID primary key default (uuid()),
  user_id UUID not null default (uid()) references profiles(id) on delete cascade,
  name TEXT not null check (length(name) between 1 and 40),
  memo TEXT not null default '' check (length(memo) <= 60),
  times JSON not null check (json_array_length(times) between 1 and 6),
  remind BOOLEAN not null default 1,
  created_at TIMESTAMP not null default (now())
);
create index medicines_by_user on medicines (user_id);
create table medicine_intakes (
  medicine_id UUID not null references medicines(id) on delete cascade,
  day DATE not null,
  time TEXT not null,
  taken_at TIMESTAMP not null default (now()),
  primary key (medicine_id, day, time)
);
create table appointments (
  id UUID primary key default (uuid()),
  user_id UUID not null default (uid()) references profiles(id) on delete cascade,
  kind TEXT not null check (kind in ('visit','test')),
  title TEXT not null check (length(title) between 1 and 40),
  hospital_id UUID references hospitals(id) on delete set null,
  starts_at TIMESTAMP not null,
  created_at TIMESTAMP not null default (now())
);
create index appointments_by_user on appointments (user_id, starts_at);
create table family_posts (
  id UUID primary key default (uuid()),
  subscription_id UUID not null default (my_subscription()) references subscriptions(id) on delete cascade,
  author_id UUID not null default (uid()) references profiles(id) on delete cascade,
  kind TEXT not null check (kind in ('notice','chat')),
  body TEXT not null check (length(body) between 1 and 300),
  created_at TIMESTAMP not null default (now())
);
create index posts_by_family on family_posts (subscription_id, created_at desc);

-- ───────────── 바뀐 것을 알리기 (화면 새로고침, 처방 자동 확인) ─────────────
create trigger visits_insert after insert on visits begin select changed('visits', 'INSERT', new.id); end;
create trigger visits_update after update on visits begin select changed('visits', 'UPDATE', new.id); end;
create trigger visits_delete after delete on visits begin select changed('visits', 'DELETE', old.id); end;
create trigger questions_insert after insert on questions begin select changed('questions', 'INSERT', new.id); end;
create trigger questions_update after update on questions begin select changed('questions', 'UPDATE', new.id); end;
create trigger questions_delete after delete on questions begin select changed('questions', 'DELETE', old.id); end;
create trigger notifications_insert after insert on notifications begin select changed('notifications', 'INSERT', new.id); end;
create trigger notifications_update after update on notifications begin select changed('notifications', 'UPDATE', new.id); end;
create trigger notifications_delete after delete on notifications begin select changed('notifications', 'DELETE', old.id); end;
create trigger links_insert after insert on family_links begin select changed('family_links', 'INSERT', new.id); end;
create trigger links_update after update on family_links begin select changed('family_links', 'UPDATE', new.id); end;
create trigger links_delete after delete on family_links begin select changed('family_links', 'DELETE', old.id); end;
create trigger prescription_visit_insert after insert on visits when new.status = 'done'
  begin select changed('prescriptions', 'CHECK', new.id); end;
create trigger prescription_visit_done after update of status on visits when new.status = 'done' and old.status <> 'done'
  begin select changed('prescriptions', 'CHECK', new.id); end;
create trigger prescription_insert after insert on visit_medications begin select changed('prescriptions', 'CHECK', new.visit_id); end;
create trigger prescription_update after update on visit_medications begin select changed('prescriptions', 'CHECK', new.visit_id); end;
create trigger prescription_delete after delete on visit_medications begin select changed('prescriptions', 'CHECK', old.visit_id); end;

-- ───────────── 피보호자 프로필로 들어온 보호자(acting())가 하는 일 ─────────────
/* 보호자가 대신 담은 질문은 본인에게 알린다. */
create trigger tell_new_question after insert on questions when new.source = 'guardian' and new.author_id = acting()
begin
  insert into notifications (user_id, type, title, body, data, event_key)
  values (new.patient_id, 'question_added', 'CareMate', '가족이 물어볼 질문을 추가했어요',
    '{"path":"/questions"}', 'question_added:' || new.id);
end;
/* 보호자가 대신 보아도 본인의 알림은 읽지 않은 채로 둔다. */
create trigger keep_unread after update of read_at on notifications when acting() is not null and new.read_at is not old.read_at
begin
  update notifications set read_at = old.read_at where id = new.id;
end;
