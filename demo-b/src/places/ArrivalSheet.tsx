import { AppText, ArtTile, Button, Notice, Row, Sheet } from '@/ui';

import type { Place } from './places';

/** 병원에 도착했을 때 뜨는 알림 창 */
export function ArrivalSheet({
  place,
  questionCount,
  starting,
  failed,
  onStart,
  onClose,
}: {
  place: Place;
  questionCount: number;
  starting: boolean;
  failed: boolean;
  onStart: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet
      title="병원에 도착하셨나요?"
      onClose={onClose}
      footer={
        <>
          <Button flex label="나중에" variant="secondary" onPress={onClose} />
          <Button flex label="진료 준비하기" loading={starting} onPress={onStart} />
        </>
      }
    >
      <Row
        inset
        left={<ArtTile name="hospital" tint="blue" />}
        title={place.name}
        caption={questionCount > 0 ? `담아 둔 질문이 ${questionCount}개 있어요` : place.address}
      />
      <AppText>진료 준비를 시작할게요. 녹음은 여쭤본 뒤에만 시작해요.</AppText>
      {failed ? (
        <Notice tone="danger" message="진료를 시작하지 못했어요. 인터넷 연결을 확인해 주세요." />
      ) : null}
    </Sheet>
  );
}
