-- 파트2: 함께 먹어도 되는지 확인한 결과를 약마다 남긴다.
alter table public.medication_courses
  add column status text not null default 'unchecked'
    check (status in ('unchecked','registered','needs_check','confirmed')),
    -- unchecked: 확인하지 못함, registered: 등록, needs_check: 확인 필요, confirmed: 본인이 확인으로 바꿈
  add column unrecognized boolean not null default false,  -- 식약처 자료에서 못 찾음. 확인으로 바꿔도 남는다.
  add column warning text not null default '';             -- 확인이 필요한 이유
