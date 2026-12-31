-- 파트2: 약봉투에서 옮긴 약과 복용 기간. 약 하나가 한 줄이다.
-- 동의 표(0301)가 먼저 있어야 해서 04로 시작한다.
-- 약은 건강 정보라 선택 동의(health_profile)를 한 본인만 저장하고, 동의를 거두면 함께 지운다.
create table public.medication_courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  ingredient text not null default '' check (char_length(ingredient) <= 200),
  dispensed_on date not null,                          -- 조제일. 이날부터 먹는 것으로 본다.
  days int not null check (days between 1 and 365),    -- 복용 일수
  created_at timestamptz not null default now()
);
create index on public.medication_courses (user_id, dispensed_on);

alter table public.medication_courses enable row level security;
create policy courses_read on public.medication_courses for select to authenticated
  using (user_id = auth.uid());
create policy courses_add on public.medication_courses for insert to authenticated
  with check (user_id = auth.uid() and coalesce((
    select c.granted from public.user_consents c
    where c.user_id = auth.uid() and c.kind = 'health_profile'
    order by c.decided_at desc limit 1), false));

revoke all on public.medication_courses from anon, authenticated;
grant select, insert on public.medication_courses to authenticated;
grant all on public.medication_courses to service_role;

create function public.erase_medication_courses() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.medication_courses where user_id = new.user_id;
  return null;
end $$;
revoke execute on function public.erase_medication_courses() from public, anon, authenticated;

create trigger erase_medication_courses after insert on public.user_consents
for each row when (new.kind = 'health_profile' and not new.granted)
execute function public.erase_medication_courses();
