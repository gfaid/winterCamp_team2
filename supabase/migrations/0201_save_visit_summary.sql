-- 파트2: 요약 저장을 한 번에(한 트랜잭션) 처리하는 함수
-- 같은 진료를 여러 번 요청해도 처음 한 번만 저장되고 true를 돌려준다.
-- true를 받은 호출만 알림을 보내므로 알림도 두 번 가지 않는다.
create function public.save_visit_summary(p_visit uuid, p_result jsonb) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare
  v_status text;
begin
  -- 진료 줄을 잠가, 동시에 들어온 요청이 차례를 기다리게 한다.
  select status into v_status from public.visits where id = p_visit for update;
  if v_status is null or v_status = 'done' then
    return false;
  end if;

  delete from public.summary_sentences where visit_id = p_visit;
  insert into public.summary_sentences (visit_id, ord, text, segment_seqs, start_ms, end_ms)
  select p_visit, s.ord, s.text, s.segment_seqs, s.start_ms, s.end_ms
  from jsonb_to_recordset(p_result->'sentences')
    as s(ord int, text text, segment_seqs int[], start_ms int, end_ms int);

  insert into public.visit_summaries as old
    (visit_id, symptoms, findings, tests, precautions, lifestyle, next_visit_date)
  select p_visit, r.symptoms, r.findings, r.tests, r.precautions, r.lifestyle, r.next_visit_date
  from jsonb_to_record(p_result->'summary') as r(
    symptoms text[], findings text[], tests text[], precautions text[], lifestyle text[],
    next_visit_date date)
  on conflict (visit_id) do update set
    symptoms = excluded.symptoms,
    findings = excluded.findings,
    tests = excluded.tests,
    precautions = excluded.precautions,
    lifestyle = excluded.lifestyle,
    -- 사용자가 확인한 날짜는 덮어쓰지 않는다.
    next_visit_date = case when old.next_visit_confirmed
      then old.next_visit_date else excluded.next_visit_date end;

  -- 사용자가 확인한 약은 남기고, 확인 안 된 약만 새로 쓴다.
  delete from public.visit_medications where visit_id = p_visit and not confirmed;
  insert into public.visit_medications (visit_id, name, dosage, instruction, confirmed)
  select p_visit, m.name, m.dosage, m.instruction, false
  from jsonb_to_recordset(p_result->'medications') as m(name text, dosage text, instruction text)
  where not exists (
    select 1 from public.visit_medications c
    where c.visit_id = p_visit and replace(c.name, ' ', '') = replace(m.name, ' ', ''));

  update public.visits set status = 'done' where id = p_visit;
  return true;
end $$;

-- 서버(service_role)만 부를 수 있다.
revoke execute on function public.save_visit_summary(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.save_visit_summary(uuid, jsonb) to service_role;
