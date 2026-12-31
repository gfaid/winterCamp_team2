import { findIngredients } from '../scan/findIngredients';

test('이름과 양을 나눈다', () => {
  expect(
    findIngredients([
      '[원료약품 및 그 분량] 1정 중',
      '유효성분: 심바스타틴 20mg',
      '주성분 : 아세트아미노펜(500 밀리그램)',
      'Simvastatin 20 mg',
      '암로디핀베실산염 6.94㎎',
    ]),
  ).toEqual([
    { name: '심바스타틴', amount: '20mg' },
    { name: '아세트아미노펜', amount: '500밀리그램' },
    { name: 'Simvastatin', amount: '20mg' },
    { name: '암로디핀베실산염', amount: '6.94㎎' },
  ]);
});

test('한 줄에 적힌 여러 성분을 모두 찾는다', () => {
  expect(findIngredients(['아세트아미노펜 500mg, 카페인무수물 65mg'])).toEqual([
    { name: '아세트아미노펜', amount: '500mg' },
    { name: '카페인무수물', amount: '65mg' },
  ]);
});

test('단위를 잘못 읽은 줄은 짐작해서 고치지 않는다', () => {
  expect(findIngredients(['유효성분: 심바스타틴 20079'])).toEqual([]);
});
