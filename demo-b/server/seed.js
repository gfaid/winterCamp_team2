// 데모B의 가상 데이터. 약 시간과 일정은 데모를 연 시각에 맞춰야 해서 SQL 파일 대신 여기서 만든다.
import past from '../audio/past-visit.json';

const SOONJA = '33333333-3333-4333-8333-333333333333';
const YOUNGSU = '11111111-1111-4111-8111-111111111111';
const MIKYUNG = '22222222-2222-4222-8222-222222222222';
const HANEUL = '44444444-4444-4444-8444-444444444444';
const FAMILY = '50000000-0000-4000-8000-000000000001';
const INTERNAL = '60000000-0000-4000-8000-000000000001';
const ORTHOPEDIC = '60000000-0000-4000-8000-000000000002';
const visitId = (n) => `70000000-0000-4000-8000-00000000000${n}`;

/** 녹음이 있는 지난 진료 */
export const PAST_AUDIO = `${SOONJA}/${visitId(3)}.mp3`;

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const pad = (n) => String(n).padStart(2, '0');
const dayOf = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const timeOf = (date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;
const roundTo = (date, minutes, round) =>
  new Date(round(date.getTime() / (minutes * MINUTE)) * minutes * MINUTE);

const segments = Object.fromEntries(past.segments.map((line) => [line.seq, line]));
const span = (seqs) => [segments[seqs[0]].start_ms, segments[seqs.at(-1)].end_ms];

const CALCIUM = '80000000-0000-4000-8000-000000000001';
let calciumTime = null;

/**
 * 약 시간 알림을 바로 볼 수 있게, 로그인하면 칼슘약을 1분쯤 뒤(30~90초)로 맞춘다.
 * 오늘 이미 먹었다고 했거나 시간을 직접 고쳤으면 그대로 둔다.
 */
export async function setDoseSoon(query, now = new Date()) {
  const time = timeOf(new Date(Math.round((now.getTime() + MINUTE) / MINUTE) * MINUTE));
  const [moved] = await query(
    `update public.medicines m set times = array[$2]
     where m.id = $1 and m.times = array[$3] and not exists (
       select 1 from public.medicine_intakes i where i.medicine_id = m.id and i.day = $4)
     returning m.id`,
    [CALCIUM, time, calciumTime, dayOf(now)],
  );
  if (!moved || time === calciumTime) return;
  await query('update public.medicine_intakes set time = $2 where medicine_id = $1 and time = $3', [
    CALCIUM,
    time,
    calciumTime,
  ]);
  calciumTime = time;
}

export async function seed(query, now = new Date()) {
  // 오늘 병원에 가는 날. 자정이 가까우면 내일이 된다.
  const today = roundTo(new Date(now.getTime() + 90 * MINUTE), 30, Math.ceil);
  const test = new Date(now.getTime() + 9 * DAY);
  test.setHours(10, 0, 0, 0);

  // 보호자는 김영수 한 명이다. 두 번째 보호자는 데모에서 직접 추가해 본다.
  await query('update public.subscription_members set guardian = true where user_id = $1', [
    YOUNGSU,
  ]);

  // ───────────── 녹음이 있는 지난 진료 ─────────────
  await query(
    `update public.visits set consent = 'granted', consent_at = started_at, audio_path = $2,
       audio_expires_at = created_at + interval '30 days' where id = $1`,
    [visitId(3), PAST_AUDIO],
  );
  for (const line of past.segments) {
    await query(
      `insert into public.transcript_segments (visit_id, seq, speaker, text, start_ms, end_ms)
       values ($1, $2, $3, $4, $5, $6)`,
      [visitId(3), line.seq, line.speaker, line.text, line.start_ms, line.end_ms],
    );
  }
  await query('delete from public.summary_sentences where visit_id = $1', [visitId(3)]);
  const sentences = [
    ['피검사에서 혈당이 조금 높게 나왔어요.', [3]],
    ['단 음료를 줄이고 다시 검사하기로 했어요.', [5, 6]],
    ['혈압약은 아침에 드시던 대로 드시라고 하셨어요.', [7, 8]],
    ['2주 뒤에 결과를 보러 오기로 했어요.', [9, 10]],
  ];
  for (const [i, [text, seqs]] of sentences.entries()) {
    await query(
      `insert into public.summary_sentences (visit_id, ord, text, segment_seqs, start_ms, end_ms)
       values ($1, $2, $3, $4, $5, $6)`,
      [visitId(3), i + 1, text, seqs, ...span(seqs)],
    );
  }
  await query(
    `update public.visit_summaries set symptoms = '{"목이 자주 마름","쉽게 피곤함"}',
       next_visit_date = $2, next_visit_confirmed = true where visit_id = $1`,
    [visitId(3), dayOf(today)],
  );
  await query(
    `insert into public.summary_sentences (visit_id, ord, text)
     values ($1, 3, '무릎이 아플 때 먹는 소염진통제를 5일 치 받았어요.')`,
    [visitId(2)],
  );
  await query(
    `insert into public.visit_medications (visit_id, name, dosage, instruction, days, confirmed) values
       ($1, '암로디핀 5mg', '한 알', '아침 식사 후', 90, true),
       ($1, '로사르탄 50mg', '한 알', '아침 식사 후', 90, true),
       ($2, '록소프로펜 60mg', '한 알', '아침, 저녁 식사 후', 5, false),
       ($3, '암로디핀 5mg', '한 알', '아침에 드시던 대로', 30, true),
       ($3, '로사르탄 50mg', '한 알', '아침에 드시던 대로', 30, true)`,
    [visitId(1), visitId(2), visitId(3)],
  );

  // ───────────── 일정 ─────────────
  await query(
    `insert into public.appointments (user_id, kind, title, hospital_id, starts_at) values
       ($1, 'visit', '피검사 결과 보기', $2, $3),
       ($1, 'test', '무릎 엑스레이', $4, $5)`,
    [SOONJA, INTERNAL, today.toISOString(), ORTHOPEDIC, test.toISOString()],
  );

  // ───────────── 약 ─────────────
  calciumTime = timeOf(new Date(now.getTime() + MINUTE));
  const medicines = [
    [null, '암로디핀 5mg', '아침 식사 후 한 알', ['08:00']],
    [CALCIUM, '칼슘약', '식사와 함께 한 알', [calciumTime]],
    [null, '유산균', '자기 전에 하나', ['21:00']],
  ];
  const since = new Date(now.getTime() - 60 * DAY).toISOString();
  for (const [id, name, memo, times] of medicines) {
    await query(
      `insert into public.medicines (id, user_id, name, memo, times, created_at)
       values (coalesce($1::uuid, gen_random_uuid()), $2, $3, $4, $5, $6)`,
      [id, SOONJA, name, memo, times, since],
    );
  }
  // 약 시간표에 넣은 뒤로 먹었다고 표시한 것. 며칠은 빠뜨렸다.
  for (let ago = 1; ago <= 60; ago++) {
    if ([4, 9, 23, 41].includes(ago)) continue;
    await query(
      `insert into public.medicine_intakes (medicine_id, day, time)
       select id, $2, times[1] from public.medicines where user_id = $1`,
      [SOONJA, dayOf(new Date(now.getTime() - ago * DAY))],
    );
  }
  // 오늘 이미 지난 약은 먹은 것으로 둔다.
  await query(
    `insert into public.medicine_intakes (medicine_id, day, time)
     select id, $2, times[1] from public.medicines where user_id = $1 and id <> $4 and times[1] <= $3`,
    [SOONJA, dayOf(now), timeOf(now), CALCIUM],
  );

  // ───────────── 가족 공지와 대화 ─────────────
  const posts = [
    [YOUNGSU, 'notice', '토요일 저녁 6시에 다 같이 저녁 먹어요.', 26 * 60],
    [MIKYUNG, 'chat', '어머님, 오늘 병원 잘 다녀오세요.', 75],
    [HANEUL, 'chat', '할머니, 다녀와서 전화해 주세요!', 40],
  ];
  for (const [author, kind, body, minutes] of posts) {
    await query(
      `insert into public.family_posts (subscription_id, author_id, kind, body, created_at)
       values ($1, $2, $3, $4, $5)`,
      [FAMILY, author, kind, body, new Date(now.getTime() - minutes * MINUTE).toISOString()],
    );
  }

  // ───────────── 지도에 보일 주변 병원과 약국 ─────────────
  await query(`insert into public.hospitals (id, name, address, phone, lat, lng) values
    ('60000000-0000-4000-8000-000000000004', '라온안과', '가상시 라온로 4', '000-0000-0004', 37.56947, 126.97325),
    ('60000000-0000-4000-8000-000000000005', '마루이비인후과', '가상시 마루로 5', '000-0000-0005', 37.56614, 126.98435),
    ('60000000-0000-4000-8000-000000000006', '바다종합병원', '가상시 바다로 6', '000-0000-0006', 37.56219, 126.97732)`);
  await query(`insert into public.pharmacies (name, address, phone, lat, lng) values
    ('가온약국', '가상시 가온로 3', '000-0000-0011', 37.56497, 126.98140),
    ('나래약국', '가상시 나래로 5', '000-0000-0012', 37.57072, 126.97868),
    ('다온약국', '가상시 다온로 8', '000-0000-0013', 37.56264, 126.98174)`);
}
