// 약 추가: 촬영 → 내용 확인 → 결과 안내. 약 정보는 화면 주소에 넣지 않고 여기서만 들고 있는다.
import { useState } from 'react';

import { CaptureScreen } from './CaptureScreen';
import type { Checked } from './checkBag';
import { type Draft, EMPTY_DRAFT, type Existing } from './course';
import { canReadBag, REVIEW_NOTE } from './readBag';
import { ResultScreen } from './ResultScreen';
import { ReviewScreen } from './ReviewScreen';

type Props = {
  /** 데모에서 사진 없이 바로 확인할 예시 */
  initial?: Draft;
  doneLabel?: string;
  /** 약 일정 말고 다른 곳에 적힌 기존 약 */
  fetchOthers?: () => Promise<Existing[]>;
  /** 이미 찍어 둔 사진도 고를 수 있는지 */
  canPick?: boolean;
};

export function AddScreen({ initial, doneLabel, fetchOthers, canPick }: Props) {
  const [draft, setDraft] = useState<Draft | null>(initial ?? (canReadBag ? null : EMPTY_DRAFT));
  const [results, setResults] = useState<Checked[] | null>(null);
  if (results) return <ResultScreen results={results} doneLabel={doneLabel} />;
  if (draft) {
    const note = draft === EMPTY_DRAFT ? undefined : REVIEW_NOTE;
    return (
      <ReviewScreen
        initial={draft}
        note={note}
        fetchOthers={fetchOthers}
        onChecked={setResults}
      />
    );
  }
  return (
    <CaptureScreen
      onRead={setDraft}
      onTypeInstead={() => setDraft(EMPTY_DRAFT)}
      canPick={canPick}
    />
  );
}
