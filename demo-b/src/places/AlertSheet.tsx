import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { RadiusStepper } from '@/features/visit/arrival/RadiusStepper';
import { errorMessage } from '@/lib/errorMessage';
import { AppText, Button, Notice, Sheet, SwitchRow } from '@/ui';

import { arrive, forgetArrival } from './arrival';
import { around, between, distanceM, type Point, walkStart } from './geo';
import { PlaceMap } from './map/PlaceMap';
import { useMyLocation } from './location';
import type { Place } from './places';
import { usePlaceMutations } from './usePlaces';

const WALK_MS = 3600;
const STEP_MS = 60;
/** 지도에 보일 범위. 거리를 조금씩 바꿀 때 원이 커지는 것이 보이도록 두 단계만 둔다. */
const fitMeters = (radiusM: number) => (radiusM <= 250 ? 250 : 480);

/** 데모의 점이 병원 쪽으로 걸어가다가 알림 거리 안에 들어오면 알린다. */
function useWalk(place: Place, me: Point, onEnter: () => void) {
  const [at, setAt] = useState<Point | null>(null);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  const enter = useRef(onEnter);
  useEffect(() => {
    enter.current = onEnter;
  });
  useEffect(() => () => clearInterval(timer.current), []);

  const start = (radiusM: number) => {
    const from = walkStart(place, radiusM, me);
    const began = Date.now();
    clearInterval(timer.current);
    setAt(from);
    timer.current = setInterval(() => {
      const next = between(from, place, Math.min(1, (Date.now() - began) / WALK_MS));
      setAt(next);
      if (distanceM(next, place) > radiusM) return;
      clearInterval(timer.current);
      enter.current();
    }, STEP_MS);
  };
  const reset = () => {
    clearInterval(timer.current);
    setAt(null);
  };
  return { at, start, reset };
}

/** 도착 알림을 켜고, 알림 거리를 정하고, 시뮬레이션으로 확인한다. */
export function AlertSheet({
  place,
  hospitalId,
  mine,
  onArrive,
  onClose,
}: {
  place: Place;
  hospitalId: string;
  mine: NonNullable<Place['mine']>;
  onArrive: () => void;
  onClose: () => void;
}) {
  const { change } = usePlaceMutations();
  const { radiusM, alertEnabled } = mine;
  const { lat, lng } = place;
  /** 3시간 안에 이미 알려서 알림을 건너뛰었다. */
  const [skipped, setSkipped] = useState(false);
  const { me } = useMyLocation();
  const walk = useWalk(place, me, () => {
    void arrive(hospitalId).then((result) => {
      if (result === 'alert') onArrive();
      else setSkipped(true);
    });
  });
  const walking = walk.at !== null && !skipped;

  const simulate = () => {
    setSkipped(false);
    walk.start(radiusM);
  };
  const update = (next: Partial<typeof mine>) => {
    setSkipped(false);
    walk.reset();
    change.mutate({ id: hospitalId, radiusM, alertEnabled, ...next });
  };

  const pins = useMemo(() => [place], [place]);
  const circle = useMemo(
    () => (alertEnabled ? { lat, lng, radiusM } : null),
    [alertEnabled, lat, lng, radiusM],
  );
  const shown = fitMeters(radiusM);
  const fit = useMemo(() => around({ lat, lng }, shown), [lat, lng, shown]);

  return (
    <Sheet
      title={`${place.name} 도착 알림`}
      onClose={onClose}
      footer={<Button flex label="닫기" variant="outline" onPress={onClose} />}
    >
      <PlaceMap
        label={`${place.name}의 알림 범위`}
        places={pins}
        selected={place.key}
        fit={fit}
        me={walk.at ?? me}
        circle={circle}
        height={230}
        hideNames
      />
      <View style={styles.wide}>
        <SwitchRow
          label="도착하면 알려 주기"
          caption="휴대폰 앱에서 주황색 원 안에 들어올 때"
          value={alertEnabled}
          disabled={change.isPending || walking}
          onChange={(value) => update({ alertEnabled: value })}
        />
      </View>
      {change.error ? <Notice tone="danger" message={errorMessage(change.error)} /> : null}
      {alertEnabled ? (
        <>
          <RadiusStepper
            value={radiusM}
            disabled={change.isPending || walking}
            onChange={(value) => update({ radiusM: value })}
          />
          <Button
            label={walking ? '병원으로 가고 있어요' : '도착 시뮬레이션'}
            icon="pin"
            variant="secondary"
            disabled={walking}
            onPress={simulate}
          />
          {skipped ? (
            <>
              <AppText accessibilityLiveRegion="polite">
                3시간 안에 이미 알려 드려서 다시 알리지 않았어요.
              </AppText>
              <Button
                label="그래도 다시 보기"
                variant="outline"
                onPress={() => void forgetArrival(hospitalId).then(simulate)}
              />
            </>
          ) : null}
        </>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  // SwitchRow의 안쪽 여백만큼 넓혀 다른 줄과 맞춘다.
  wide: { marginHorizontal: -20 },
});
