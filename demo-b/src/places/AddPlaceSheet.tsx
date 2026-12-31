import { useState } from 'react';

import { errorMessage } from '@/lib/errorMessage';
import { AppText, Button, Field, Notice, Sheet } from '@/ui';

import { nearMe, type Point } from './geo';
import { PlaceMap } from './map/PlaceMap';
import { useMyLocation } from './location';
import type { Place } from './places';
import { usePlaceMutations } from './usePlaces';

/** 목록에 없는 병원을 직접 적는다. 자리는 지도를 눌러 고른다. */
export function AddPlaceSheet({
  name: first,
  places,
  onAdded,
  onClose,
}: {
  name: string;
  places: Place[];
  onAdded: (hospitalId: string) => void;
  onClose: () => void;
}) {
  const { save } = usePlaceMutations();
  const [name, setName] = useState(first);
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [spot, setSpot] = useState<Point | null>(null);
  const { me } = useMyLocation();
  const [fit] = useState(() => nearMe(me, places));
  const ready = name.trim() !== '' && spot !== null;

  return (
    <Sheet
      title="병원 직접 추가"
      onClose={onClose}
      footer={
        <>
          <Button flex label="취소" variant="secondary" onPress={onClose} />
          <Button
            flex
            label="추가"
            disabled={!ready}
            loading={save.isPending}
            onPress={() =>
              save.mutate(
                { name: name.trim(), address: address.trim(), phone: phone.trim(), ...spot! },
                { onSuccess: onAdded },
              )
            }
          />
        </>
      }
    >
      {save.error ? <Notice tone="danger" message={errorMessage(save.error)} /> : null}
      <Field label="병원 이름" value={name} maxLength={100} onChangeText={setName} />
      <AppText bold>병원 자리</AppText>
      <AppText tone={spot ? 'primary' : 'muted'} accessibilityLiveRegion="polite">
        {spot
          ? '자리를 골랐어요. 다시 누르면 바꿀 수 있어요.'
          : '지도에서 병원 자리를 눌러 주세요.'}
      </AppText>
      <PlaceMap
        label="병원 자리를 고르는 지도"
        places={places}
        fit={fit}
        me={me}
        picked={spot}
        onPick={setSpot}
        height={260}
      />
      <Button label="지금 있는 곳으로" icon="pin" variant="secondary" onPress={() => setSpot(me)} />
      <Field
        label="전화번호 (안 적어도 돼요)"
        value={phone}
        maxLength={20}
        keyboardType="phone-pad"
        onChangeText={setPhone}
      />
      <Field
        label="주소 (안 적어도 돼요)"
        value={address}
        maxLength={200}
        onChangeText={setAddress}
      />
    </Sheet>
  );
}
