-- 파트2: 의사나 약사에게 확인한 약을 본인이 "확인"으로 바꾼다. 상태 말고 다른 칸은 고칠 수 없다.
create policy courses_confirm on public.medication_courses for update to authenticated
  using (user_id = auth.uid() and status in ('unchecked','needs_check'))
  with check (user_id = auth.uid() and status = 'confirmed');
grant update (status) on public.medication_courses to authenticated;
