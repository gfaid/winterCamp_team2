-- 파트3: 알림

-- 같은 사건은 한 사람에게 한 번만 저장하고 보낸다. 예: summary_ready:<visit_id>
alter table public.notifications add column event_key text;
create unique index notifications_once on public.notifications (user_id, event_key);
create index on public.notifications (user_id, created_at desc);

-- 앱은 읽음 표시만 바꿀 수 있다.
revoke insert, update, delete on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

-- Expo가 돌려준 접수 번호. 15분 뒤 전달 결과를 확인해 못 쓰는 토큰을 지운다. 서버만 쓴다.
create table public.push_tickets (
  id text primary key,
  token text not null references public.push_tokens(token) on delete cascade on update cascade,
  created_at timestamptz not null default now()
);
create index on public.push_tickets (created_at);
alter table public.push_tickets enable row level security;
revoke all on public.push_tickets from anon, authenticated;
grant all on public.push_tickets to service_role;

-- 같은 휴대폰에서 계정을 바꾸면 토큰의 주인도 바뀐다.
create function public.register_push_token(token text, platform text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  if token is null or token !~ '^(Expo|Exponent)PushToken\[[^\]]{1,200}\]$'
     or platform is null or platform not in ('ios','android') then
    raise exception 'invalid_token';
  end if;
  insert into public.push_tokens as t (token, user_id, platform)
  values (register_push_token.token, me, register_push_token.platform)
  on conflict on constraint push_tokens_pkey do update
    set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
end $$;
revoke execute on function public.register_push_token(text, text) from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;
