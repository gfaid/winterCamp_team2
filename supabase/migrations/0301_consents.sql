-- 파트3: 처음 한 번 받는 동의
-- 이력을 남기기 위해 고치지 않고 계속 쌓는다. 가장 최근 행이 현재 상태다.
create table public.user_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('privacy','health_record','health_profile')),
    -- privacy: 개인정보(필수), health_record: 진료 녹음·대화·요약(필수), health_profile: 앓는 병·약·알레르기(선택)
  version text not null check (length(version) between 1 and 40), -- 보여 준 문구의 버전
  granted boolean not null,
  decided_at timestamptz not null default now()
);
create index on public.user_consents (user_id, kind, decided_at desc);

alter table public.user_consents enable row level security;
create policy consents_read on public.user_consents for select to authenticated using (user_id = auth.uid());
revoke all on public.user_consents from anon, authenticated;
grant select on public.user_consents to authenticated;
grant all on public.user_consents to service_role;

-- 이름, 미성년 여부, 동의를 한 번에 저장한다. 필수 동의가 없으면 저장하지 않는다.
create function public.complete_onboarding(
  display_name text, is_minor boolean, version text,
  privacy boolean, health_record boolean, health_profile boolean
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  clean_name text := btrim(coalesce(display_name, ''));
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if length(clean_name) not between 1 and 30 then raise exception 'invalid_name'; end if;
  if privacy is not true or health_record is not true then raise exception 'required_consent_missing'; end if;

  update public.profiles p
  set display_name = clean_name, is_minor = coalesce(complete_onboarding.is_minor, false)
  where p.id = me;
  if not found then raise exception 'profile_not_found'; end if;

  insert into public.user_consents (user_id, kind, version, granted) values
    (me, 'privacy', complete_onboarding.version, true),
    (me, 'health_record', complete_onboarding.version, true),
    (me, 'health_profile', complete_onboarding.version, coalesce(health_profile, false));
end $$;

-- 선택 동의를 바꾼다. 거두면 저장된 건강 정보도 함께 지운다.
create function public.set_health_profile_consent(granted boolean, version text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  insert into public.user_consents (user_id, kind, version, granted)
  values (me, 'health_profile', set_health_profile_consent.version, coalesce(set_health_profile_consent.granted, false));
  if set_health_profile_consent.granted is not true then
    update public.health_profiles
    set conditions = '{}', medications = '{}', allergies = '{}', note = '', updated_at = now()
    where user_id = me;
  end if;
end $$;

revoke execute on function
  public.complete_onboarding(text, boolean, text, boolean, boolean, boolean),
  public.set_health_profile_consent(boolean, text) from public, anon;
grant execute on function
  public.complete_onboarding(text, boolean, text, boolean, boolean, boolean),
  public.set_health_profile_consent(boolean, text) to authenticated;
