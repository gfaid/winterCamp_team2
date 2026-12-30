// 데모가 아는 성분과 함께 먹을 때 확인할 규칙의 예시. 전체 목록이 아니다.
// 근거: 각 성분의 미국 FDA 허가 설명서 "Drug Interactions" 항목 (losartan 7.1·7.3, clopidogrel 7.4,
// simvastatin 2.5·7.1, levothyroxine 7.1, ibuprofen·celecoxib 경고문).
// 식품의약품안전처 DUR 고시(dur.ts)에 없는 "주의해서 함께 먹는 약"을 보여 주려고 함께 쓴다.
// 브라우저 안 서버(server/checkPrescriptions.js)도 함께 쓰므로 다른 파일을 가져오지 않는다.

export type DrugClass =
  | 'nsaid'
  | 'arb'
  | 'acei'
  | 'dhp'
  | 'statin'
  | 'antiplatelet'
  | 'anticoagulant'
  | 'thyroid'
  | 'calcium'
  | 'potassium'
  | 'other';

export type Drug = {
  /** 화면에 보이는 성분 이름 */
  name: string;
  class: DrugClass;
  aliases?: string[];
  /** 성분 이름이 아니라 "소염진통제"처럼 종류만 적은 것 */
  generic?: boolean;
};

const of = (kind: DrugClass, ...names: string[]): Drug[] =>
  names.map((name) => ({ name, class: kind }));

export const DRUGS: Drug[] = [
  ...of('nsaid', '록소프로펜', '덱시부프로펜', '이부프로펜', '나프록센', '세레콕시브'),
  ...of('nsaid', '아세클로페낙', '디클로페낙', '멜록시캄'),
  ...of('arb', '로사르탄', '발사르탄', '텔미사르탄', '칸데사르탄', '올메사르탄'),
  ...of('acei', '라미프릴', '에날라프릴', '페린도프릴'),
  ...of('dhp', '암로디핀', '니페디핀', '레르카니디핀'),
  ...of('statin', '심바스타틴', '아토르바스타틴', '로수바스타틴'),
  ...of('antiplatelet', '아스피린', '클로피도그렐'),
  ...of('anticoagulant', '와파린', '아픽사반', '리바록사반'),
  { name: '레보티록신', class: 'thyroid', aliases: ['갑상선호르몬'] },
  { name: '염화칼륨', class: 'potassium', aliases: ['칼륨보충제', '칼륨제'] },
  ...of('other', '아세트아미노펜', '메트포르민', '레바미피드', '유산균'),
  { name: '소염진통제', class: 'nsaid', generic: true },
];

/** "로수바스타틴칼슘"처럼 다른 성분에 붙은 말일 수 있어, 아는 성분이 없을 때만 본다. */
export const CALCIUM: Drug = { name: '칼슘', class: 'calcium' };

/** 같은 계열을 둘 이상 먹으면 확인할 것 */
export const SAME_CLASS: Partial<Record<DrugClass, { label: string; risk: string }>> = {
  nsaid: {
    label: '소염진통제',
    risk: '함께 드시면 속이 쓰리거나 위에서 피가 날 위험이 커질 수 있어요.',
  },
  dhp: { label: '혈압약(칼슘 통로를 막는 약)', risk: '혈압이 너무 낮아질 수 있어요.' },
  arb: { label: '혈압약(사르탄 계열)', risk: '혈압이 너무 낮아질 수 있어요.' },
  acei: { label: '혈압약(프릴 계열)', risk: '혈압이 너무 낮아질 수 있어요.' },
  statin: { label: '콜레스테롤 약', risk: '근육이 아프거나 약해지는 부작용이 커질 수 있어요.' },
};

export type PairRule = {
  id: string;
  a: DrugClass | string;
  b: DrugClass | string;
  risk: string;
  /** a의 한 번 양이 이만큼(mg)을 넘거나 알 수 없을 때만 확인한다. */
  overMg?: number;
};

/** 다른 계열이지만 함께 먹을 때 확인할 것. a와 b는 계열이나 성분 이름 */
export const PAIRS: PairRule[] = [
  ...(['arb', 'acei'] as const).map((b) => ({
    id: 'nsaid-bp',
    a: 'nsaid',
    b,
    risk: '혈압약의 효과가 줄고 콩팥에 부담이 될 수 있어요.',
  })),
  ...(['antiplatelet', 'anticoagulant'] as const).map((b) => ({
    id: 'nsaid-blood',
    a: 'nsaid',
    b,
    risk: '피가 잘 멎지 않거나 위에서 피가 날 위험이 커질 수 있어요.',
  })),
  {
    id: 'simva-amlo',
    a: '심바스타틴',
    b: '암로디핀',
    overMg: 20,
    risk: '심바스타틴이 몸에 많이 남아 근육 부작용이 생길 수 있어요. 하루 20mg을 넘지 않는지 확인해 보세요.',
  },
  {
    id: 'thyroid-calcium',
    a: 'thyroid',
    b: 'calcium',
    risk: '칼슘이 갑상선약의 흡수를 줄일 수 있어요. 보통 4시간 넘게 띄워서 먹어요.',
  },
  ...(['arb', 'acei'] as const).map((b) => ({
    id: 'potassium-bp',
    a: 'potassium',
    b,
    risk: '핏속 칼륨이 너무 높아질 수 있어요.',
  })),
];
