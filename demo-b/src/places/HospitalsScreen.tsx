import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { errorMessage } from '@/lib/errorMessage';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import {
  AppText,
  ArtTile,
  Button,
  Chips,
  colors,
  EmptyState,
  ErrorState,
  Loading,
  Notice,
  Row,
  Screen,
  SearchField,
  Section,
  shadow,
} from '@/ui';

import { AddPlaceSheet } from './AddPlaceSheet';
import { distanceM, nearMe, wayText } from './geo';
import { useKakao } from './kakao';
import { PlaceMap } from './map/PlaceMap';
import { MyLocation } from './MyLocation';
import { useMyLocation } from './location';
import { CATEGORIES, type Category, findPlaces, kakaoQuery, type Place } from './places';
import { placesKey, useKakaoPlaces, usePlaces } from './usePlaces';

const CATEGORY_OPTIONS = CATEGORIES.map((value) => ({ value, label: value }));

function PlaceRow({ place, onPress }: { place: Place; onPress: () => void }) {
  const { me } = useMyLocation();
  const what =
    place.kind === 'pharmacy' ? '약국' : place.departments.join(', ') || place.address || '병원';
  return (
    <Row
      left={
        <ArtTile
          name={place.kind === 'pharmacy' ? 'pill' : 'hospital'}
          tint={place.kind === 'pharmacy' ? 'mint' : 'blue'}
        />
      }
      title={place.name}
      badge={place.mine ? '내 병원' : undefined}
      caption={`${what} · ${wayText(distanceM(me, place))}`}
      onPress={onPress}
    />
  );
}

const NEAR_COUNT = 6;

/** 병원 탭. 지도와 목록이 같은 곳을 보인다. */
export function HospitalsScreen() {
  const router = useRouter();
  useRefreshOnFocus(placesKey);
  const { data, error, refetch } = usePlaces();
  const kakao = useKakao();
  const { me, real } = useMyLocation();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<Category>('모두');
  const [selected, setSelected] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const local = useMemo(
    () => findPlaces(data?.shown ?? [], category, search, me),
    [data, category, search, me],
  );
  // 실제 위치를 알면 찾는 말이 없어도 가까운 병원과 약국을 보여 준다.
  const query = kakaoQuery(category, search) ?? (real ? '' : null);
  const remote = useKakaoPlaces(category === '내 병원' ? null : query, data?.known ?? [], me);
  const pins = useMemo(() => [...local, ...remote.found], [local, remote.found]);
  // 멀리 있는 결과까지 다 담으면 핀이 겹치므로 가까운 곳에 맞춘다.
  const fit = useMemo(
    () => nearMe(me, [...local, ...remote.found.slice(0, NEAR_COUNT)]),
    [me, local, remote.found],
  );
  const chosen = pins.find((place) => place.key === selected);

  const open = (place: Pick<Place, 'key'>) =>
    router.push({ pathname: '/hospitals/[placeId]', params: { placeId: place.key } });

  if (!data) {
    return (
      <Screen>
        {error ? (
          <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
        ) : (
          <Loading />
        )}
      </Screen>
    );
  }

  const mine = local.filter((place) => place.mine);
  const others = local.filter((place) => !place.mine);
  const rows = (places: Place[]) =>
    places.map((place) => <PlaceRow key={place.key} place={place} onPress={() => open(place)} />);

  const samples =
    others.length > 0 ? (
      <Section
        flush
        title={
          real
            ? '예시로 넣어 둔 곳'
            : search.trim() || category !== '모두'
              ? '찾은 곳'
              : '주변 병원과 약국'
        }
        count={others.length}
      >
        {rows(others)}
      </Section>
    ) : null;

  return (
    <>
      <Screen>
        <View style={styles.line}>
          <SearchField label="병원이나 약국 이름" value={search} onChangeText={setSearch} />
        </View>
        <Chips
          label="종류"
          options={CATEGORY_OPTIONS}
          value={category}
          onChange={(value) => setCategory(value)}
        />
        {kakao === 'failed' ? (
          <Notice message="카카오맵을 열지 못해 그린 지도로 보여 드려요." />
        ) : null}
        <View>
          <PlaceMap
            label="병원과 약국 지도"
            places={pins}
            fit={fit}
            me={me}
            selected={selected}
            onSelect={setSelected}
          />
          {chosen ? (
            <View accessibilityLiveRegion="polite" style={styles.chosen}>
              {rows([chosen])}
            </View>
          ) : null}
        </View>
        <MyLocation />
        {mine.length > 0 ? (
          <Section flush title="내 병원" count={mine.length}>
            {rows(mine)}
          </Section>
        ) : null}
        {real ? null : samples}
        {remote.found.length > 0 ? (
          <Section
            flush
            title={query === '' ? '내 주변 병원과 약국' : '카카오맵에서 찾은 곳'}
            count={remote.found.length}
          >
            {rows(remote.found)}
          </Section>
        ) : null}
        {real ? samples : null}
        {remote.searching ? <Loading message="카카오맵에서 찾고 있어요" /> : null}
        {remote.failed ? (
          <Notice tone="danger" message="카카오맵에서 찾지 못했어요. 잠시 후 다시 해 주세요." />
        ) : null}
        {pins.length === 0 && !remote.searching ? (
          <Section>
            {category === '내 병원' && !search.trim() ? (
              <EmptyState
                title="등록한 병원이 없어요"
                message="자주 가는 병원을 눌러 내 병원으로 등록해 주세요."
              />
            ) : (
              <EmptyState title="찾는 곳이 없어요" message="다른 이름으로 찾아 보세요." />
            )}
          </Section>
        ) : null}
        <Button
          label="목록에 없는 병원 추가"
          icon="plus"
          variant="outline"
          onPress={() => setAdding(true)}
        />
        <AppText variant="caption" tone="muted" style={styles.center}>
          {kakao === 'ready'
            ? `주소가 가상시인 곳${real ? '은' : '과 내 위치는'} 예시예요. 찾는 말은 카카오맵으로 보내요.`
            : `병원과 약국${real ? '은' : ', 내 위치는 모두'} 예시예요.`}
        </AppText>
      </Screen>
      {adding ? (
        <AddPlaceSheet
          name={search.trim()}
          places={data.shown}
          onClose={() => setAdding(false)}
          onAdded={(id) => {
            setAdding(false);
            open({ key: `h-${id}` });
          }}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row' },
  chosen: {
    position: 'absolute',
    left: 10,
    right: 10,
    // 지도 아래의 축척과 kakao 로고를 가리지 않는다.
    bottom: 34,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  center: { textAlign: 'center' },
});
