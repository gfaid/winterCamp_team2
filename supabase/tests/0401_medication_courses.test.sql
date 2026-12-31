-- 약과 복용 기간: 본인만, 동의한 동안만. 실행: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(9);

create function pg_temp.login(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000001', 'a@test'), ('b0000000-0000-4000-8000-000000000002', 'b@test');
-- 한 트랜잭션에서는 now()가 같으므로 동의 시각을 직접 적는다.
insert into user_consents (user_id, kind, version, granted, decided_at) values
  ('b0000000-0000-4000-8000-000000000002', 'health_profile', 'v1', true, now() - interval '1 day');

select pg_temp.login('a0000000-0000-4000-8000-000000000001');
select throws_ok($$insert into medication_courses (name, dispensed_on, days) values ('가상약', '2026-12-31', 3)$$,
  '42501', null, '동의하지 않으면 저장할 수 없다');
reset role;

select pg_temp.login('b0000000-0000-4000-8000-000000000002');
select lives_ok($$insert into medication_courses (name, dispensed_on, days) values ('가상약', '2026-12-31', 3)$$,
  '동의하면 저장한다');
select throws_ok($$insert into medication_courses (name, dispensed_on, days) values ('  ', '2026-12-31', 3)$$,
  '23514', null, '빈 이름은 저장할 수 없다');
select throws_ok($$insert into medication_courses (name, dispensed_on, days) values ('가상약', '2026-12-31', 0)$$,
  '23514', null, '0일은 저장할 수 없다');
select throws_ok($$insert into medication_courses (user_id, name, dispensed_on, days)
  values ('a0000000-0000-4000-8000-000000000001', '가상약', '2026-12-31', 3)$$,
  '42501', null, '다른 사람의 약으로 저장할 수 없다');
select is((select count(*)::int from medication_courses), 1, '내 약이 보인다');
reset role;

select pg_temp.login('a0000000-0000-4000-8000-000000000001');
select is((select count(*)::int from medication_courses), 0, '다른 사람의 약은 보이지 않는다');
reset role;

select pg_temp.login('b0000000-0000-4000-8000-000000000002');
select set_health_profile_consent(false, 'v1');
select is((select count(*)::int from medication_courses), 0, '동의를 거두면 약도 지워진다');
select throws_ok($$insert into medication_courses (name, dispensed_on, days) values ('가상약', '2026-12-31', 3)$$,
  '42501', null, '동의를 거두면 다시 저장할 수 없다');

select * from finish();
rollback;
