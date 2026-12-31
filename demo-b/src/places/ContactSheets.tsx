import { AppText, Button, Notice, Sheet } from '@/ui';

import { distanceM, wayText } from './geo';
import { directionsUrl } from './kakao';
import { LinkButton } from './LinkButton';
import { useMyLocation } from './location';
import type { Place } from './places';

type Props = { place: Place; onClose: () => void };

const Close = ({ onClose }: { onClose: () => void }) => (
  <Button flex label="닫기" variant="outline" onPress={onClose} />
);

export function CallSheet({ place, onClose }: Props) {
  return (
    <Sheet
      title={`${place.name}에 전화하기`}
      onClose={onClose}
      footer={<Close onClose={onClose} />}
    >
      <AppText variant="key">{place.phone || '전화번호가 없어요'}</AppText>
      {place.sample ? (
        <Notice message="예시로 적어 둔 번호라 전화가 걸리지 않아요." />
      ) : place.phone ? (
        <LinkButton label="전화 걸기" icon="phone" href={`tel:${place.phone}`} />
      ) : null}
    </Sheet>
  );
}

export function DirectionsSheet({ place, onClose }: Props) {
  const { me, real } = useMyLocation();
  const meters = distanceM(me, place);
  return (
    <Sheet title={`${place.name} 가는 길`} onClose={onClose} footer={<Close onClose={onClose} />}>
      <AppText variant="key">{wayText(meters)}</AppText>
      <AppText tone="muted">직선거리로 어림했어요. 자세한 길은 카카오맵에서 볼 수 있어요.</AppText>
      <LinkButton label="걸어서 가는 길" icon="route" href={directionsUrl(place, 'walk', me)} />
      <LinkButton
        label="버스·지하철로 가는 길"
        icon="route"
        href={directionsUrl(place, 'traffic', me)}
      />
      <LinkButton label="차로 가는 길" icon="route" href={directionsUrl(place, 'car', me)} />
      {place.sample ? (
        <Notice
          message={`${real ? '도착지가' : '출발지와 도착지가'} 예시라, 카카오맵에는 그 자리의 실제 길이 보여요.`}
        />
      ) : null}
    </Sheet>
  );
}
