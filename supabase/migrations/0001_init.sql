-- CareMate 공통 스키마 (0단계에서 main에 먼저 올린다. 이후 수정 금지, 변경은 새 마이그레이션으로)
-- 파일 위치: supabase/migrations/0001_init.sql

-- ───────────── 테이블: 사용자·구독·관계 (파트3) ─────────────
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  is_minor boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.health_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  conditions text[] not null default '{}',
  medications text[] not null default '{}',
  allergies text[] not null default '{}',
  note text not null default '',
  updated_at timestamptz not null default now()
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles(id) on delete cascade,
  max_members int not null check (max_members between 2 and 4), -- 구독자 본인 포함
  status text not null default 'active' check (status in ('active','canceled')),
  created_at timestamptz not null default now()
);

create table public.subscription_members (
  subscription_id uuid not null references public.subscriptions(id) on delete cascade,
  user_id uuid not null unique references public.profiles(id) on delete cascade, -- 1인 1구독
  role text not null check (role in ('owner','member')),
  joined_at timestamptz not null default now(),
  primary key (subscription_id, user_id)
);

create table public.subscription_invites (
  code text primary key,
  subscription_id uuid not null references public.subscriptions(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '24 hours',
  used_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.family_links (
  id uuid primary key default gen_random_uuid(),
  guardian_id uuid not null references public.profiles(id) on delete cascade,
  ward_id uuid not null references public.profiles(id) on delete cascade,
  relation text not null check (relation in ('parent_of','child_of','spouse','other')), -- 보호자 기준: 부모/자녀/배우자/기타
  requested_by uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','revoked')),
  share_summary boolean not null default true,
  share_questions boolean not null default true,
  share_audio boolean not null default false,
  share_arrival boolean not null default false,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (guardian_id, ward_id),
  check (guardian_id <> ward_id)
);

create table public.push_tokens (
  token text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  platform text not null check (platform in ('ios','android')),
  updated_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('visit_arrived','summary_ready','link_request','link_accepted','question_added')),
  title text not null,
  body text not null,
  data jsonb not null default '{}',
  read_at timestamptz,
  created_at timestamptz not null default now()
);

-- ───────────── 테이블: 병원·진료 (파트1) ─────────────
create table public.hospitals (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text not null default '',
  phone text not null default '',
  lat double precision not null,
  lng double precision not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.user_hospitals (
  user_id uuid not null references public.profiles(id) on delete cascade,
  hospital_id uuid not null references public.hospitals(id) on delete cascade,
  radius_m int not null default 150 check (radius_m between 100 and 500),
  geofence_enabled boolean not null default true,
  primary key (user_id, hospital_id)
);

create table public.visits (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles(id) on delete cascade,
  hospital_id uuid references public.hospitals(id) on delete set null,
  department text not null default '',
  status text not null default 'arrived' check (status in ('arrived','in_progress','processing','done','failed')),
  consent text not null default 'unknown' check (consent in ('unknown','granted','declined')),
  consent_at timestamptz,
  started_at timestamptz,
  ended_at timestamptz,
  manual_note text not null default '',          -- 녹음 거절 시 직접 쓴 메모
  audio_path text,                               -- recordings/{patient_id}/{visit_id}.<확장자>
  audio_expires_at timestamptz,                  -- 업로드 시각 + 30일
  created_at timestamptz not null default now()
);
create index on public.visits (patient_id, created_at desc);

create table public.transcript_segments (
  id uuid primary key default gen_random_uuid(),
  visit_id uuid not null references public.visits(id) on delete cascade,
  seq int not null,
  raw_speaker text,                              -- STT가 준 화자 번호
  speaker text not null default 'unknown' check (speaker in ('doctor','patient','unknown')),
  text text not null,
  start_ms int not null,                         -- 녹음 파일 시작 기준
  end_ms int not null,
  unique (visit_id, seq)
);

-- ───────────── 테이블: 요약·질문 (파트2) ─────────────
create table public.visit_summaries (
  visit_id uuid primary key references public.visits(id) on delete cascade,
  symptoms text[] not null default '{}',
  findings text[] not null default '{}',
  tests text[] not null default '{}',
  precautions text[] not null default '{}',
  lifestyle text[] not null default '{}',
  next_visit_date date,
  next_visit_confirmed boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.summary_sentences (
  id uuid primary key default gen_random_uuid(),
  visit_id uuid not null references public.visits(id) on delete cascade,
  ord int not null,
  text text not null,
  segment_seqs int[] not null default '{}',      -- 근거가 된 transcript_segments.seq
  start_ms int,                                  -- 녹음 구간 재생용
  end_ms int,
  explanation text,                              -- 처음 눌렀을 때 생성 후 재사용
  unique (visit_id, ord)
);

create table public.visit_medications (
  id uuid primary key default gen_random_uuid(),
  visit_id uuid not null references public.visits(id) on delete cascade,
  name text not null,
  dosage text not null default '',
  instruction text not null default '',
  confirmed boolean not null default false       -- false면 화면에 "확인 안 됨"
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles(id) on delete cascade,
  visit_id uuid references public.visits(id) on delete set null,          -- 질문이 만들어졌거나 물어본 진료
  author_id uuid references public.profiles(id) on delete set null,       -- AI면 null
  source text not null check (source in ('ai','patient','guardian')),
  text text not null,
  status text not null default 'pending' check (status in ('pending','asked','dismissed')),
  answer_note text not null default '',
  evidence_visit_id uuid references public.visits(id) on delete set null, -- 근거가 된 과거 진료
  evidence_label text,                                                    -- 예: "3월 20일 C병원"
  created_at timestamptz not null default now()
);
create index on public.questions (patient_id, status, created_at);

-- ───────────── 가입 시 프로필 자동 생성 ─────────────
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', ''));
  insert into public.health_profiles (user_id) values (new.id);
  return new;
end $$;
revoke execute on function public.handle_new_user() from public;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- ───────────── 권한 헬퍼 (모든 파트가 이 함수만 사용) ─────────────
-- scope: 'summary' | 'questions' | 'audio' | 'arrival'
create function public.can_view(p_patient uuid, p_scope text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_patient = auth.uid() or exists (
    select 1 from public.family_links l
    where l.ward_id = p_patient and l.guardian_id = auth.uid() and l.status = 'accepted'
      and case p_scope
        when 'summary' then l.share_summary
        when 'questions' then l.share_questions
        when 'audio' then l.share_audio
        when 'arrival' then l.share_arrival
        else false end)
$$;

create function public.visit_patient(p_visit uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select patient_id from public.visits where id = p_visit
$$;

create function public.my_subscription() returns uuid
language sql stable security definer set search_path = '' as $$
  select subscription_id from public.subscription_members where user_id = auth.uid()
$$;

create function public.can_see_profile(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_user = auth.uid()
    or exists (select 1 from public.subscription_members m
               where m.user_id = p_user and m.subscription_id = public.my_subscription())
    or exists (select 1 from public.family_links l
               where l.status <> 'revoked'
                 and ((l.guardian_id = auth.uid() and l.ward_id = p_user)
                   or (l.ward_id = auth.uid() and l.guardian_id = p_user)))
$$;

revoke execute on function public.can_view(uuid, text), public.visit_patient(uuid),
  public.my_subscription(), public.can_see_profile(uuid) from public;
grant execute on function public.can_view(uuid, text), public.visit_patient(uuid),
  public.my_subscription(), public.can_see_profile(uuid) to authenticated, service_role;

-- ───────────── RLS ─────────────
alter table public.profiles enable row level security;
alter table public.health_profiles enable row level security;
alter table public.subscriptions enable row level security;
alter table public.subscription_members enable row level security;
alter table public.subscription_invites enable row level security;
alter table public.family_links enable row level security;
alter table public.push_tokens enable row level security;
alter table public.notifications enable row level security;
alter table public.hospitals enable row level security;
alter table public.user_hospitals enable row level security;
alter table public.visits enable row level security;
alter table public.transcript_segments enable row level security;
alter table public.visit_summaries enable row level security;
alter table public.summary_sentences enable row level security;
alter table public.visit_medications enable row level security;
alter table public.questions enable row level security;

create policy profiles_read on public.profiles for select to authenticated using (public.can_see_profile(id));
create policy profiles_edit on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy health_own on public.health_profiles for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 구독·초대·관계는 읽기만 허용. 쓰기는 파트3의 RPC(security definer)로만 한다.
create policy sub_read on public.subscriptions for select to authenticated using (id = public.my_subscription());
create policy sub_members_read on public.subscription_members for select to authenticated using (subscription_id = public.my_subscription());
create policy links_read on public.family_links for select to authenticated using (auth.uid() in (guardian_id, ward_id));

create policy push_own_read on public.push_tokens for select to authenticated using (user_id = auth.uid());
create policy push_own_delete on public.push_tokens for delete to authenticated using (user_id = auth.uid());
create policy noti_read on public.notifications for select to authenticated using (user_id = auth.uid());
create policy noti_edit on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy hospitals_read on public.hospitals for select to authenticated using (true);
create policy hospitals_add on public.hospitals for insert to authenticated with check (created_by = auth.uid());
create policy user_hospitals_own on public.user_hospitals for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy visits_own on public.visits for all to authenticated using (patient_id = auth.uid()) with check (patient_id = auth.uid());
create policy visits_guardian on public.visits for select to authenticated using (public.can_view(patient_id, 'summary'));
-- 대화 전문은 본인만 볼 수 있다. 보호자에게는 요약만 공유한다.
create policy segments_own on public.transcript_segments for all to authenticated
  using (public.visit_patient(visit_id) = auth.uid()) with check (public.visit_patient(visit_id) = auth.uid());

create policy summaries_read on public.visit_summaries for select to authenticated using (public.can_view(public.visit_patient(visit_id), 'summary'));
create policy summaries_edit on public.visit_summaries for update to authenticated
  using (public.visit_patient(visit_id) = auth.uid()) with check (public.visit_patient(visit_id) = auth.uid());
create policy sentences_read on public.summary_sentences for select to authenticated using (public.can_view(public.visit_patient(visit_id), 'summary'));
create policy meds_read on public.visit_medications for select to authenticated using (public.can_view(public.visit_patient(visit_id), 'summary'));
create policy meds_edit on public.visit_medications for update to authenticated
  using (public.visit_patient(visit_id) = auth.uid()) with check (public.visit_patient(visit_id) = auth.uid());

create policy questions_read on public.questions for select to authenticated using (public.can_view(patient_id, 'questions'));
create policy questions_add on public.questions for insert to authenticated with check (
  author_id = auth.uid() and public.can_view(patient_id, 'questions')
  and source = case when patient_id = auth.uid() then 'patient' else 'guardian' end);
create policy questions_edit on public.questions for update to authenticated using (patient_id = auth.uid()) with check (patient_id = auth.uid());
create policy questions_delete on public.questions for delete to authenticated using (patient_id = auth.uid() or author_id = auth.uid());

-- ───────────── API 접근 권한 (행 단위 제한은 위 RLS가 담당) ─────────────
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;

-- ───────────── 녹음 저장소 ─────────────
insert into storage.buckets (id, name, public) values ('recordings', 'recordings', false);

create policy rec_own on storage.objects for all to authenticated
  using (bucket_id = 'recordings' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'recordings' and (storage.foldername(name))[1] = auth.uid()::text);
create policy rec_guardian on storage.objects for select to authenticated
  using (bucket_id = 'recordings' and public.can_view(((storage.foldername(name))[1])::uuid, 'audio'));

-- ───────────── Realtime ─────────────
alter publication supabase_realtime add table public.visits, public.questions, public.notifications, public.family_links;
