// 약 추가: 촬영 → 내용 확인. 읽은 내용은 화면 주소에 넣지 않고 여기서만 들고 있는다.
import { useState } from 'react';

import { CaptureScreen } from './CaptureScreen';
import { type Draft, EMPTY_DRAFT } from './course';
import { canReadBag } from './readBag';
import { ReviewScreen } from './ReviewScreen';

const SAMPLE_NOTE = '사진을 읽은 결과가 아니라 시험용 예시예요. 실제 약으로 쓰지 마세요.';

export function AddScreen() {
  const [draft, setDraft] = useState<Draft | null>(canReadBag ? null : EMPTY_DRAFT);
  if (!draft) {
    return <CaptureScreen onRead={setDraft} onTypeInstead={() => setDraft(EMPTY_DRAFT)} />;
  }
  return <ReviewScreen initial={draft} note={draft === EMPTY_DRAFT ? undefined : SAMPLE_NOTE} />;
}
