// 데모B가 브라우저 안 서버에 더하는 것: 새 표, 가상 녹음 파일, 처방 자동 확인, 푸시, 피보호자 프로필, "기록에 물어보기"의 예시 답
import { answerFromRecords } from './askRecords';
import { checkPrescriptions } from './checkPrescriptions';
import { actAs, allowed } from './profile';
import { sendPushes } from './push';
import schema from './schema.sql';
import { PAST_AUDIO, seed, setDoseSoon } from './seed';

let asCaller;
let query;
const files = new Map();

const blobOf = (dataUrl) => {
  const [head, content] = dataUrl.split(',');
  return new Blob([Uint8Array.from(atob(content), (c) => c.charCodeAt(0))], {
    type: head.slice('data:'.length).split(';')[0],
  });
};

/**
 * 재생기는 서명된 주소를 직접 연다. 데모 저장소의 주소면 브라우저 안의 파일로 바꾼다.
 * 한 문장 듣기와 전체 듣기가 겹쳐 들리지 않도록 새로 재생하면 앞의 것을 멈춘다.
 */
function playFromStorage() {
  const Original = globalThis.Audio;
  let playing = null;
  globalThis.Audio = function Audio(source) {
    const [, path] = /\/storage\/v1\/object\/sign\/recordings\/([^?]+)/.exec(source ?? '') ?? [];
    const audio = new Original(files.get(decodeURI(path ?? ''))?.url ?? source);
    audio.addEventListener('play', () => {
      if (playing !== audio) playing?.pause();
      playing = audio;
    });
    return audio;
  };
}

const put = (path, blob) => files.set(path, { url: URL.createObjectURL(blob) });

async function prepare(database) {
  ({ asCaller, query } = database);
  await database.exec(schema);
  await seed(database.query);
  // 처음부터 있던 진료는 알리지 않고, 이제부터 등록되는 진료를 확인한다.
  await checkPrescriptions(database);
  await sendPushes(database);
  put(PAST_AUDIO, blobOf(globalThis.__demoFiles.past));
  playFromStorage();
}

const storage = {
  /** 실제 저장소처럼 본인과, 녹음 공유를 허락받은 보호자만 들을 수 있다. */
  async exists(path, claims) {
    if (!files.has(path)) return false;
    const [row] = await asCaller(claims, "select public.can_view($1, 'audio') as ok", [
      path.split('/')[0],
    ]);
    return row.ok;
  },
  upload: async (path, blob) => void put(path, new Blob([blob], { type: 'audio/mpeg' })),
  list: (prefix) =>
    [...files.keys()]
      .filter((path) => path.startsWith(`${prefix}/`))
      .map((path) => path.slice(prefix.length + 1)),
  remove: (paths) => paths.forEach((path) => files.delete(path)),
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const functions = {
  'act-as': (body, claims, { sessionFor }) => actAs(query, body, claims, sessionFor),
  /** 실제 앱이라면 같은 기록을 Claude에 보내 답을 받는다. 데모는 기록에서 맞는 문장을 찾아 준다. */
  'ask-records': async ({ patientId, visitId, question }, claims) => {
    await wait(900);
    const visits = await asCaller(
      claims,
      `select v.id, coalesce(v.started_at, v.created_at) as date, h.name as hospital, s.next_visit_date::text as next,
         s.next_visit_confirmed as next_confirmed, s.symptoms, s.findings, s.tests, s.precautions, s.lifestyle,
         (select coalesce(json_agg(text order by ord), '[]') from public.summary_sentences where visit_id = v.id) as sentences,
         (select coalesce(json_agg(json_build_object('name', name, 'dosage', dosage, 'instruction', instruction, 'confirmed', confirmed)), '[]')
            from public.visit_medications where visit_id = v.id) as medications
       from public.visits v left join public.hospitals h on h.id = v.hospital_id
         left join public.visit_summaries s on s.visit_id = v.id
       where v.patient_id = $1 and v.status = 'done' and ($2::uuid is null or v.id = $2::uuid)
       order by v.created_at desc`,
      [patientId, visitId ?? null],
    );
    return answerFromRecords(question, visits);
  },
};

const allow = (claims, path, body) => allowed(query, claims, path, body);

const onLogin = () => setDoseSoon(query);

export default { prepare, storage, functions, allow, onLogin };
