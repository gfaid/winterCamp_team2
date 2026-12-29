-- 파트3: 동의, 구독, 가족 관계, 알림 권한. 실행: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(55);

create function pg_temp.login(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
create function pg_temp.new_user(p_id uuid, p_name text) returns void language sql as $$
  insert into auth.users (id, email, raw_user_meta_data) values (p_id, p_name || '@test', jsonb_build_object('display_name', p_name));
$$;

-- a: 구독자, b/c: 멤버 후보, d: 전혀 모르는 사람
select pg_temp.new_user('a0000000-0000-4000-8000-000000000001', 'a');
select pg_temp.new_user('b0000000-0000-4000-8000-000000000002', 'b');
select pg_temp.new_user('c0000000-0000-4000-8000-000000000003', 'c');
select pg_temp.new_user('d0000000-0000-4000-8000-000000000004', 'd');
create temp table memo (key text primary key, value text);
grant all on memo to authenticated;

-- ───────────── 동의 ─────────────
select pg_temp.login('b0000000-0000-4000-8000-000000000002');
select throws_ok($$select complete_onboarding('비', false, 'v1', true, false, true)$$, 'P0001', 'required_consent_missing', '필수 동의가 없으면 저장되지 않는다');
select throws_ok($$select complete_onboarding('  ', false, 'v1', true, true, true)$$, 'P0001', 'invalid_name', '빈 이름은 거절된다');
select lives_ok($$select complete_onboarding(' 비 ', true, 'v1', true, true, true)$$, '필수 동의를 하면 저장된다');
select is((select display_name || is_minor::text from profiles where id = auth.uid()), '비true', '이름과 미성년 여부가 저장된다');
select is((select count(*)::int from user_consents where version = 'v1' and decided_at is not null), 3, '동의 시각과 문구 버전이 남는다');
select throws_ok($$insert into user_consents (user_id, kind, version, granted) values (auth.uid(), 'privacy', 'x', true)$$, '42501', null, '동의 기록을 직접 넣을 수 없다');
update health_profiles set conditions = '{"가상병"}';
select set_health_profile_consent(false, 'v1');
select is((select conditions from health_profiles), '{}'::text[], '선택 동의를 거두면 건강 정보가 지워진다');
reset role;
select pg_temp.login('a0000000-0000-4000-8000-000000000001');
select is((select count(*)::int from user_consents), 0, '다른 사람의 동의는 보이지 않는다');
select is((select count(*)::int from health_profiles), 1, '건강 정보는 본인 것만 보인다');

-- ───────────── 구독 인원 ─────────────
select throws_ok('select create_subscription(1)', 'P0001', 'invalid_max_members', '1명으로는 만들 수 없다');
select throws_ok('select create_subscription(5)', 'P0001', 'invalid_max_members', '5명으로는 만들 수 없다');
select throws_ok('select create_subscription(null)', 'P0001', 'invalid_max_members', '인원 없이 만들 수 없다');
select lives_ok('select create_subscription(2)', '2명으로 만든다');
select throws_ok('select create_subscription(3)', 'P0001', 'already_subscribed', '한 사람은 구독을 두 개 만들 수 없다');
select throws_ok($$insert into subscription_members values (my_subscription(), 'd0000000-0000-4000-8000-000000000004', 'member')$$, '42501', null, '멤버를 직접 넣을 수 없다');
insert into memo select 'code1', code from create_invite();
insert into memo select 'code2', code from create_invite();
insert into memo select 'expired', code from create_invite();
select ok((select length(value) >= 8 from memo where key = 'code1'), '초대 코드는 8자리 이상이다');
select is((select count(*)::int from subscription_invites), 0, '초대 코드 목록은 테이블로 읽을 수 없다');
reset role;
update subscription_invites set expires_at = now() - interval '1 minute' where code = (select value from memo where key = 'expired');

select pg_temp.login('b0000000-0000-4000-8000-000000000002');
select throws_ok('select create_invite()', 'P0001', 'not_owner', 'owner가 아니면 초대할 수 없다');
select throws_ok($$select join_subscription('NOPE')$$, 'P0001', 'invite_invalid', '없는 코드');
select throws_ok($$select join_subscription((select value from memo where key = 'expired'))$$, 'P0001', 'invite_expired', '만료된 코드');
select lives_ok($$select join_subscription(lower((select left(value, 5) || '-' || substr(value, 6) from memo where key = 'code1')))$$, '소문자나 하이픈이 있어도 참여한다');
select throws_ok($$select join_subscription((select value from memo where key = 'code2'))$$, 'P0001', 'already_subscribed', '이미 구독에 속한 사람');
reset role;
select pg_temp.login('c0000000-0000-4000-8000-000000000003');
select throws_ok($$select join_subscription((select value from memo where key = 'code1'))$$, 'P0001', 'invite_used', '이미 쓴 코드');
select throws_ok($$select join_subscription((select value from memo where key = 'code2'))$$, 'P0001', 'subscription_full', '최대 2명 구독에 3번째 사람은 거절된다');
reset role;

select pg_temp.login('a0000000-0000-4000-8000-000000000001');
select throws_ok('select create_invite()', 'P0001', 'subscription_full', '자리가 없으면 초대 코드를 만들 수 없다');
select throws_ok('select update_max_members(5)', 'P0001', 'invalid_max_members', '5명으로 바꿀 수 없다');
select lives_ok('select update_max_members(3)', '인원을 늘린다');
reset role;
select pg_temp.login('c0000000-0000-4000-8000-000000000003');
select lives_ok($$select join_subscription((select value from memo where key = 'code2'))$$, '자리가 생기면 참여한다');
select throws_ok('select update_max_members(4)', 'P0001', 'not_owner', '멤버는 인원을 바꿀 수 없다');
select throws_ok($$select remove_member('b0000000-0000-4000-8000-000000000002')$$, 'P0001', 'not_owner', '멤버는 다른 사람을 내보낼 수 없다');
reset role;
select pg_temp.login('a0000000-0000-4000-8000-000000000001');
select throws_ok('select update_max_members(2)', 'P0001', 'below_current_members', '현재 인원보다 작게 바꿀 수 없다');
select throws_ok('select leave_subscription()', 'P0001', 'owner_has_members', 'owner는 멤버가 있으면 나갈 수 없다');
reset role;

-- ───────────── 가족 관계: a가 b의 보호자가 되려 한다 ─────────────
insert into visits (id, patient_id, status) values ('e0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000002', 'done');
insert into visit_summaries (visit_id) values ('e0000000-0000-4000-8000-000000000001');
create function pg_temp.summaries_seen_by(p_user uuid) returns int language plpgsql as $$
declare n int;
begin
  perform pg_temp.login(p_user);
  select count(*) into n from visit_summaries where visit_id = 'e0000000-0000-4000-8000-000000000001';
  perform set_config('role', 'postgres', true);
  return n;
end $$;

select pg_temp.login('a0000000-0000-4000-8000-000000000001');
select throws_ok($$select request_link('d0000000-0000-4000-8000-000000000004', 'guardian', 'other')$$, 'P0001', 'not_same_subscription', '같은 구독이 아니면 요청할 수 없다');
insert into memo select 'link', request_link('b0000000-0000-4000-8000-000000000002', 'guardian', 'parent_of')::text;
select throws_ok($$select request_link('b0000000-0000-4000-8000-000000000002', 'guardian', 'other')$$, 'P0001', 'link_exists', '진행 중인 관계는 다시 요청할 수 없다');
select throws_ok($$select respond_link((select value::uuid from memo where key = 'link'), true, true)$$, 'P0001', 'link_not_found', '보호자가 스스로 수락할 수 없다');
with u as (update family_links set status = 'accepted' returning 1)
select is((select count(*)::int from u), 0, '관계를 테이블로 직접 바꿀 수 없다');
reset role;
select is(pg_temp.summaries_seen_by('a0000000-0000-4000-8000-000000000001'), 0, '수락 전에는 요약을 볼 수 없다');

select pg_temp.login('b0000000-0000-4000-8000-000000000002');
select throws_ok($$select respond_link((select value::uuid from memo where key = 'link'), true)$$, 'P0001', 'guardian_confirmation_required', '미성년은 법정대리인 확인이 필요하다');
select lives_ok($$select respond_link((select value::uuid from memo where key = 'link'), true, true)$$, '확인하면 수락된다');
select is((select array[share_summary, share_questions, share_audio, share_arrival] from family_links where id = (select value::uuid from memo where key = 'link')), '{t,t,f,f}'::boolean[], '기본 공유 범위');
reset role;
select is(pg_temp.summaries_seen_by('a0000000-0000-4000-8000-000000000001'), 1, '수락하면 요약을 본다');
select is(pg_temp.summaries_seen_by('c0000000-0000-4000-8000-000000000003'), 0, '같은 구독이지만 연결 안 된 사람은 볼 수 없다');
select is(pg_temp.summaries_seen_by('d0000000-0000-4000-8000-000000000004'), 0, '전혀 모르는 사람은 볼 수 없다');

select pg_temp.login('a0000000-0000-4000-8000-000000000001');
select throws_ok($$select update_share((select value::uuid from memo where key = 'link'), true, true, true, true)$$, 'P0001', 'link_not_found', '보호자는 공유 범위를 넓힐 수 없다');
reset role;
select pg_temp.login('b0000000-0000-4000-8000-000000000002');
select lives_ok($$select update_share((select value::uuid from memo where key = 'link'), false, true, true, true)$$, '피보호자는 공유 범위를 바꾼다');
reset role;
select is(pg_temp.summaries_seen_by('a0000000-0000-4000-8000-000000000001'), 0, '요약 공유를 끄면 바로 볼 수 없다');

select pg_temp.login('b0000000-0000-4000-8000-000000000002');
select revoke_link((select value::uuid from memo where key = 'link'));
reset role;
select pg_temp.login('a0000000-0000-4000-8000-000000000001');
select is(request_link('b0000000-0000-4000-8000-000000000002', 'guardian', 'other')::text, (select value from memo where key = 'link'), '해제한 관계를 다시 요청하면 기존 행을 쓴다');
select is((select status || relation || share_summary::text || share_audio::text || share_arrival::text from family_links where id = (select value::uuid from memo where key = 'link')), 'pendingothertruefalsefalse', '다시 요청하면 공유 범위가 기본값이 된다');
reset role;
select is(pg_temp.summaries_seen_by('a0000000-0000-4000-8000-000000000001'), 0, '해제 후에는 요약을 볼 수 없다');

-- 내보내면 구독 안의 관계도 해제된다
select pg_temp.login('b0000000-0000-4000-8000-000000000002');
select respond_link((select value::uuid from memo where key = 'link'), true, true);
reset role;
select pg_temp.login('a0000000-0000-4000-8000-000000000001');
select remove_member('b0000000-0000-4000-8000-000000000002');
reset role;
select is((select status from family_links where id = (select value::uuid from memo where key = 'link')), 'revoked', '내보내면 관계가 해제된다');

-- ───────────── 알림과 토큰 ─────────────
insert into notifications (user_id, type, title, body, event_key) values ('a0000000-0000-4000-8000-000000000001', 'summary_ready', 't', 'b', 'k');
select throws_ok($$insert into notifications (user_id, type, title, body, event_key) values ('a0000000-0000-4000-8000-000000000001', 'summary_ready', 't', 'b', 'k')$$, '23505', null, '같은 사건은 두 번 저장되지 않는다');
select pg_temp.login('a0000000-0000-4000-8000-000000000001');
select register_push_token('ExponentPushToken[test-device]', 'ios');
select throws_ok($$update notifications set body = '바꿈'$$, '42501', null, '알림의 문구는 바꿀 수 없다');
select lives_ok($$update notifications set read_at = now()$$, '읽음 표시는 할 수 있다');
reset role;
select pg_temp.login('d0000000-0000-4000-8000-000000000004');
select register_push_token('ExponentPushToken[test-device]', 'ios');
reset role;
select is((select user_id::text from push_tokens where token = 'ExponentPushToken[test-device]'), 'd0000000-0000-4000-8000-000000000004', '같은 휴대폰에서 계정을 바꾸면 토큰의 주인이 바뀐다');

set local role anon;
select throws_ok('select create_subscription(2)', '42501', null, '로그인하지 않으면 함수를 부를 수 없다');
reset role;

select * from finish();
rollback;
