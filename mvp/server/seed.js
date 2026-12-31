// 처음 켤 때 넣는 연습용 가족. supabase/seed.sql과 demo-b/server/seed.js의 가상 인물, 가상 진료와 같다.
import past from '../../demo-b/audio/past-visit.json';
import { createUser } from './auth';
import { all, run, SERVER, transaction } from './db';
import { syncFamilyLinks } from './rpc';

const PASSWORD = 'test1234';
const YOUNGSU = '11111111-1111-4111-8111-111111111111';
const MIKYUNG = '22222222-2222-4222-8222-222222222222';
const SOONJA = '33333333-3333-4333-8333-333333333333';
const HANEUL = '44444444-4444-4444-8444-444444444444';
const FAMILY = '50000000-0000-4000-8000-000000000001';
const hospitalId = (n) => `60000000-0000-4000-8000-00000000000${n}`;
const visitId = (n) => `70000000-0000-4000-8000-00000000000${n}`;

/** 녹음이 있는 지난 진료 */
export const PAST_AUDIO = `${SOONJA}/${visitId(3)}.mp3`;

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const pad = (n) => String(n).padStart(2, '0');
const dayOf = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const timeOf = (date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;

const PEOPLE = [
  { id: YOUNGSU, email: 'youngsu@demo.caremate.test', name: '김영수' },
  { id: MIKYUNG, email: 'mikyung@demo.caremate.test', name: '이미경' },
  { id: SOONJA, email: 'soonja@demo.caremate.test', name: '김순자' },
  { id: HANEUL, email: 'haneul@demo.caremate.test', name: '김하늘' },
];

const HOSPITALS = [
  ['가온내과', '가상시 가온로 1', 37.5665, 126.978],
  ['나래정형외과', '가상시 나래로 2', 37.57, 126.982],
  ['다온소아과', '가상시 다온로 3', 37.561, 126.985],
  ['라온안과', '가상시 라온로 4', 37.56947, 126.97325],
  ['마루이비인후과', '가상시 마루로 5', 37.56614, 126.98435],
  ['바다종합병원', '가상시 바다로 6', 37.56219, 126.97732],
];
const PHARMACIES = [
  ['가온약국', '가상시 가온로 3', '000-0000-0011', 37.56497, 126.9814],
  ['나래약국', '가상시 나래로 5', '000-0000-0012', 37.57072, 126.97868],
  ['다온약국', '가상시 다온로 8', '000-0000-0013', 37.56264, 126.98174],
];

/** 근거: 그 문장이 나온 대화의 번호 */
const VISITS = [
  {
    id: visitId(1),
    patient: SOONJA,
    hospital: hospitalId(1),
    department: '내과',
    daysAgo: 90,
    symptoms: ['가끔 어지러움'],
    findings: ['혈압이 조금 높음'],
    tests: ['혈액 검사'],
    lifestyle: ['싱겁게 먹기'],
    sentences: [['혈압이 조금 높다고 하셨어요.'], ['음식을 싱겁게 드시는 게 좋다고 하셨어요.']],
    medicines: [
      ['암로디핀 5mg', '아침 식사 후', 90, true],
      ['로사르탄 50mg', '아침 식사 후', 90, true],
    ],
  },
  {
    id: visitId(2),
    patient: SOONJA,
    hospital: hospitalId(2),
    department: '정형외과',
    daysAgo: 45,
    symptoms: ['오른쪽 무릎 통증'],
    tests: ['무릎 엑스레이'],
    precautions: ['계단 조심하기'],
    lifestyle: ['하루 20분 걷기'],
    sentences: [
      ['오른쪽 무릎이 아파서 엑스레이를 찍었어요.'],
      ['하루에 20분씩 천천히 걸어 보자고 하셨어요.'],
      ['무릎이 아플 때 먹는 소염진통제를 5일 치 받았어요.'],
    ],
    medicines: [['록소프로펜 60mg', '아침, 저녁 식사 후', 5, false]],
  },
  {
    id: visitId(3),
    patient: SOONJA,
    hospital: hospitalId(1),
    department: '내과',
    daysAgo: 14,
    audio: PAST_AUDIO,
    symptoms: ['목이 자주 마름', '쉽게 피곤함'],
    findings: ['혈당이 조금 높음'],
    tests: ['혈당 검사'],
    lifestyle: ['단 음료 줄이기'],
    nextToday: true,
    sentences: [
      ['피검사에서 혈당이 조금 높게 나왔어요.', [3]],
      ['단 음료를 줄이고 다시 검사하기로 했어요.', [5, 6]],
      ['혈압약은 아침에 드시던 대로 드시라고 하셨어요.', [7, 8]],
      ['2주 뒤에 결과를 보러 오기로 했어요.', [9, 10]],
    ],
    medicines: [
      ['암로디핀 5mg', '아침에 드시던 대로', 30, true],
      ['로사르탄 50mg', '아침에 드시던 대로', 30, true],
    ],
  },
  {
    id: visitId(4),
    patient: HANEUL,
    hospital: hospitalId(3),
    department: '소아과',
    daysAgo: 20,
    symptoms: ['기침', '콧물'],
    precautions: ['물 자주 마시기'],
    sentences: [['기침과 콧물 때문에 진료를 받았어요.'], ['물을 자주 마시고 푹 쉬라고 하셨어요.']],
    medicines: [],
  },
];

const segments = new Map(past.segments.map((line) => [line.seq, line]));

/** 표에 한 줄 넣는다. 목록은 JSON으로, 참/거짓은 0과 1로 바꾼다. */
function insert(table, row) {
  const values = Object.values(row).map((value) => {
    if (typeof value === 'boolean') return value ? 1 : 0;
    return Array.isArray(value) ? JSON.stringify(value) : (value ?? null);
  });
  run(
    `insert into ${table} (${Object.keys(row).join(', ')}) values (${values.map(() => '?').join(', ')})`,
    ...values,
  );
}

function addVisit(visit, now, today) {
  const at = new Date(now.getTime() - visit.daysAgo * DAY);
  const started = at.toISOString();
  insert('visits', {
    id: visit.id,
    patient_id: visit.patient,
    hospital_id: visit.hospital,
    department: visit.department,
    status: 'done',
    consent: visit.audio ? 'granted' : 'declined',
    consent_at: visit.audio ? started : null,
    started_at: started,
    ended_at: new Date(at.getTime() + 15 * MINUTE).toISOString(),
    audio_path: visit.audio,
    audio_expires_at: visit.audio ? new Date(at.getTime() + 30 * DAY).toISOString() : null,
    created_at: started,
  });
  insert('visit_summaries', {
    visit_id: visit.id,
    symptoms: visit.symptoms ?? [],
    findings: visit.findings ?? [],
    tests: visit.tests ?? [],
    precautions: visit.precautions ?? [],
    lifestyle: visit.lifestyle ?? [],
    next_visit_date: visit.nextToday ? dayOf(today) : null,
    next_visit_confirmed: Boolean(visit.nextToday),
  });
  visit.sentences.forEach(([text, seqs = []], i) =>
    insert('summary_sentences', {
      visit_id: visit.id,
      ord: i + 1,
      text,
      segment_seqs: seqs,
      start_ms: segments.get(seqs[0])?.start_ms,
      end_ms: segments.get(seqs.at(-1))?.end_ms,
    }),
  );
  for (const [name, instruction, days, confirmed] of visit.medicines) {
    insert('visit_medications', {
      visit_id: visit.id,
      name,
      dosage: '한 알',
      instruction,
      days,
      confirmed,
    });
  }
  if (!visit.audio) return;
  for (const { seq, speaker, text, start_ms, end_ms } of past.segments) {
    insert('transcript_segments', { visit_id: visit.id, seq, speaker, text, start_ms, end_ms });
  }
}

function addMedicines(now) {
  const medicines = [
    ['암로디핀 5mg', '아침 식사 후 한 알', '08:00'],
    ['칼슘약', '식사와 함께 한 알', '13:00'],
    ['유산균', '자기 전에 하나', '21:00'],
  ];
  for (const [name, memo, time] of medicines) {
    const created_at = new Date(now.getTime() - 60 * DAY).toISOString();
    insert('medicines', { user_id: SOONJA, name, memo, times: [time], created_at });
  }
  // 약 시간표에 넣은 뒤로 먹었다고 표시한 것. 며칠은 빠뜨렸고, 오늘은 이미 지난 약만 먹었다.
  const taken = all("select id, times ->> '$[0]' as time from medicines where user_id = ?", SOONJA);
  for (let ago = 0; ago <= 60; ago++) {
    if ([4, 9, 23, 41].includes(ago)) continue;
    for (const { id, time } of taken) {
      if (ago === 0 && time > timeOf(now)) continue;
      const day = dayOf(new Date(now.getTime() - ago * DAY));
      insert('medicine_intakes', { medicine_id: id, day, time });
    }
  }
}

export async function seed(now = new Date()) {
  for (const person of PEOPLE) await createUser({ ...person, password: PASSWORD });
  transaction(SERVER, () => {
    const ago = (minutes) => new Date(now.getTime() - minutes * MINUTE).toISOString();
    // 오늘 병원에 가는 시각. 자정이 가까우면 내일이 된다.
    const half = 30 * MINUTE;
    const today = new Date(Math.ceil((now.getTime() + 90 * MINUTE) / half) * half);
    const test = new Date(now.getTime() + 9 * DAY);
    test.setHours(10, 0, 0, 0);

    run('update profiles set is_minor = 1 where id = ?', HANEUL);
    run(
      'update health_profiles set conditions = ?, medications = ?, allergies = ? where user_id = ?',
      '["고혈압","당뇨 전단계"]',
      '["암로디핀"]',
      '["페니실린"]',
      SOONJA,
    );
    run('update health_profiles set conditions = ? where user_id = ?', '["알레르기 비염"]', HANEUL);
    for (const { id } of PEOPLE) {
      for (const kind of ['privacy', 'health_record', 'health_profile']) {
        insert('user_consents', { user_id: id, kind, version: '2026-12-29', granted: true });
      }
    }

    // 보호자는 김영수 한 명이다. 두 번째 보호자는 앱에서 정해 본다.
    insert('subscriptions', { id: FAMILY, owner_id: YOUNGSU, max_members: 4 });
    for (const { id } of PEOPLE) {
      insert('subscription_members', {
        subscription_id: FAMILY,
        user_id: id,
        role: id === YOUNGSU ? 'owner' : 'member',
        guardian: id === YOUNGSU,
      });
    }
    syncFamilyLinks(FAMILY);

    HOSPITALS.forEach(([name, address, lat, lng], i) => {
      const phone = `000-0000-000${i + 1}`;
      insert('hospitals', { id: hospitalId(i + 1), name, address, phone, lat, lng });
    });
    for (const [name, address, phone, lat, lng] of PHARMACIES) {
      insert('pharmacies', { name, address, phone, lat, lng });
    }
    insert('user_hospitals', { user_id: SOONJA, hospital_id: hospitalId(1) });
    insert('user_hospitals', { user_id: SOONJA, hospital_id: hospitalId(2) });
    insert('user_hospitals', { user_id: HANEUL, hospital_id: hospitalId(3) });

    for (const visit of VISITS) addVisit(visit, now, today);
    const question = { patient_id: SOONJA };
    insert('questions', {
      ...question,
      author_id: SOONJA,
      source: 'patient',
      text: '아침마다 손이 저린데 왜 그럴까요?',
      created_at: ago(3 * 24 * 60),
    });
    insert('questions', {
      ...question,
      author_id: YOUNGSU,
      source: 'guardian',
      text: '혈당은 언제 다시 검사하나요?',
      created_at: ago(24 * 60),
    });

    const plan = { user_id: SOONJA };
    insert('appointments', {
      ...plan,
      kind: 'visit',
      title: '피검사 결과 보기',
      hospital_id: hospitalId(1),
      starts_at: today.toISOString(),
    });
    insert('appointments', {
      ...plan,
      kind: 'test',
      title: '무릎 엑스레이',
      hospital_id: hospitalId(2),
      starts_at: test.toISOString(),
    });
    addMedicines(now);

    const posts = [
      [YOUNGSU, 'notice', '토요일 저녁 6시에 다 같이 저녁 먹어요.', 26 * 60],
      [MIKYUNG, 'chat', '어머님, 오늘 병원 잘 다녀오세요.', 75],
      [HANEUL, 'chat', '할머니, 다녀와서 전화해 주세요!', 40],
    ];
    for (const [author_id, kind, body, minutes] of posts) {
      insert('family_posts', {
        subscription_id: FAMILY,
        author_id,
        kind,
        body,
        created_at: ago(minutes),
      });
    }
  });
}
