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

create policy medicines_own on public.medicines for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy intakes_own on public.medicine_intakes for all to authenticated
  using (exists (select 1 from public.medicines m where m.id = medicine_id and m.user_id = auth.uid()))
  with check (exists (select 1 from public.medicines m where m.id = medicine_id and m.user_id = auth.uid()));
create policy appointments_own on public.appointments for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy posts_read on public.family_posts for select to authenticated
  using (subscription_id = public.my_subscription());
create policy posts_write on public.family_posts for insert to authenticated
  with check (author_id = auth.uid() and subscription_id = public.my_subscription());
create policy posts_delete on public.family_posts for delete to authenticated using (author_id = auth.uid());
create policy pharmacies_read on public.pharmacies for select to authenticated using (true);

grant select, insert, update, delete on
  public.medicines, public.medicine_intakes, public.appointments, public.family_posts to authenticated;
grant select on public.pharmacies to authenticated;
