// 진료가 등록되거나 처방이 바뀔 때마다 도는 자동 확인 (demo-b/server/checkPrescriptions.js와 같은 일).
// 최근 약과 먹는 기간이 겹치고 확인할 것이 있으면 본인과 보호자에게 알림을 만든다.
import {
  checkNew,
  dayOf,
  prescribed,
  recentItems,
  scheduled,
} from '../../demo-b/src/prescriptions/safety';
import { all, get, onChange, run, SERVER, transaction } from './db';

const DAY_COLUMNS = `m.id, m.name, m.dosage, m.confirmed, m.days, v.id as visitId, v.hospital_id as hospitalId,
  h.name as hospitalName, coalesce(v.started_at, v.created_at) as at`;

function check(visitId) {
  const visit = get(
    `select v.patient_id, coalesce(v.started_at, v.created_at) as at, p.display_name as name
     from visits v join profiles p on p.id = v.patient_id where v.id = ? and v.status = 'done'`,
    visitId,
  );
  if (!visit) return;
  const items = all(
    `select ${DAY_COLUMNS} from visit_medications m join visits v on v.id = m.visit_id
       left join hospitals h on h.id = v.hospital_id where v.patient_id = ? and v.status = 'done'`,
    visit.patient_id,
  ).map((row) =>
    prescribed({ ...row, confirmed: row.confirmed === 1, day: dayOf(new Date(row.at)) }),
  );
  const timetable = all(
    'select id, name, created_at from medicines where user_id = ?',
    visit.patient_id,
  ).map((m) => scheduled({ id: m.id, name: m.name, since: dayOf(new Date(m.created_at)) }));

  const fresh = items.filter((item) => item.visitId === visitId);
  const others = [...items.filter((item) => item.visitId !== visitId), ...timetable];
  const keys = checkNew(fresh, recentItems(fresh, others, dayOf(new Date(visit.at))))
    .filter((finding) => finding.level === 'check')
    .map((finding) => finding.key);

  const before = get('select alerted from prescription_checks where visit_id = ?', visitId);
  const known = before ? JSON.parse(before.alerted) : [];
  run(
    `insert into prescription_checks (visit_id, alerted) values (?, ?)
     on conflict (visit_id) do update set alerted = excluded.alerted, checked_at = now()`,
    visitId,
    JSON.stringify(keys),
  );
  // 같은 내용은 다시 알리지 않는다.
  if (keys.every((key) => known.includes(key))) return;
  const guardians = all(
    "select guardian_id as id from family_links where ward_id = ? and status = 'accepted'",
    visit.patient_id,
  );
  for (const { id } of [{ id: visit.patient_id }, ...guardians]) {
    // 알림 문구에는 약이나 병원 이름을 넣지 않는다 (계약 6절 5항).
    const whose = id === visit.patient_id ? '' : `${visit.name}님의 `;
    run(
      `insert into notifications (user_id, type, title, body, data)
       values (?, 'prescription_check', 'CareMate', ?, ?)`,
      id,
      `${whose}새 진료 기록에 확인할 내용이 있어요`,
      JSON.stringify({ path: `/records/${visitId}` }),
    );
  }
}

export const watchPrescriptions = () =>
  onChange((changes) => {
    const visits = new Set(
      changes.filter((change) => change.table === 'prescriptions').map((change) => change.id),
    );
    for (const visitId of visits) transaction(SERVER, () => check(visitId));
  });
