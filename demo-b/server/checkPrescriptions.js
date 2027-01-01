// 진료가 등록되거나 처방이 바뀔 때마다 도는 자동 확인.
// 최근 약과 먹는 기간이 겹치고 확인할 것이 있으면 본인과 보호자에게 알림을 만든다.
// 실제 서비스라면 데이터베이스 웹훅이 부르는 서버 함수가 이 일을 한다.
import { checkNew, dayOf, prescribed, recentItems, scheduled } from '../src/prescriptions/safety';

async function check(query, visitId) {
  const [visit] = await query(
    `select v.patient_id, coalesce(v.started_at, v.created_at) as at, p.display_name as name
     from public.visits v join public.profiles p on p.id = v.patient_id
     where v.id = $1 and v.status = 'done'`,
    [visitId],
  );
  if (!visit) return;
  const [rows, medicines, [before]] = await Promise.all([
    query(
      `select m.id, m.name, m.dosage, m.confirmed, m.days, v.id as visit_id, v.hospital_id,
         h.name as hospital, coalesce(v.started_at, v.created_at) as at
       from public.visit_medications m join public.visits v on v.id = m.visit_id
         left join public.hospitals h on h.id = v.hospital_id
       where v.patient_id = $1 and v.status = 'done'`,
      [visit.patient_id],
    ),
    query(
      `select id, name, created_at, starts_on::text, ends_on::text
       from public.medicines where user_id = $1`,
      [visit.patient_id],
    ),
    query('select alerted from public.prescription_checks where visit_id = $1', [visitId]),
  ]);
  const items = rows.map((row) =>
    prescribed({
      ...row,
      visitId: row.visit_id,
      hospitalId: row.hospital_id,
      hospitalName: row.hospital,
      day: dayOf(new Date(row.at)),
    }),
  );
  const fresh = items.filter((item) => item.visitId === visitId);
  const others = [
    ...items.filter((item) => item.visitId !== visitId),
    ...medicines.map((m) =>
      scheduled({
        id: m.id,
        name: m.name,
        since: m.starts_on ?? dayOf(new Date(m.created_at)),
        until: m.ends_on,
      }),
    ),
  ];
  const keys = checkNew(fresh, recentItems(fresh, others, dayOf(new Date(visit.at))))
    .filter((finding) => finding.level === 'check')
    .map((finding) => finding.key);
  await query(
    `insert into public.prescription_checks (visit_id, alerted) values ($1, $2)
     on conflict (visit_id) do update set alerted = excluded.alerted, checked_at = now()`,
    [visitId, keys],
  );
  // 같은 내용은 다시 알리지 않는다.
  if (!keys.some((key) => !before?.alerted.includes(key))) return;
  // 알림 문구에는 약이나 병원 이름을 넣지 않는다 (계약 6절 5항).
  await query(
    `insert into public.notifications (user_id, type, title, body, data)
     select r.id, 'prescription_check', 'CareMate',
       case when r.id = $1 then '새 진료 기록에 확인할 내용이 있어요'
            else $2 || '님의 새 진료 기록에 확인할 내용이 있어요' end,
       jsonb_build_object('path', '/records/' || $3::text)
     from (select $1::uuid as id union
           select guardian_id from public.family_links
           where ward_id = $1 and status = 'accepted') r`,
    [visit.patient_id, visit.name, visitId],
  );
}

export async function checkPrescriptions({ query, listen }) {
  // 한 번에 하나씩 확인해, 같은 내용을 두 번 알리지 않게 한다.
  let last = Promise.resolve();
  await listen('prescription_check', (visitId) => {
    last = last
      .then(() => check(query, visitId))
      // 실패해도 다음 진료의 확인은 이어 간다. 진료 기록 화면은 같은 규칙으로 직접 확인한다.
      .catch(() => undefined);
  });
}
