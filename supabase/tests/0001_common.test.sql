-- 공통 스키마의 권한 확인. 실행: npm run test:db (로컬 Supabase가 켜져 있어야 한다)
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(8);

create function pg_temp.login(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

-- 김순자의 진료에 대화 전문과 AI 질문을 넣어 둔다
insert into transcript_segments (visit_id, seq, text, start_ms, end_ms)
values ('70000000-0000-4000-8000-000000000003', 1, '가상 대화', 0, 1000);

-- 본인
select pg_temp.login('33333333-3333-4333-8333-333333333333');
select is((select count(*)::int from visits), 3, '본인은 자기 진료 3건을 본다');
select is((select count(*)::int from transcript_segments), 1, '본인은 대화 전문을 본다');
select is((select count(*)::int from questions), 2, '본인은 담아 둔 질문 2개를 본다');
select throws_ok(
  $$insert into questions (patient_id, source, text) values ('33333333-3333-4333-8333-333333333333', 'ai', '가짜 AI 질문')$$,
  '42501', null, '앱에서 AI 질문을 직접 넣을 수 없다');
reset role;

-- 연결된 보호자
select pg_temp.login('11111111-1111-4111-8111-111111111111');
select is((select count(*)::int from summary_sentences where visit_id = '70000000-0000-4000-8000-000000000003'), 2, '연결된 보호자는 요약을 본다');
select is((select count(*)::int from transcript_segments), 0, '보호자는 대화 전문을 볼 수 없다');
reset role;

-- 같은 구독이지만 김순자와 연결되지 않은 이미경
select pg_temp.login('22222222-2222-4222-8222-222222222222');
select is((select count(*)::int from visits where patient_id = '33333333-3333-4333-8333-333333333333'), 0, '같은 구독이어도 연결되지 않으면 진료를 볼 수 없다');
select is((select count(*)::int from questions where patient_id = '33333333-3333-4333-8333-333333333333'), 0, '같은 구독이어도 연결되지 않으면 질문을 볼 수 없다');
reset role;

select * from finish();
rollback;
