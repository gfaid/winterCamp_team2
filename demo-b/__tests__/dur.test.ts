/** 식약처 DUR 자료로 제품 이름을 알아보고, 병용금기와 효능군 중복을 찾는다. */
import { contraindicated, durNames } from '../src/prescriptions/dur';
import { checkTogether, type DrugItem, drugsOf, unknownNames } from '../src/prescriptions/safety';

const item = (id: string, name: string, over: Partial<DrugItem> = {}): DrugItem => ({
  id,
  name,
  dosage: '',
  confirmed: true,
  visitId: id,
  hospitalId: id,
  place: '병원',
  from: '2026-12-01',
  to: '2026-12-30',
  sure: true,
  ...over,
});
const sources = (a: string, b: string) =>
  checkTogether([item('1', a), item('2', b)]).map((finding) => finding.source);

test('제품 이름에서 성분을 찾는다', () => {
  expect(durNames('노바스크정 5mg')).toEqual(['암로디핀']);
  expect(durNames('노바스크')).toEqual(['암로디핀']);
  expect(drugsOf('아토젯정').map((drug) => drug.name)).toEqual(['아토르바스타틴', '에제티미브']);
  expect(unknownNames([item('1', '감기약')])).toEqual(['감기약']);
});

test('병용금기를 고시된 이유와 함께 알린다', () => {
  const [finding] = checkTogether([item('1', '심바스타틴'), item('2', '클래리트로마이신정')]);
  expect(finding).toMatchObject({ level: 'check', source: '식약처 DUR 병용금기' });
  expect(finding?.risk).toContain('횡문근융해');
  expect(contraindicated('비아그라정', '니트로글리세린')).not.toBeNull();
  expect(contraindicated('심바스타틴', '아세트아미노펜')).toBeNull();
});

test('먹는 기간이 겹치지 않으면 참고로만 보여 준다', () => {
  const [finding] = checkTogether([
    item('1', '심바스타틴', { from: '2026-10-01', to: '2026-10-07' }),
    item('2', '클래리트로마이신'),
  ]);
  expect(finding?.level).toBe('info');
});

test('효능군 중복은 한 번만 알린다', () => {
  expect(sources('알프라졸람', '디아제팜')).toEqual(['식약처 DUR 효능군 중복']);
  expect(sources('나프록센', '세레콕시브')).toEqual(['식약처 DUR 효능군 중복']);
  expect(sources('나프록센', '케토롤락')).toEqual(['식약처 DUR 병용금기']);
  expect(sources('노바스크정', '암로디핀')).toEqual(['두 처방의 성분 비교']);
});

test('바르는 약은 먹는 약처럼 비교하지 않는다', () => {
  expect(sources('이부프로펜 연고', '나프록센')).toEqual([]);
  expect(unknownNames([item('1', '이부프로펜 연고')])).toHaveLength(1);
});
