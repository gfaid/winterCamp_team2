// 앱이 쓰는 구현을 한곳에서 고른다. 모델이나 저장소를 바꿀 때는 여기만 고친다.
import type { FlowDeps } from '@/core/flow';

import { analyzer } from './analyzer';
import { directory } from './directory';
import { scanner } from './scanner';
import { store } from './store';

export const deps: FlowDeps = { scanner, analyzer, directory, store };
export { store };
export { visits } from './visits';
