// 약 추가: 촬영 → 내용 확인 → 결과 안내. 약 정보는 화면 주소에 넣지 않고 여기서만 들고 있는다.
import { useState } from 'react';

import { CaptureScreen } from './CaptureScreen';
import type { Checked } from './checkBag';
import { type Draft, EMPTY_DRAFT } from './course';
import { canReadBag, REVIEW_NOTE } from './readBag';
import { ResultScreen } from './ResultScreen';
import { ReviewScreen } from './ReviewScreen';

/** @param initial 데모에서 사진 없이 바로 확인할 예시 */
export function AddScreen({ initial, doneLabel }: { initial?: Draft; doneLabel?: string }) {
  const [draft, setDraft] = useState<Draft | null>(initial ?? (canReadBag ? null : EMPTY_DRAFT));
  const [results, setResults] = useState<Checked[] | null>(null);
  if (results) return <ResultScreen results={results} doneLabel={doneLabel} />;
  if (draft) {
    const note = draft === EMPTY_DRAFT ? undefined : REVIEW_NOTE;
    return <ReviewScreen initial={draft} note={note} onChecked={setResults} />;
  }
  return <CaptureScreen onRead={setDraft} onTypeInstead={() => setDraft(EMPTY_DRAFT)} />;
}
