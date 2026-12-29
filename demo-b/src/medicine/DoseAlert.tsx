import { AppText, Button, Notice, Row, ArtTile, Sheet } from '@/ui';
import { errorMessage } from '@/lib/errorMessage';
import { timeText } from '@b/lib/time';

import type { Slot } from './doses';
import { useTakeDoses } from './useMedicines';

/** 약 먹을 시간 알림 창 */
export function DoseAlert({
  slot,
  onLater,
  onDone,
}: {
  slot: Slot;
  onLater: () => void;
  onDone: () => void;
}) {
  const take = useTakeDoses();
  return (
    <Sheet
      title="약 드실 시간이에요"
      onClose={onLater}
      footer={
        <>
          <Button flex label="10분 뒤 다시" variant="secondary" onPress={onLater} />
          <Button
            flex
            label="먹었어요"
            loading={take.isPending}
            onPress={() => take.mutate({ doses: slot.doses, taken: true }, { onSuccess: onDone })}
          />
        </>
      }
    >
      <AppText bold tone="primary">
        {timeText(slot.time)}
      </AppText>
      {slot.doses.map(({ medicine }) => (
        <Row
          key={medicine.id}
          inset
          left={<ArtTile name="pill" tint="sun" />}
          title={medicine.name}
          caption={medicine.memo}
        />
      ))}
      {take.isError ? <Notice tone="danger" message={errorMessage(take.error)} /> : null}
    </Sheet>
  );
}
