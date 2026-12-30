-- 데모B에만 있는 표. 실제 앱에 넣으려면 팀이 정한 뒤 supabase/migrations에 새 마이그레이션으로 옮긴다.

-- ───────────── 약 먹는 시간 ─────────────
create table public.medicines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  memo text not null default '' check (char_length(memo) <= 60),   -- 예: 식사 후 한 알. 본인이 적는다.
  times text[] not null check (cardinality(times) between 1 and 6),  -- '08:00' 형식, 기기 시간
  remind boolean not null default true,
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

-- 보호자는 "진료 요약"을 함께 보기로 한 피보호자의 약과 일정을 보고, 대신 적거나 고칠 수 있다.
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
-- 녹음, 대화 전문, 계정, 건강 정보는 여전히 본인만 다룬다. 녹음한 진료를 만들거나 진료를 지울 수도 없다.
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

-- ───────────── 한 가족의 보호자는 최대 2명 ─────────────
create function public.limit_guardians() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  family uuid;
begin
  if new.status = 'revoked' then return new; end if;
  select m.subscription_id into family from public.subscription_members m where m.user_id = new.guardian_id;
  -- 두 요청이 동시에 와도 한 명씩 세도록 구독 행을 잠근다.
  perform 1 from public.subscriptions s where s.id = family for update;
  -- 답을 기다리는 요청도 센다. 수락할 수 없는 요청이 남지 않게 한다.
  if (select count(distinct l.guardian_id) from public.family_links l
        join public.subscription_members m on m.user_id = l.guardian_id
      where m.subscription_id = family and l.status <> 'revoked' and l.guardian_id <> new.guardian_id) >= 2 then
    raise exception 'guardian_limit';
  end if;
  return new;
end $$;
create trigger limit_guardians before insert or update of status, guardian_id on public.family_links
  for each row execute function public.limit_guardians();

/* 우리 가족의 보호자. 남의 연결은 볼 수 없으므로 누구인지만 알려 준다. */
create function public.family_guardians() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select distinct l.guardian_id from public.family_links l
    join public.subscription_members m on m.user_id = l.guardian_id
  where m.subscription_id = public.my_subscription() and l.status <> 'revoked'
$$;
revoke execute on function public.limit_guardians(), public.family_guardians() from public, anon;
grant execute on function public.family_guardians() to authenticated;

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
