// 바꿔 쓰는 파일이 원래 파일과 같은 이름과 모양을 내보내는지 확인한다.
// 모양은 npm run typecheck가, 화면이 쓰는 이름이 빠지지 않았는지는 아래 시험이 본다.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import type * as Api from '@/features/medicines/api';
import type * as OldReadBag from '@/features/medicines/readBag';
import type * as OldMedicines from '@b/medicine/useMedicines';

import * as courses from '../courses';
import * as readBag from '../readBag';
import * as medicines from '../useMedicines';

const sameApi: typeof Api = courses;
const sameReadBag: Omit<typeof OldReadBag, 'readsPhoto'> = readBag;
const sameMedicines: {
  [Name in keyof typeof OldMedicines]: (typeof OldMedicines)[Name] extends (
    ...args: infer Args
  ) => unknown
    ? (...args: Args) => unknown
    : unknown;
} = medicines;

test('원래 파일이 내보내는 것을 모두 내보낸다', () => {
  const names = (file: string) =>
    [
      ...readFileSync(path.join(__dirname, '../../..', file), 'utf8').matchAll(
        /^export (?:const|async function|function) (\w+)/gm,
      ),
    ].map(([, name]) => name);
  expect(Object.keys(sameApi)).toEqual(
    expect.arrayContaining(names('src/features/medicines/api.ts')),
  );
  expect(Object.keys(sameMedicines)).toEqual(
    expect.arrayContaining(names('demo-b/src/medicine/useMedicines.ts')),
  );
  expect(sameReadBag.canReadBag).toBe(true);
});

test('바꿔 쓰는 원래 파일이 그 자리에 있다', () => {
  const config = readFileSync(path.join(__dirname, '../../metro.config.js'), 'utf8');
  const paths = [...config.matchAll(/'((?:src|demo-b)\/[\w/.-]+\.tsx?)'/g)].map(
    ([, file]) => file!,
  );
  expect(paths.length).toBeGreaterThan(8);
  for (const file of paths.filter((name) => name !== 'demo-b/ui/index.ts')) {
    expect([file, existsSync(path.join(__dirname, '../../..', file))]).toEqual([file, true]);
  }
});
