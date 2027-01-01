// 처방 사이에 확인할 것을 찾는 순수 함수. 판단은 하지 않고 "확인해 보세요"까지만 말한다.
// 브라우저 안 서버도 함께 쓰므로 별칭(@/, @b/)으로 다른 파일을 가져오지 않는다.
import { CALCIUM, type Drug, DRUGS, PAIRS, SAME_CLASS } from './drugs';
import { contraindicated, durNames, sharedGroups } from './dur';

/** 새 처방과 비교할 지난 기간 */
export const RECENT_DAYS = 90;
/** 며칠 치인지 모르면 이만큼 먹는다고 본다. 겹치는 것을 놓치지 않게 길게 잡는다. */
const UNKNOWN_DAYS = 90;
const FOREVER = '9999-12-31';

export type DrugItem = {
  id: string;
  name: string;
  dosage: string;
  confirmed: boolean;
  /** 받은 진료. 약 시간표에 직접 넣은 약이면 null */
  visitId: string | null;
  hospitalId: string | null;
  /** 예: 가온내과, 약 시간표 */
  place: string;
  /** 먹는 첫날과 마지막 날 (YYYY-MM-DD) */
  from: string;
  to: string;
  /** 며칠 치인지 알고 있는지 */
  sure: boolean;
  /** 약 일정에서 골라 시간을 정한 약이면 그 약 */
  courseId?: string | null;
};

export type Finding = {
  /** 같은 내용을 두 번 알리지 않기 위한 이름 */
  key: string;
  /** check: 먹는 기간이 겹쳐 확인이 필요함, info: 겹치지 않거나 이어서 받은 약 */
  level: 'check' | 'info';
  title: string;
  risk: string;
  /** 의사에게 물어볼 말 */
  question: string;
  /** 무엇을 보고 알렸는지 */
  source: string;
  items: [DrugItem, DrugItem];
  overlap: { from: string; to: string } | null;
  sure: boolean;
};

const pad = (n: number) => String(n).padStart(2, '0');
export const dayOf = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
export function shift(day: string, count: number): string {
  const [year = 1970, month = 1, date = 1] = day.split('-').map(Number);
  return dayOf(new Date(year, month - 1, date + count));
}

/** 진료에서 받은 약 */
export function prescribed(row: {
  id: string;
  name: string;
  dosage: string;
  confirmed: boolean;
  days: number | null;
  visitId: string;
  hospitalId: string | null;
  hospitalName: string | null;
  day: string;
}): DrugItem {
  return {
    id: row.id,
    name: row.name,
    dosage: row.dosage,
    confirmed: row.confirmed,
    visitId: row.visitId,
    hospitalId: row.hospitalId,
    place: row.hospitalName ?? '병원 이름 없음',
    from: row.day,
    to: shift(row.day, (row.days ?? UNKNOWN_DAYS) - 1),
    sure: row.days !== null,
  };
}

/** 약 시간표에 넣어 지금도 먹는 약 */
export const scheduled = (row: {
  id: string;
  name: string;
  since: string;
  /** 먹는 마지막 날. 없으면 계속 먹는 약 */
  until?: string | null;
  courseId?: string | null;
}): DrugItem => ({
  id: row.id,
  name: row.name,
  dosage: '',
  confirmed: true,
  visitId: null,
  hospitalId: null,
  place: '약 시간표',
  from: row.since,
  to: row.until ?? FOREVER,
  sure: true,
  courseId: row.courseId,
});

/** 바르거나 넣는 약은 먹는 약과 다르게 봐야 해서 비교하지 않는다. */
const OUTSIDE = /연고|크림|로션|점안|안약|점비|점이|겔|패치|패취|파스|플라스타/;

/** 약 이름에서 아는 성분을 모두 찾는다. 제품 이름은 DUR 자료로 성분을 찾는다. 모르는 약이면 빈 배열 */
export function drugsOf(name: string): Drug[] {
  const text = name.replace(/\s/g, '');
  if (OUTSIDE.test(text)) return [];
  const has = (drug: Drug, from: string) =>
    [drug.name, ...(drug.aliases ?? [])].some((word) => from.includes(word));
  const found = DRUGS.filter((drug) => has(drug, text));
  const exact = found.filter((drug) => !drug.generic);
  for (const part of durNames(text)) {
    const known = DRUGS.find((drug) => !drug.generic && has(drug, part));
    const drug: Drug = known ?? { name: part, class: 'other' };
    if (!exact.some((item) => item.name === drug.name)) exact.push(drug);
  }
  if (exact.length > 0) return exact;
  if (found.length > 0) return found;
  return text.includes(CALCIUM.name) ? [CALCIUM] : [];
}

/** 같은 약인지: 성분이 하나라도 같거나, 모르는 약이면 이름이 같을 때 */
export function sameDrug(a: string, b: string): boolean {
  const names = drugsOf(b).map((drug) => drug.name);
  const mine = drugsOf(a);
  if (mine.length === 0 && names.length === 0) {
    return a.replace(/\s/g, '') === b.replace(/\s/g, '');
  }
  return mine.some((drug) => names.includes(drug.name));
}

/** 한 번에 먹는 양(mg). 여러 성분이 든 약이나 적지 않은 것은 null */
export function strengthOf(item: Pick<DrugItem, 'name' | 'dosage'>): number | null {
  if (drugsOf(item.name).length > 1) return null;
  const found = /(\d+(?:\.\d+)?)\s*(?:mg|㎎|밀리그램)/i.exec(`${item.name} ${item.dosage}`);
  return found ? Number(found[1]) : null;
}

function overlapOf(a: DrugItem, b: DrugItem) {
  const from = a.from > b.from ? a.from : b.from;
  const to = a.to < b.to ? a.to : b.to;
  return from <= to ? { from, to } : null;
}

/** 받침에 맞는 조사를 붙인다. */
function josa(word: string, withFinal: string, without: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return word + (code >= 0 && code < 11172 && code % 28 > 0 ? withFinal : without);
}
const together = (x: string, y: string) => `${josa(x, '과', '와')} ${josa(y, '을', '를')} 함께`;

type Match = Pick<Finding, 'key' | 'title' | 'risk' | 'question' | 'source'> & {
  refill?: boolean;
};

const SAME = '두 처방의 성분 비교';
const SAMPLE = '약 설명서에서 고른 예시 규칙';
const DUR_PAIR = '식약처 DUR 병용금기';
const DUR_GROUP = '식약처 DUR 효능군 중복';

function matchesOf(a: DrugItem, b: DrugItem): Match[] {
  const found: Match[] = [];
  if (OUTSIDE.test(a.name) || OUTSIDE.test(b.name)) return found;
  const banned = contraindicated(a.name, b.name);
  if (banned) {
    const [x, y] = banned.names;
    found.push({
      key: `dur:${[x, y].sort().join('+')}`,
      title: `${josa(x, '과', '와')} ${josa(y, '은', '는')} 함께 쓰지 않도록 정한 약이에요`,
      risk: `드시기 전에 의사나 약사에게 바로 확인해 주세요. 정한 이유: ${banned.reason}`,
      question: `${together(x, y)} 받았는데 어떻게 하나요?`,
      source: DUR_PAIR,
    });
  }
  const groups = sharedGroups(a.name, b.name);
  for (const x of drugsOf(a.name)) {
    for (const y of drugsOf(b.name)) {
      const names = [x.name, y.name].sort().join('+');
      if (x.name === y.name && !x.generic) {
        // 처방받은 약을 약 시간표에 넣은 것이므로 두 번 받은 것이 아니다.
        if (a.visitId === null || b.visitId === null) continue;
        const [mine, other] = [strengthOf(a), strengthOf(b)];
        if (mine !== null && other !== null && mine !== other) {
          found.push({
            key: `dose:${names}`,
            title: `${x.name}의 양이 달라요`,
            risk: `${other}mg과 ${mine}mg으로 적혀 있어요. 둘 다 드시는지, 바꿔 드시는지 확인해 보세요.`,
            question: `${josa(x.name, '은', '는')} 얼마나 먹는 게 맞나요?`,
            source: SAME,
          });
        } else if (a.hospitalId !== null && a.hospitalId === b.hospitalId) {
          found.push({
            key: `refill:${names}`,
            title: `${josa(x.name, '은', '는')} 같은 병원에서 이어서 받은 약이에요`,
            risk: '전에 받은 약이 남아 있으면 겹쳐 드시지 않게 확인해 보세요.',
            question: `전에 받은 ${josa(x.name, '이', '가')} 남았는데 어떻게 하나요?`,
            source: SAME,
            refill: true,
          });
        } else {
          found.push({
            key: `same:${names}`,
            title: `${josa(x.name, '을', '를')} 두 번 받았어요`,
            risk: '같은 성분이라 함께 드시면 양이 많아질 수 있어요.',
            question: `${josa(x.name, '을', '를')} 두 곳에서 받았는데 어떻게 먹나요?`,
            source: SAME,
          });
        }
        continue;
      }
      const group = x.class === y.class ? SAME_CLASS[x.class] : undefined;
      if (group) {
        found.push({
          key: `class:${names}`,
          title: `둘 다 ${group.label}이에요`.replace('제이에요', '제예요'),
          risk: group.risk,
          question: `${together(x.name, y.name)} 먹어도 되나요?`,
          source: groups.length > 0 ? DUR_GROUP : SAMPLE,
        });
        continue;
      }
      for (const rule of PAIRS) {
        const fits = (drug: Drug, side: string) => drug.class === side || drug.name === side;
        const first = fits(x, rule.a) && fits(y, rule.b) ? a : null;
        const second = fits(y, rule.a) && fits(x, rule.b) ? b : null;
        const subject = first ?? second;
        if (!subject) continue;
        const strength = strengthOf(subject);
        if (rule.overMg !== undefined && strength !== null && strength <= rule.overMg) continue;
        found.push({
          key: `${rule.id}:${names}`,
          title: `${together(x.name, y.name)} 드실 때 확인할 것이 있어요`,
          risk: rule.risk,
          question: `${together(x.name, y.name)} 먹어도 되나요?`,
          source: SAMPLE,
        });
      }
    }
  }
  // 같은 성분이나 계열로 이미 알린 것은 효능군으로 또 알리지 않는다.
  if (!found.some((match) => /^(same|dose|refill|class):/.test(match.key))) {
    for (const { label, names: pair } of groups) {
      const [x, y] = pair;
      const both = [x, y].sort().join('+');
      // 처방받은 약을 약 시간표에 넣은 것이거나, 같은 두 약을 더 자세한 이유로 이미 알린 것
      if (x === y || found.some((match) => match.key.endsWith(`:${both}`))) continue;
      found.push({
        key: `group:${both}`,
        title: `둘 다 ${josa(label, '이에요', '예요')}`,
        risk: '하는 일이 비슷한 약이라 함께 드시면 효과나 부작용이 커질 수 있어요.',
        question: `${together(x, y)} 먹어도 되나요?`,
        source: DUR_GROUP,
      });
    }
  }
  return found;
}

function check(pairs: [DrugItem, DrugItem][]): Finding[] {
  const found = new Map<string, Finding>();
  for (const [a, b] of pairs) {
    const overlap = overlapOf(a, b);
    for (const { refill, ...match } of matchesOf(a, b)) {
      const finding: Finding = {
        ...match,
        level: overlap && !refill ? 'check' : 'info',
        items: [a, b],
        overlap,
        sure: a.sure && b.sure,
      };
      const before = found.get(match.key);
      if (!before || rank(finding) > rank(before)) found.set(match.key, finding);
    }
  }
  return [...found.values()].sort((a, b) => rank(b) - rank(a));
}
/** 같은 내용이 여러 번 나오면 겹치는 것, 처방끼리 비교한 것을 남긴다. */
const rank = (f: Finding) =>
  (f.level === 'check' ? 4 : 0) + (f.sure ? 1 : 0) + (f.items.every((i) => i.visitId) ? 2 : 0);

const pairsOf = (items: DrugItem[]) =>
  items.flatMap((a, i) => items.slice(i + 1).map((b): [DrugItem, DrugItem] => [a, b]));

/** 고른 진료들의 약을 서로 비교한다. */
export const checkTogether = (items: DrugItem[]) => check(pairsOf(items));

/** 새 처방과 비교할 약: 진료일 앞 3개월 안에 먹었거나, 새 약과 먹는 기간이 겹치는 약 */
export function recentItems(fresh: DrugItem[], others: DrugItem[], day: string): DrugItem[] {
  const since = shift(day, -RECENT_DAYS);
  return others.filter(
    (item) =>
      (item.from <= day && item.to >= since) ||
      fresh.some((mine) => overlapOf(mine, item) !== null),
  );
}

/** 새 진료의 약을 최근 약과 비교한다. 새 진료 안의 약끼리도 본다. */
export const checkNew = (fresh: DrugItem[], recent: DrugItem[]) =>
  check([
    ...fresh.flatMap((a) => recent.map((b): [DrugItem, DrugItem] => [a, b])),
    ...pairsOf(fresh),
  ]);

/** 자료에서 찾지 못한 약의 이름 */
export const unknownNames = (items: DrugItem[]) => [
  ...new Set(items.filter((item) => drugsOf(item.name).length === 0).map((item) => item.name)),
];
