import type { DrugDirectory } from '@/core/types';

/**
 * 의약품 DB가 생기면 이 어댑터만 바꾼다. 지금은 대조하지 않으므로 모두 not_checked다.
 * 바꾼 뒤에는 첫 대조와 정정 뒤 재대조가 그대로 이 함수를 부른다.
 */
export const directory: DrugDirectory = {
  check: (names) => Promise.resolve(names.map(() => 'not_checked')),
};
