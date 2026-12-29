-- 파트3: 구독과 가족 관계. 앱은 테이블에 직접 쓰지 않고 아래 함수만 부른다.
-- 오류는 message에 코드(예: subscription_full)를 담아 돌려주고, 앱이 쉬운 말로 바꾼다.

-- used_by는 그 사람이 탈퇴하면 null이 되므로, 1회용인지는 used_at으로 판단한다.
alter table public.subscription_invites add column used_at timestamptz;
-- 해제한 관계를 다시 요청하면 새 사건이므로 알림을 구분할 수 있게 한다.
alter table public.family_links add column requested_at timestamptz not null default now();

-- Supabase는 새 함수를 anon에게도 열어 둔다. 로그인하지 않은 사람은 공통 도우미도 부를 수 없게 한다.
revoke execute on function public.can_view(uuid, text), public.visit_patient(uuid),
  public.my_subscription(), public.can_see_profile(uuid), public.handle_new_user() from anon;

-- ───────────── 내부 도우미 (앱에서 부를 수 없다) ─────────────
create function public.require_user() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  return auth.uid();
end $$;

-- 내가 owner인 구독의 행을 잠그고 id를 돌려준다.
create function public.lock_owned_subscription() returns uuid
language plpgsql security definer set search_path = '' as $$
declare sub uuid;
begin
  select id into sub from public.subscriptions where owner_id = public.require_user() for update;
  if sub is null then raise exception 'not_owner'; end if;
  return sub;
end $$;

-- 구독에서 빠지는 사람과 남은 멤버 사이의 관계를 모두 해제한다.
create function public.detach_member(p_subscription uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.family_links l set status = 'revoked', accepted_at = null
  where l.status <> 'revoked'
    and p_user in (l.guardian_id, l.ward_id)
    and exists (
      select 1 from public.subscription_members m
      where m.subscription_id = p_subscription and m.user_id <> p_user
        and m.user_id in (l.guardian_id, l.ward_id));
  delete from public.subscription_members where subscription_id = p_subscription and user_id = p_user;
end $$;

-- ───────────── 구독 ─────────────
create function public.create_subscription(max_members int) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.require_user();
  sub uuid;
begin
  if max_members is null or max_members not between 2 and 4 then raise exception 'invalid_max_members'; end if;
  insert into public.subscriptions (owner_id, max_members)
  values (me, create_subscription.max_members) returning id into sub;
  insert into public.subscription_members (subscription_id, user_id, role) values (sub, me, 'owner');
  return sub;
exception when unique_violation then
  raise exception 'already_subscribed';
end $$;

create function public.update_max_members(max_members int) returns void
language plpgsql security definer set search_path = '' as $$
declare sub uuid := public.lock_owned_subscription();
begin
  if max_members is null or max_members not between 2 and 4 then raise exception 'invalid_max_members'; end if;
  if (select count(*) from public.subscription_members m where m.subscription_id = sub) > max_members then
    raise exception 'below_current_members';
  end if;
  update public.subscriptions s set max_members = update_max_members.max_members where s.id = sub;
end $$;

create function public.create_invite() returns table (code text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  sub uuid := public.lock_owned_subscription();
  -- 헷갈리는 0, O, 1, I를 뺀 32글자. 256이 32로 나누어떨어져 치우침이 없다.
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(10);
  new_code text := '';
begin
  if (select count(*) from public.subscription_members m where m.subscription_id = sub)
     >= (select s.max_members from public.subscriptions s where s.id = sub) then
    raise exception 'subscription_full';
  end if;
  for i in 0..9 loop
    new_code := new_code || substr(alphabet, get_byte(bytes, i) % 32 + 1, 1);
  end loop;
  return query insert into public.subscription_invites as i (code, subscription_id)
    values (new_code, sub) returning i.code, i.expires_at;
end $$;

create function public.join_subscription(code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.require_user();
  clean_code text := upper(regexp_replace(coalesce(join_subscription.code, ''), '[\s-]', '', 'g'));
  sub public.subscriptions;
  invite public.subscription_invites;
begin
  -- 구독 행을 먼저 잠가, 여러 명이 동시에 참여해도 한 명씩 인원을 확인하게 한다.
  select s.* into sub from public.subscriptions s
  join public.subscription_invites i on i.subscription_id = s.id
  where i.code = clean_code for update of s;
  if sub.id is null or sub.status <> 'active' then raise exception 'invite_invalid'; end if;
  select i.* into invite from public.subscription_invites i where i.code = clean_code for update;

  if exists (select 1 from public.subscription_members m where m.user_id = me) then
    raise exception 'already_subscribed';
  end if;
  if invite.used_at is not null then raise exception 'invite_used'; end if;
  if invite.expires_at <= now() then raise exception 'invite_expired'; end if;
  if (select count(*) from public.subscription_members m where m.subscription_id = sub.id) >= sub.max_members then
    raise exception 'subscription_full';
  end if;

  insert into public.subscription_members (subscription_id, user_id, role) values (sub.id, me, 'member');
  update public.subscription_invites i set used_by = me, used_at = now() where i.code = clean_code;
  return sub.id;
exception when unique_violation then
  raise exception 'already_subscribed'; -- 같은 사람이 두 구독에 동시에 참여한 경우
end $$;

create function public.leave_subscription() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.require_user();
  sub public.subscriptions;
begin
  select s.* into sub from public.subscriptions s
  join public.subscription_members m on m.subscription_id = s.id
  where m.user_id = me for update of s;
  if sub.id is null then raise exception 'not_a_member'; end if;

  if sub.owner_id = me then
    if exists (select 1 from public.subscription_members m where m.subscription_id = sub.id and m.user_id <> me) then
      raise exception 'owner_has_members';
    end if;
    delete from public.subscriptions s where s.id = sub.id; -- 혼자 남은 owner가 나가면 구독이 끝난다
  else
    perform public.detach_member(sub.id, me);
  end if;
end $$;

create function public.remove_member(user_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare sub uuid := public.lock_owned_subscription();
begin
  if remove_member.user_id = auth.uid() then raise exception 'cannot_remove_owner'; end if;
  if not exists (select 1 from public.subscription_members m
                 where m.subscription_id = sub and m.user_id = remove_member.user_id) then
    raise exception 'not_a_member';
  end if;
  perform public.detach_member(sub, remove_member.user_id);
end $$;

-- ───────────── 가족 관계 ─────────────
create function public.request_link(other_id uuid, my_role text, relation text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.require_user();
  link uuid;
begin
  if my_role is null or my_role not in ('guardian','ward')
     or relation is null or relation not in ('parent_of','child_of','spouse','other')
     or other_id is null or other_id = me then
    raise exception 'invalid_request';
  end if;
  -- 요청하는 동안 상대가 나가지 않도록 구독 행을 잡아 둔다.
  perform 1 from public.subscriptions s where s.id = public.my_subscription() for share;
  if not exists (select 1 from public.subscription_members m
                 where m.user_id = other_id and m.subscription_id = public.my_subscription()) then
    raise exception 'not_same_subscription';
  end if;

  insert into public.family_links as l (guardian_id, ward_id, relation, requested_by)
  values (case when my_role = 'guardian' then me else other_id end,
          case when my_role = 'guardian' then other_id else me end,
          request_link.relation, me)
  on conflict (guardian_id, ward_id) do update
    set status = 'pending', relation = excluded.relation, requested_by = excluded.requested_by,
        requested_at = now(), accepted_at = null,
        share_summary = true, share_questions = true, share_audio = false, share_arrival = false
    where l.status = 'revoked'
  returning l.id into link;
  if link is null then raise exception 'link_exists'; end if;
  return link;
end $$;

-- guardian_confirmed: 피보호자가 미성년일 때 법정대리인이 확인했는지. 데모에서는 확인 체크로 대신한다.
create function public.respond_link(link_id uuid, accept boolean, guardian_confirmed boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.require_user();
  link public.family_links;
begin
  select l.* into link from public.family_links l
  where l.id = link_id and me in (l.guardian_id, l.ward_id) and l.requested_by <> me for update;
  if link.id is null then raise exception 'link_not_found'; end if;
  if link.status <> 'pending' then raise exception 'link_not_pending'; end if;
  if accept is not true then
    update public.family_links l set status = 'revoked' where l.id = link.id;
    return;
  end if;
  if guardian_confirmed is not true
     and (select p.is_minor from public.profiles p where p.id = link.ward_id) then
    raise exception 'guardian_confirmation_required';
  end if;
  update public.family_links l set status = 'accepted', accepted_at = now() where l.id = link.id;
end $$;

create function public.update_share(link_id uuid, summary boolean, questions boolean, audio boolean, arrival boolean)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.family_links l
  set share_summary = summary, share_questions = questions, share_audio = audio, share_arrival = arrival
  where l.id = link_id and l.ward_id = public.require_user() and l.status <> 'revoked';
  if not found then raise exception 'link_not_found'; end if;
end $$;

create function public.revoke_link(link_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_user();
begin
  update public.family_links l set status = 'revoked', accepted_at = null
  where l.id = link_id and me in (l.guardian_id, l.ward_id) and l.status <> 'revoked';
  if not found then raise exception 'link_not_found'; end if;
end $$;

revoke execute on function
  public.require_user(), public.lock_owned_subscription(), public.detach_member(uuid, uuid),
  public.create_subscription(int), public.update_max_members(int), public.create_invite(),
  public.join_subscription(text), public.leave_subscription(), public.remove_member(uuid),
  public.request_link(uuid, text, text), public.respond_link(uuid, boolean, boolean),
  public.update_share(uuid, boolean, boolean, boolean, boolean), public.revoke_link(uuid)
from public, anon, authenticated;
grant execute on function
  public.create_subscription(int), public.update_max_members(int), public.create_invite(),
  public.join_subscription(text), public.leave_subscription(), public.remove_member(uuid),
  public.request_link(uuid, text, text), public.respond_link(uuid, boolean, boolean),
  public.update_share(uuid, boolean, boolean, boolean, boolean), public.revoke_link(uuid)
to authenticated;
