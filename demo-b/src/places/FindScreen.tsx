import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { errorMessage, unwrap } from '@/lib/errorMessage';
import { supabase } from '@/lib/supabase';
import {
  AppText,
  ArtTile,
  EmptyState,
  ErrorState,
  Loading,
  Row,
  Screen,
  SearchField,
  Section,
  Segments,
} from '@/ui';
import { demoDb } from '@b/lib/db';

type Kind = 'all' | 'hospital' | 'pharmacy';
const KINDS: { value: Kind; label: string }[] = [
  { value: 'all', label: '모두' },
  { value: 'hospital', label: '병원' },
  { value: 'pharmacy', label: '약국' },
];

function usePlaces() {
  return useQuery({
    queryKey: ['places'],
    queryFn: async () => {
      const [hospitals, pharmacies] = await Promise.all([
        unwrap(supabase.from('hospitals').select('id, name, address, phone').order('name')),
        unwrap(demoDb.from('pharmacies').select('id, name, address, phone').order('name')),
      ]);
      return [
        ...hospitals.map((place) => ({ ...place, kind: 'hospital' as const })),
        ...pharmacies.map((place) => ({ ...place, kind: 'pharmacy' as const })),
      ];
    },
  });
}

/** 병원과 약국을 이름이나 주소로 찾는다. 지도와 길 찾기는 병원 탭에서 다룬다. */
export function FindScreen() {
  const { data, error, refetch } = usePlaces();
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState<Kind>('all');
  const words = search.trim().split(/\s+/).filter(Boolean);
  const found = data?.filter(
    (place) =>
      (kind === 'all' || place.kind === kind) &&
      words.every((word) => `${place.name} ${place.address}`.includes(word)),
  );
  return (
    <Screen>
      <View style={styles.line}>
        <SearchField label="이름이나 주소" value={search} onChangeText={setSearch} />
      </View>
      <Segments label="종류" options={KINDS} value={kind} onChange={setKind} />
      {!found && error ? (
        <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
      ) : !found ? (
        <Loading />
      ) : found.length === 0 ? (
        <Section>
          <EmptyState title="찾는 곳이 없어요" message="다른 이름으로 찾아 보세요." />
        </Section>
      ) : (
        <Section flush title="찾은 곳" count={found.length}>
          {found.map((place) => (
            <Row
              key={place.id}
              left={
                <ArtTile
                  name={place.kind === 'hospital' ? 'hospital' : 'pill'}
                  tint={place.kind === 'hospital' ? 'blue' : 'mint'}
                />
              }
              title={place.name}
              badge={place.kind === 'hospital' ? '병원' : '약국'}
              caption={place.address}
            >
              <AppText variant="caption" tone="muted">
                {place.phone}
              </AppText>
            </Row>
          ))}
        </Section>
      )}
      <AppText variant="caption" tone="muted" style={styles.center}>
        모두 가상의 병원과 약국이에요.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row' },
  center: { textAlign: 'center' },
});
