// "기록에 물어보기"의 예시 답. 진료 요약에 있는 문장만 찾아 옮기고, 새로운 판단은 하지 않는다.

const REFUSE =
  /(끊어도|그만\s*먹|안\s*먹어도|줄여도|늘려도|더\s*먹어도|같이\s*먹어도|먹어도\s*(되|돼|괜찮)|바꿔도|무슨\s*병|병인가|병일까|진단|심각|위험한|나을\s*수|암인|암일)/;

const TOPICS = [
  { words: /약|복용|먹는\s*법|처방/, of: medications },
  {
    words: /검사|엑스레이|피검사|결과|수치/,
    of: (v) => [...pick(v, /검사|엑스레이|혈당|혈압/), ...list('검사', v.tests)],
  },
  { words: /다음|언제.*(가|오)|예약|며칠/, of: nextVisit },
  {
    words: /조심|주의|하지\s*말|피해야/,
    of: (v) => [...list('주의할 점', v.precautions), ...pick(v, /줄이|조심|끊/)],
  },
  {
    words: /음식|먹을|식사|운동|걷|생활|음료|커피/,
    of: (v) => [...pick(v, /음식|음료|커피|밥|걸|싱겁/), ...list('생활 습관', v.lifestyle)],
  },
  {
    words: /증상|아팠|아파|불편/,
    of: (v) => [...list('증상', v.symptoms), ...pick(v, /아파|아프|통증|기침|콧물/)],
  },
];

const pick = (visit, pattern) => visit.sentences.filter((text) => pattern.test(text));
const list = (title, items) => (items?.length ? [`${title}: ${items.join(', ')}`] : []);

function medications(visit) {
  return [
    ...visit.medications.map(
      (m) =>
        `${[m.name, m.dosage, m.instruction].filter(Boolean).join(', ')}${m.confirmed ? '' : ' (확인 안 됨)'}`,
    ),
    ...pick(visit, /약/),
  ];
}

function nextVisit(visit) {
  if (!visit.next) return pick(visit, /뒤에|다시/);
  const [, month, day] = visit.next.split('-').map(Number);
  return [
    `다음 진료일: ${month}월 ${day}일${visit.next_confirmed ? '' : ' (확인 안 됨)'}`,
    ...pick(visit, /뒤에/),
  ];
}

/** 조사와 흔한 말을 뺀 두 글자 이상의 낱말 */
const wordsOf = (question) =>
  question
    .split(/[\s,.?!]+/)
    .map((word) =>
      word.replace(/(은|는|이|가|을|를|에|에서|의|도|로|으로|이랑|랑|와|과|하고)$/, ''),
    )
    .filter(
      (word) =>
        word.length >= 2 &&
        !/^(언제|어디|무엇|뭐|어떻게|얼마나|지난|의사|선생님|말씀|했|하셨|알려|주세요)/.test(word),
    );

function find(question, visit) {
  const words = wordsOf(question);
  const direct = visit.sentences.filter((text) => words.some((word) => text.includes(word)));
  const topic = TOPICS.filter(({ words: pattern }) => pattern.test(question)).flatMap(({ of }) =>
    of(visit),
  );
  return [...new Set([...topic, ...direct])].slice(0, 3);
}

const dayOf = (date) =>
  new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric' }).format(new Date(date));

export function answerFromRecords(question, visits) {
  const sources = visits
    .map((visit) => ({
      visitId: visit.id,
      label: [dayOf(visit.date), visit.hospital].filter(Boolean).join(' '),
      texts: find(question, visit),
    }))
    .filter((source) => source.texts.length > 0)
    .slice(0, 2);
  if (REFUSE.test(question)) {
    return {
      answer: '이건 제가 정해 드릴 수 없어요. 의사나 약사에게 꼭 물어봐 주세요.',
      sources,
      askDoctor: true,
    };
  }
  if (sources.length === 0) {
    return {
      answer: '기록에서 찾지 못했어요. 질문으로 담아 두고 진료 때 여쭤보세요.',
      sources: [],
      askDoctor: true,
    };
  }
  return { answer: '기록에 이렇게 적혀 있어요.', sources, askDoctor: false };
}
