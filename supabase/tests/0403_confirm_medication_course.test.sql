-- 약을 "확인"으로 바꾸기: 본인만, 상태만. 실행: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(6);

create function pg_temp.login(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000001', 'a@test'), ('b0000000-0000-4000-8000-000000000002', 'b@test');
insert into medication_courses (user_id, name, dispensed_on, days, status, unrecognized) values
  ('a0000000-0000-4000-8000-000000000001', '가', '2026-12-31', 3, 'needs_check', false),
  ('a0000000-0000-4000-8000-000000000001', '나', '2026-12-31', 3, 'unchecked', true),
  ('b0000000-0000-4000-8000-000000000002', '다', '2026-12-31', 3, 'needs_check', false);

select pg_temp.login('a0000000-0000-4000-8000-000000000001');
select throws_ok($$update medication_courses set name = '바꿈'$$, '42501', null, '이름은 고칠 수 없다');
select throws_ok($$update medication_courses set status = 'registered'$$, '42501', null, '확인 말고 다른 상태로 바꿀 수 없다');
select lives_ok($$update medication_courses set status = 'confirmed'$$, '확인으로 바꾼다');
select is((select count(*)::int from medication_courses where status = 'confirmed'), 2, '확인 필요와 미인식이 모두 바뀐다');
select is((select unrecognized from medication_courses where name = '나'), true, '미인식 태그는 남는다');
reset role;
select is((select status from medication_courses where name = '다'), 'needs_check', '다른 사람의 약은 바뀌지 않는다');

select * from finish();
rollback;
