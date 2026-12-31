// 식약처 DUR 병용금기 자료에서 약을 찾고 비교한다. 자료가 앱 안에 있어 약 이름을 밖으로 보내지 않는다.
// 실시간 자료(API)로 바꾸려면 이 파일만 바꾼다. 못 찾은 것(null)과 연결 실패(예외)를 꼭 구분한다.
import type { CourseInput } from './course';
import { contraindicated, DUR_DATE, durNames } from './dur';

export const SOURCE = `식약처 DUR 병용금기 자료(${DUR_DATE} 기준)와 비교했어요. 실시간 자료는 아니에요. 출처: 한국의약품안전관리원, 공공데이터포털`;

/** 자료에서 찾은 약. 성분을 알아낸 글(약 이름, 성분명)이 들어 있다. */
export type Drug = string[];

/** 바르거나 넣는 약은 먹는 약과 다르게 봐야 해서 비교하지 않고 약사에게 묻게 한다. */
const OUTSIDE = /연고|크림|로션|점안|안약|점비|점이|겔|패치|패취|파스|플라스타/;

/** 약 이름과 성분명으로 자료의 약을 찾는다. 둘 다 모르면 null */
export async function findDrug({
  name,
  ingredient,
}: Pick<CourseInput, 'name' | 'ingredient'>): Promise<Drug | null> {
  if (OUTSIDE.test(name)) return null;
  const known = [name, ingredient].filter((text) => durNames(text).length > 0);
  return known.length > 0 ? known : null;
}

/** 두 약이 병용금기면 고시된 이유. 아니면 null */
export async function findProblem(a: Drug, b: Drug): Promise<string | null> {
  for (const x of a) {
    for (const y of b) {
      const found = contraindicated(x, y);
      if (!found) continue;
      const [one, other] = found.names;
      const reason = found.reason ? ` 이유: ${found.reason}` : '';
      return `함께 먹지 않도록 정해진 성분이에요 (${one}, ${other}).${reason}`;
    }
  }
  return null;
}
