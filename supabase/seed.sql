-- CareMate 데모 데이터 (계약 9절). 모두 가상 인물과 가상 진료 내용이다.
-- 로컬/데모 전용. 모든 계정의 비밀번호는 caremate-demo 이다. 운영 프로젝트에 실행하지 않는다.

-- ───────────── 계정 ─────────────
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
)
select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
  extensions.crypt('caremate-demo', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', jsonb_build_object('display_name', u.name), now(), now(),
  '', '', '', ''
from (values
  ('11111111-1111-4111-8111-111111111111'::uuid, 'youngsu@demo.caremate.test', '김영수'),
  ('22222222-2222-4222-8222-222222222222'::uuid, 'mikyung@demo.caremate.test', '이미경'),
  ('33333333-3333-4333-8333-333333333333'::uuid, 'soonja@demo.caremate.test', '김순자'),
  ('44444444-4444-4444-8444-444444444444'::uuid, 'haneul@demo.caremate.test', '김하늘')
) as u(id, email, name);

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), id, id::text, 'email',
  jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true), now(), now(), now()
from auth.users where email like '%@demo.caremate.test';

update public.profiles set is_minor = true where id = '44444444-4444-4444-8444-444444444444';

update public.health_profiles
set conditions = '{"고혈압","당뇨 전단계"}', medications = '{"암로디핀"}', allergies = '{"페니실린"}'
where user_id = '33333333-3333-4333-8333-333333333333';
update public.health_profiles
set conditions = '{"알레르기 비염"}'
where user_id = '44444444-4444-4444-8444-444444444444';

-- ───────────── 구독과 관계 ─────────────
insert into public.subscriptions (id, owner_id, max_members)
values ('50000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 4);

insert into public.subscription_members (subscription_id, user_id, role) values
  ('50000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'owner'),
  ('50000000-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'member'),
  ('50000000-0000-4000-8000-000000000001', '33333333-3333-4333-8333-333333333333', 'member'),
  ('50000000-0000-4000-8000-000000000001', '44444444-4444-4444-8444-444444444444', 'member');

insert into public.family_links (guardian_id, ward_id, relation, requested_by, status, share_arrival, accepted_at) values
  ('11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333333', 'child_of', '11111111-1111-4111-8111-111111111111', 'accepted', true, now()),
  ('11111111-1111-4111-8111-111111111111', '44444444-4444-4444-8444-444444444444', 'parent_of', '11111111-1111-4111-8111-111111111111', 'accepted', true, now()),
  ('22222222-2222-4222-8222-222222222222', '44444444-4444-4444-8444-444444444444', 'parent_of', '22222222-2222-4222-8222-222222222222', 'accepted', false, now());

-- ───────────── 병원 ─────────────
insert into public.hospitals (id, name, address, phone, lat, lng) values
  ('60000000-0000-4000-8000-000000000001', '가온내과', '가상시 가온로 1', '000-0000-0001', 37.5665, 126.9780),
  ('60000000-0000-4000-8000-000000000002', '나래정형외과', '가상시 나래로 2', '000-0000-0002', 37.5700, 126.9820),
  ('60000000-0000-4000-8000-000000000003', '다온소아과', '가상시 다온로 3', '000-0000-0003', 37.5610, 126.9850);

insert into public.user_hospitals (user_id, hospital_id) values
  ('33333333-3333-4333-8333-333333333333', '60000000-0000-4000-8000-000000000001'),
  ('33333333-3333-4333-8333-333333333333', '60000000-0000-4000-8000-000000000002'),
  ('44444444-4444-4444-8444-444444444444', '60000000-0000-4000-8000-000000000003');

-- ───────────── 지난 진료 ─────────────
insert into public.visits (id, patient_id, hospital_id, department, status, consent, started_at, ended_at, created_at)
select v.id, v.patient, v.hospital, v.department, 'done', 'declined', v.at, v.at + interval '15 minutes', v.at
from (values
  ('70000000-0000-4000-8000-000000000001'::uuid, '33333333-3333-4333-8333-333333333333'::uuid, '60000000-0000-4000-8000-000000000001'::uuid, '내과', now() - interval '90 days'),
  ('70000000-0000-4000-8000-000000000002'::uuid, '33333333-3333-4333-8333-333333333333'::uuid, '60000000-0000-4000-8000-000000000002'::uuid, '정형외과', now() - interval '45 days'),
  ('70000000-0000-4000-8000-000000000003'::uuid, '33333333-3333-4333-8333-333333333333'::uuid, '60000000-0000-4000-8000-000000000001'::uuid, '내과', now() - interval '14 days'),
  ('70000000-0000-4000-8000-000000000004'::uuid, '44444444-4444-4444-8444-444444444444'::uuid, '60000000-0000-4000-8000-000000000003'::uuid, '소아과', now() - interval '20 days')
) as v(id, patient, hospital, department, at);

insert into public.visit_summaries (visit_id, symptoms, findings, tests, precautions, lifestyle) values
  ('70000000-0000-4000-8000-000000000001', '{"가끔 어지러움"}', '{"혈압이 조금 높음"}', '{"혈액 검사"}', '{}', '{"싱겁게 먹기"}'),
  ('70000000-0000-4000-8000-000000000002', '{"오른쪽 무릎 통증"}', '{}', '{"무릎 엑스레이"}', '{"계단 조심하기"}', '{"하루 20분 걷기"}'),
  ('70000000-0000-4000-8000-000000000003', '{}', '{"혈당이 조금 높음"}', '{"혈당 검사"}', '{}', '{"단 음료 줄이기"}'),
  ('70000000-0000-4000-8000-000000000004', '{"기침","콧물"}', '{}', '{}', '{"물 자주 마시기"}', '{}');

insert into public.summary_sentences (visit_id, ord, text) values
  ('70000000-0000-4000-8000-000000000001', 1, '혈압이 조금 높다고 하셨어요.'),
  ('70000000-0000-4000-8000-000000000001', 2, '음식을 싱겁게 드시는 게 좋다고 하셨어요.'),
  ('70000000-0000-4000-8000-000000000002', 1, '오른쪽 무릎이 아파서 엑스레이를 찍었어요.'),
  ('70000000-0000-4000-8000-000000000002', 2, '하루에 20분씩 천천히 걸어 보자고 하셨어요.'),
  ('70000000-0000-4000-8000-000000000003', 1, '피검사에서 혈당이 조금 높게 나왔어요.'),
  ('70000000-0000-4000-8000-000000000003', 2, '단 음료를 줄이고 다시 검사하기로 했어요.'),
  ('70000000-0000-4000-8000-000000000004', 1, '기침과 콧물 때문에 진료를 받았어요.'),
  ('70000000-0000-4000-8000-000000000004', 2, '물을 자주 마시고 푹 쉬라고 하셨어요.');

-- ───────────── 담아 둔 질문 ─────────────
insert into public.questions (id, patient_id, author_id, source, text, created_at) values
  ('80000000-0000-4000-8000-000000000001', '33333333-3333-4333-8333-333333333333', '33333333-3333-4333-8333-333333333333', 'patient', '아침마다 손이 저린데 왜 그럴까요?', now() - interval '3 days'),
  ('80000000-0000-4000-8000-000000000002', '33333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111', 'guardian', '혈당은 언제 다시 검사하나요?', now() - interval '1 day');

-- ───────────── 동의 (파트3) ─────────────
insert into public.user_consents (user_id, kind, version, granted)
select p.id, k.kind, '2026-12-29', true
from public.profiles p cross join (values ('privacy'), ('health_record'), ('health_profile')) as k(kind);
