// 데모에서 들리는 가상 진료와, AI 대신 돌려주는 준비된 답.
import response from '../../supabase/functions/summarize-visit/eval/responses/01-blood-sugar.json';
import fixture from '../../supabase/functions/summarize-visit/fixtures/01-blood-sugar.json';

const SPEAKER = { doctor: '1', patient: '2' };
export const LINES = fixture.segments.map((line) => ({
  ...line,
  rawSpeaker: SPEAKER[line.speaker],
}));

const lineOf = (text) => LINES.find((line) => line.text === text);

/** 이만큼 들은 뒤에 띄울 질문. evidence는 지난 진료 요약에서 찾을 말이다. */
const QUESTIONS = [
  { after: 3, text: '지난번보다 혈당이 많이 올랐나요?', evidence: '혈당' },
  { after: 6, text: '잡곡밥은 얼마나 먹으면 되나요?' },
  { after: 8, text: '무릎이 아팠는데 매일 걸어도 될까요?', evidence: '무릎' },
];

const EXPLANATIONS = {
  '의사 선생님이 당뇨 전 단계라고 하셨어요.':
    '당뇨 전 단계는 핏속의 당이 보통보다 높지만, 아직 당뇨병이라고 부르는 정도는 아니라는 뜻이에요.',
  '지금은 약을 안 드셔도 된다고 하셨고, 먼저 먹는 것부터 관리해 보자고 하셨어요.':
    '이번에는 약을 새로 받지 않았어요. 먼저 음식을 바꿔 보고 지켜보기로 했어요.',
  '흰쌀밥은 줄이고 잡곡밥으로 드세요.':
    '잡곡밥은 쌀에 보리나 콩 같은 여러 곡식을 섞어 지은 밥이에요. 평소 먹던 하얀 밥을 그런 밥으로 바꿔 보자는 말씀이에요.',
  '단 음료수는 끊으시고, 믹스커피도 끊는 게 좋다고 하셨어요.':
    '설탕이 들어간 마실 것을 드시지 말자는 뜻이에요. 믹스커피도 여기에 들어가요.',
  '저녁을 드신 뒤에 30분씩 걸으세요.': '저녁 식사를 마치고 산책하듯 걸어 보자는 말씀이에요.',
  '3개월 뒤에 피검사를 다시 해요.':
    '그동안 음식과 걷기로 혈당이 어떻게 달라졌는지 피를 뽑아 다시 확인해요.',
  '그날은 8시간 동안 아무것도 먹지 않고 오세요.':
    '이것을 금식이라고 해요. 다음 피검사를 하는 날에 지켜 주세요.',
};

const dataOf = (user) => JSON.parse(/<visit_data>\n([\s\S]*)\n<\/visit_data>/.exec(user)[1]);
const has = (item) => item.segment_seqs.length > 0 || item.memo_ids.length > 0;

/** 실제로 들은 대화와 직접 쓴 메모에서만 요약을 만든다. */
function summarize(user) {
  const { conversation, memos } = dataOf(user);
  // 준비된 답의 문장 번호를 이번 진료의 번호로 바꾼다. 아직 못 들은 말이 근거면 뺀다.
  const seqs = new Map(conversation.map((line) => [lineOf(line.text)?.seq, line.seq]));
  const heard = (item) => ({
    ...item,
    segment_seqs: item.segment_seqs.every((seq) => seqs.has(seq))
      ? item.segment_seqs.map((seq) => seqs.get(seq))
      : [],
  });
  const keep = (items) => items.map(heard).filter(has);

  const notes = Object.entries(memos).flatMap(([memo, content]) =>
    content
      .split(/\n|(?<=[.!?])\s+/)
      .map((sentence) => sentence.trim())
      .filter(Boolean)
      .map((sentence) => ({ text: sentence, segment_seqs: [], memo_ids: [memo] })),
  );
  const date = notes
    .map((note) => ({ note, found: /(\d+)월\s*(\d+)일/.exec(note.text) }))
    .find((x) => x.found);
  const next = response.nextVisit && heard(response.nextVisit);
  const sentences = [...keep(response.sentences), ...notes].slice(0, 7);
  // 시작하자마자 끝내면 준비된 문장이 하나도 맞지 않는다.
  if (!sentences.length && conversation.length) {
    sentences.push({
      text: '진료를 일찍 끝내서 들은 말이 적어요.',
      segment_seqs: conversation.map((line) => line.seq),
      memo_ids: [],
    });
  }
  return {
    sentences,
    symptoms: keep(response.symptoms),
    findings: keep(response.findings),
    tests: keep(response.tests),
    precautions: keep(response.precautions),
    lifestyle: keep(response.lifestyle),
    medications: [],
    nextVisit: date
      ? {
          ...date.note,
          when: { type: 'date', month: Number(date.found[1]), day: Number(date.found[2]) },
        }
      : next && has(next)
        ? next
        : null,
  };
}

function suggest(user) {
  const { conversation, pastVisits, existingQuestions } = JSON.parse(user);
  const lines = conversation
    .map((line) => ({ ...line, script: lineOf(line.text) }))
    .filter((l) => l.script);
  const last = Math.max(0, ...lines.map((line) => line.script.seq));
  return {
    questions: QUESTIONS.filter((q) => q.after <= last && !existingQuestions.includes(q.text)).map(
      (q) => ({
        text: q.text,
        evidence_visit_id:
          (q.evidence &&
            pastVisits.find((v) => v.summary.join(' ').includes(q.evidence))?.visitId) ||
          null,
      }),
    ),
    speakers: [...new Map(lines.map((l) => [l.rawSpeaker, l.script.speaker]))]
      .filter(([rawSpeaker]) => rawSpeaker)
      .map(([rawSpeaker, role]) => ({ rawSpeaker, role })),
  };
}

function explain(user) {
  const { sentence } = dataOf(user);
  return {
    explanation: EXPLANATIONS[sentence] ?? '직접 적은 메모에서 옮긴 문장이에요.',
    needsAskDoctor: !['그날은 8시간 동안 아무것도 먹지 않고 오세요.'].includes(sentence),
  };
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function answer({ system, messages }) {
  const user = messages[0].content;
  if (system.includes('물어볼 질문을 제안')) {
    await wait(700);
    return suggest(user);
  }
  if (system.includes('요약의 한 문장을')) {
    await wait(900);
    return explain(user);
  }
  await wait(3000);
  return summarize(user);
}
