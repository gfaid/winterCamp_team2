import { findDrug, findProblem } from '../drugData';

const drug = (name: string, ingredient = '') => findDrug({ name, ingredient });

test('제품 이름이나 성분명으로 약을 찾는다', async () => {
  expect(await drug('타이레놀정500밀리그람')).not.toBeNull();
  expect(await drug('모르는제품', '심바스타틴')).not.toBeNull();
  expect(await drug('예시약')).toBeNull();
});

test('바르는 약은 찾은 것으로 보지 않는다', async () => {
  expect(await drug('이부프로펜연고', '이부프로펜')).toBeNull();
});

test('병용금기를 순서와 상관없이, 성분명만 알아도 찾는다', async () => {
  const a = (await drug('심바스타틴정'))!;
  const b = (await drug('모르는제품', '클래리트로마이신'))!;
  expect(await findProblem(a, b)).toContain('횡문근융해');
  expect(await findProblem(b, a)).toContain('횡문근융해');
  expect(await findProblem(a, (await drug('암로디핀정'))!)).toBeNull();
});
