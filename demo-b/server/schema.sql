-- 데모B에만 있는 표. 실제 앱에 넣으려면 팀이 정한 뒤 supabase/migrations에 새 마이그레이션으로 옮긴다.

-- ───────────── 약 먹는 시간 ─────────────
create table public.medicines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  memo text not null default '' check (char_length(memo) <= 60),   -- 예: 식사 후 한 알. 본인이 적는다.
  times text[] not null check (cardinality(times) between 1 and 6),  -- '08:00' 형식, 기기 시간
  remind boolean not null default true,
  -- 약 일정에서 고른 약과 그 먹는 기간. 약 일정의 날짜는 바뀌지 않아 옮겨 적어 둔다.
  -- 피보호자의 약 일정은 보호자가 읽을 수 없어, 기간을 여기서 읽는다.
  course_id uuid references public.medication_courses(id) on delete cascade,
  starts_on date,
  ends_on date,                                                      -- 비어 있으면 계속 먹는 약
  created_at timestamptz not null default now()
);
create table public.medicine_intakes (
  medicine_id uuid not null references public.medicines(id) on delete cascade,
  day date not null,
  time text not null,
  taken_at timestamptz not null default now(),
  primary key (medicine_id, day, time)
);

-- ───────────── 일정 ─────────────
create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('visit','test')),
  title text not null check (char_length(title) between 1 and 40),
  hospital_id uuid references public.hospitals(id) on delete set null,
  starts_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index on public.appointments (user_id, starts_at);

-- ───────────── 가족 공지와 대화 ─────────────
create table public.family_posts (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null default public.my_subscription() references public.subscriptions(id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('notice','chat')),
  body text not null check (char_length(body) between 1 and 300),
  created_at timestamptz not null default now()
);
create index on public.family_posts (subscription_id, created_at desc);

-- ───────────── 약국 (병원 탭의 지도) ─────────────
create table public.pharmacies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text not null,
  phone text not null,
  lat double precision not null,
  lng double precision not null
);

alter table public.medicines enable row level security;
alter table public.medicine_intakes enable row level security;
alter table public.appointments enable row level security;
alter table public.family_posts enable row level security;
alter table public.pharmacies enable row level security;

-- 보호자는 자기 프로필에서도 피보호자의 약과 일정을 보고, 대신 적거나 고칠 수 있다.
create policy medicines_shared on public.medicines for all to authenticated
  using (public.can_view(user_id, 'summary')) with check (public.can_view(user_id, 'summary'));
create policy intakes_shared on public.medicine_intakes for all to authenticated
  using (exists (select 1 from public.medicines m where m.id = medicine_id and public.can_view(m.user_id, 'summary')))
  with check (exists (select 1 from public.medicines m where m.id = medicine_id and public.can_view(m.user_id, 'summary')));
create policy appointments_shared on public.appointments for all to authenticated
  using (public.can_view(user_id, 'summary')) with check (public.can_view(user_id, 'summary'));
create policy posts_read on public.family_posts for select to authenticated
  using (subscription_id = public.my_subscription());
create policy posts_write on public.family_posts for insert to authenticated
  with check (author_id = auth.uid() and subscription_id = public.my_subscription());
create policy posts_delete on public.family_posts for delete to authenticated using (author_id = auth.uid());
create policy pharmacies_read on public.pharmacies for select to authenticated using (true);

grant select, insert, update, delete on
  public.medicines, public.medicine_intakes, public.appointments, public.family_posts to authenticated;
grant select on public.pharmacies to authenticated;

-- ───────────── 보호자의 쓰기 권한 (기존 표) ─────────────
-- 녹음, 대화 전문, 건강 정보, 진료 지우기는 피보호자 프로필로 들어가서 한다(아래 '프로필로 넘어가기').
create policy visits_register on public.visits for insert to authenticated
  with check (public.can_view(patient_id, 'summary') and status = 'done' and consent = 'declined' and audio_path is null);
create policy summaries_shared on public.visit_summaries for update to authenticated
  using (public.can_view(public.visit_patient(visit_id), 'summary'))
  with check (public.can_view(public.visit_patient(visit_id), 'summary'));
create policy meds_shared on public.visit_medications for all to authenticated
  using (public.can_view(public.visit_patient(visit_id), 'summary'))
  with check (public.can_view(public.visit_patient(visit_id), 'summary'));
create policy questions_shared_edit on public.questions for update to authenticated
  using (public.can_view(patient_id, 'questions')) with check (public.can_view(patient_id, 'questions'));
create policy questions_shared_delete on public.questions for delete to authenticated
  using (public.can_view(patient_id, 'questions'));

-- ───────────── 가족 단위의 보호자 (최대 2명) ─────────────
-- 가족마다 보호자를 정하면, 보호자가 아닌 모든 가족이 그 보호자들의 피보호자가 된다.
-- family_links는 사람이 고치지 않고 여기에 맞춰 저절로 만들어진다. 요청, 수락, 공유 범위는 없다.
alter table public.subscription_members add column guardian boolean not null default false;
revoke execute on function
  public.request_link(uuid, text, text), public.respond_link(uuid, boolean, boolean),
  public.update_share(uuid, boolean, boolean, boolean, boolean), public.revoke_link(uuid) from authenticated;

create function public.sync_family_links() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  family uuid := coalesce(new.subscription_id, old.subscription_id);
begin
  update public.family_links l set status = 'revoked', accepted_at = null
  where l.status <> 'revoked'
    and exists (select 1 from public.subscription_members m
                where m.subscription_id = family and m.user_id in (l.guardian_id, l.ward_id))
    and not exists (select 1 from public.subscription_members g
                      join public.subscription_members w on w.subscription_id = g.subscription_id
                    where g.user_id = l.guardian_id and g.guardian and w.user_id = l.ward_id and not w.guardian);
  insert into public.family_links as l (guardian_id, ward_id, relation, requested_by, status, accepted_at,
    share_summary, share_questions, share_audio, share_arrival)
  select g.user_id, w.user_id, 'other', g.user_id, 'accepted', now(), true, true, true, true
  from public.subscription_members g join public.subscription_members w on w.subscription_id = g.subscription_id
  where g.subscription_id = family and g.guardian and not w.guardian
  on conflict (guardian_id, ward_id) do update set status = 'accepted', accepted_at = coalesce(l.accepted_at, now()),
    share_summary = true, share_questions = true, share_audio = true, share_arrival = true;
  return null;
end $$;
create trigger sync_family_links after insert or delete or update of guardian on public.subscription_members
  for each row execute function public.sync_family_links();

/* 플랜을 만든 사람이 가족의 보호자를 정한다. 바뀌면 모든 가족에게 알린다. */
create function public.set_family_guardians(guardians uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare
  family uuid := public.lock_owned_subscription();
  chosen uuid[] := array(select distinct unnest(coalesce(guardians, '{}')));
begin
  if cardinality(chosen) > 2 then raise exception 'guardian_limit'; end if;
  if (select count(*) from public.subscription_members m
      where m.subscription_id = family and m.user_id = any(chosen)) <> cardinality(chosen) then
    raise exception 'not_a_member';
  end if;
  update public.subscription_members m set guardian = (m.user_id = any(chosen))
  where m.subscription_id = family and m.guardian <> (m.user_id = any(chosen));
  if not found then return; end if;
  insert into public.notifications (user_id, type, title, body, data)
  select m.user_id, 'link_accepted', 'CareMate', '우리 가족의 보호자가 바뀌었어요', '{"path":"/family/guardians"}'
  from public.subscription_members m where m.subscription_id = family and m.user_id <> auth.uid();
end $$;
revoke execute on function public.sync_family_links(), public.set_family_guardians(uuid[]) from public, anon;
grant execute on function public.set_family_guardians(uuid[]) to authenticated;

-- ───────────── 처방 ─────────────
alter table public.visit_medications add column days int check (days between 1 and 365);  -- 며칠 치. 모르면 null

/* 녹음하지 않은 진료와 받은 약을 한 번에 적는다. 권한은 부른 사람의 RLS를 따른다. */
create function public.register_visit(p_patient uuid, p_hospital uuid, p_department text, p_at timestamptz, p_medicines jsonb)
returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  visit uuid := gen_random_uuid();
begin
  insert into public.visits (id, patient_id, hospital_id, department, status, consent, started_at, ended_at, created_at)
  values (visit, p_patient, p_hospital, coalesce(p_department, ''), 'done', 'declined', p_at, p_at, p_at);
  insert into public.visit_medications (visit_id, name, dosage, instruction, days, confirmed)
  select visit, m.name, coalesce(m.dosage, ''), coalesce(m.instruction, ''), m.days, true
  from jsonb_to_recordset(p_medicines) as m(name text, dosage text, instruction text, days int);
  return visit;
end $$;
revoke execute on function public.register_visit(uuid, uuid, text, timestamptz, jsonb) from public, anon;
grant execute on function public.register_visit(uuid, uuid, text, timestamptz, jsonb) to authenticated;

-- ───────────── 새 진료의 처방 자동 확인 ─────────────
-- 진료가 등록되거나(요약이 끝나거나) 처방이 바뀔 때마다 서버(checkPrescriptions.js)에 알린다.
create function public.prescription_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'visits' then
    perform pg_notify('prescription_check', new.id::text);
  else
    perform pg_notify('prescription_check', coalesce(new.visit_id, old.visit_id)::text);
  end if;
  return null;
end $$;
create trigger visit_registered after insert on public.visits
  for each row when (new.status = 'done') execute function public.prescription_changed();
create trigger visit_finished after update of status on public.visits
  for each row when (new.status = 'done' and old.status <> 'done') execute function public.prescription_changed();
create trigger prescription_changed after insert or update or delete on public.visit_medications
  for each row execute function public.prescription_changed();

/* 이미 알린 내용. 서버만 읽고 쓴다. */
create table public.prescription_checks (
  visit_id uuid primary key references public.visits(id) on delete cascade,
  alerted text[] not null default '{}',
  checked_at timestamptz not null default now()
);
alter table public.prescription_checks enable row level security;
revoke all on public.prescription_checks from anon, authenticated;

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in
  ('visit_arrived','summary_ready','link_request','link_accepted','question_added','prescription_check'));

-- ───────────── 피보호자 프로필로 넘어가기 ─────────────
-- 보호자는 피보호자의 프로필로 들어가 모든 기능을 쓴다.
-- 이때 토큰의 sub는 피보호자이고, act.sub에 실제로 쓰는 보호자가 남는다 (server/profile.js).

/* 남의 프로필로 들어온 보호자. 본인이면 null */
create function public.acting_guardian() returns uuid language sql stable set search_path = '' as $$
  select (nullif(current_setting('request.jwt.claims', true), '')::jsonb -> 'act' ->> 'sub')::uuid
$$;

-- 가족의 보호자, 요금제, 동의, 알림 받을 휴대폰은 본인으로 로그인해서만 바꾼다.
create function public.only_in_person() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if public.acting_guardian() is not null then raise exception 'only_in_person'; end if;
  return coalesce(new, old);
end $$;
create trigger only_in_person before insert or update or delete on public.family_links
  for each row execute function public.only_in_person();
create trigger only_in_person before insert or update or delete on public.subscriptions
  for each row execute function public.only_in_person();
create trigger only_in_person before insert or update or delete on public.subscription_members
  for each row execute function public.only_in_person();
create trigger only_in_person before insert or update or delete on public.subscription_invites
  for each row execute function public.only_in_person();
create trigger only_in_person before insert or update or delete on public.user_consents
  for each row execute function public.only_in_person();
create trigger only_in_person before insert or update or delete on public.push_tokens
  for each row execute function public.only_in_person();

/* 대신 쓴 질문과 가족 대화에는 실제로 쓴 사람을 남긴다. */
create function public.write_as_guardian() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if public.acting_guardian() is null then return new; end if;
  new.author_id := public.acting_guardian();
  if tg_table_name = 'questions' then new.source := 'guardian'; end if;
  return new;
end $$;
create trigger write_as_guardian before insert on public.questions
  for each row execute function public.write_as_guardian();
create trigger write_as_guardian before insert on public.family_posts
  for each row execute function public.write_as_guardian();
create policy questions_acting on public.questions for insert to authenticated
  with check (patient_id = auth.uid() and author_id = public.acting_guardian() and source = 'guardian');
create policy posts_acting on public.family_posts for insert to authenticated
  with check (author_id = public.acting_guardian() and subscription_id = public.my_subscription());

/* 보호자가 대신 담은 질문은 본인에게 알린다. */
create function public.tell_new_question() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (user_id, type, title, body, data, event_key)
  values (new.patient_id, 'question_added', 'CareMate', '가족이 물어볼 질문을 추가했어요',
    '{"path":"/questions"}', 'question_added:' || new.id);
  return null;
end $$;
create trigger tell_new_question after insert on public.questions
  for each row when (new.source = 'guardian' and new.author_id = public.acting_guardian())
  execute function public.tell_new_question();

/* 보호자가 대신 보아도 본인의 알림은 읽지 않은 채로 둔다. */
create function public.keep_unread() returns trigger language plpgsql set search_path = '' as $$
begin
  if public.acting_guardian() is not null then new.read_at := old.read_at; end if;
  return new;
end $$;
create trigger keep_unread before update on public.notifications
  for each row execute function public.keep_unread();

-- ───────────── 꺼진 앱에 보내는 푸시 ─────────────
create function public.push_notification() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_notify('push', new.id::text);
  return null;
end $$;
create trigger push_notification after insert on public.notifications
  for each row execute function public.push_notification();
