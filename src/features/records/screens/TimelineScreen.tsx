// 기록 타임라인. patientId가 없으면 내 기록, 있으면 그 사람의 기록을 보인다.
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { useSession } from '@/contracts';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { AppText, Block, Button, EmptyState, ErrorState, Loading, Row, Screen, Section } from '@/ui';

import { TimelineCard } from '../components/TimelineCard';
import { TimelineFilterPanel } from '../components/TimelineFilterPanel';
import { useTimeline } from '../hooks/useTimeline';
import { NO_FILTERS, type TimelineFilters } from '../model/filters';

const PAGE_SIZE = 20;

export function TimelineScreen({ patientId }: { patientId?: string }) {
  const { userId } = useSession();
  const router = useRouter();
  const [filters, setFilters] = useState<TimelineFilters>(NO_FILTERS);
  const [limit, setLimit] = useState(PAGE_SIZE);

  const target = patientId ?? userId;
  const { owner, list } = useTimeline(target, filters, limit);
  const isOther = target !== userId;
  // 탭 화면은 계속 살아 있으므로, 돌아올 때마다 새 기록을 확인한다.
  useRefreshOnFocus(['timeline', target]);
  const filtered = filters.search.trim() || filters.hospitalId || filters.period !== 'all';

  const change = (next: TimelineFilters) => {
    setFilters(next);
    setLimit(PAGE_SIZE);
  };

  return (
    <Screen
      header={
        isOther ? (
          <AppText variant="title">
            {owner.data?.name ? `${owner.data.name}님의 기록` : '가족의 기록'}
          </AppText>
        ) : undefined
      }
    >
      {isOther ? null : (
        <Section flush>
          <Row
            title="약 일정"
            caption="먹는 약과 기간을 봐요"
            onPress={() => router.push('/medicines')}
          />
        </Section>
      )}

      <TimelineFilterPanel
        key={filters.search}
        filters={filters}
        hospitals={owner.data?.hospitals ?? []}
        onChange={change}
      />

      {list.error ? (
        <ErrorState message={list.error.message} onRetry={() => void list.refetch()} />
      ) : !list.data ? (
        <Loading />
      ) : list.data.length === 0 ? (
        filtered ? (
          <>
            <EmptyState title="찾는 기록이 없어요" message="다른 말로 찾아 보세요." />
            <Section>
              <Button variant="secondary" label="조건 지우기" onPress={() => change(NO_FILTERS)} />
            </Section>
          </>
        ) : (
          <EmptyState
            title="아직 기록이 없어요"
            message={isOther ? '볼 수 있는 기록이 없어요.' : '진료를 받으면 여기에 쌓여요.'}
          />
        )
      ) : (
        <Section flush>
          {list.data.map((item) => (
            <TimelineCard
              key={item.visitId}
              item={item}
              onPress={() => router.push(`/records/${item.visitId}`)}
            />
          ))}
          {list.data.length === limit ? (
            <Block>
              <Button
                variant="secondary"
                label="더 보기"
                onPress={() => setLimit(limit + PAGE_SIZE)}
              />
            </Block>
          ) : null}
        </Section>
      )}

      {__DEV__ && !isOther ? (
        <Section>
          <Button
            variant="outline"
            label="약 글자 읽기 시험 (개발용)"
            onPress={() => router.push('/records/scan-test')}
          />
        </Section>
      ) : null}
    </Screen>
  );
}
