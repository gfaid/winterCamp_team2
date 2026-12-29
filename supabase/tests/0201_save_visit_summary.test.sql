-- save_visit_summary: 중복 저장 방지, 확인한 값 보존, 권한
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

update public.visits set status = 'failed' where id = '70000000-0000-4000-8000-000000000003';
update public.visit_summaries set next_visit_date = '2030-01-01', next_visit_confirmed = true
  where visit_id = '70000000-0000-4000-8000-000000000003';
insert into public.visit_medications (visit_id, name, dosage, confirmed)
  values ('70000000-0000-4000-8000-000000000003', '혈압 약', '1알', true);

create temp table payload as select '{
  "sentences": [{"ord":1,"text":"새 문장","segment_seqs":[],"start_ms":null,"end_ms":null}],
  "summary": {"symptoms":["기침"],"findings":[],"tests":[],"precautions":[],"lifestyle":[],
              "next_visit_date":"2026-06-20"},
  "medications": [{"name":"혈압약","dosage":"2알","instruction":""},
                  {"name":"감기약","dosage":"","instruction":""}]
}'::jsonb as body;

select ok(public.save_visit_summary('70000000-0000-4000-8000-000000000003', body), '처음 저장은 true')
  from payload;
select ok(not public.save_visit_summary('70000000-0000-4000-8000-000000000003', body), '다시 저장은 false')
  from payload;

select is((select count(*)::int from public.summary_sentences
  where visit_id = '70000000-0000-4000-8000-000000000003'), 1, '문장이 중복되지 않는다');
select is((select next_visit_date from public.visit_summaries
  where visit_id = '70000000-0000-4000-8000-000000000003'), '2030-01-01'::date, '확인한 날짜 유지');
select is((select array_agg(dosage order by dosage) from public.visit_medications
  where visit_id = '70000000-0000-4000-8000-000000000003'), array['', '1알'], '확인한 약 유지, 중복 없음');
select is((select status from public.visits
  where id = '70000000-0000-4000-8000-000000000003'), 'done', '상태 done');
select ok(not has_function_privilege('authenticated', 'public.save_visit_summary(uuid, jsonb)', 'execute'),
  '로그인 사용자는 직접 부를 수 없다');
select ok(has_function_privilege('service_role', 'public.save_visit_summary(uuid, jsonb)', 'execute'),
  '서버는 부를 수 있다');

select * from finish();
rollback;
