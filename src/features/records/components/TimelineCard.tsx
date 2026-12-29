// 타임라인의 진료 한 건
import { Pressable } from 'react-native';

import { AppText, Card } from '@/ui';

import type { TimelineItem } from '../api/timeline';
import { formatDate } from '../model/format';

const STATUS_TEXT: Record<string, string> = {
  processing: '내용을 정리하고 있어요',
  failed: '정리하지 못했어요. 눌러서 다시 시도해 주세요.',
};

export function TimelineCard({ item, onPress }: { item: TimelineItem; onPress: () => void }) {
  const place = [item.hospitalName, item.department].filter(Boolean).join(' · ');
  const summary = STATUS_TEXT[item.status] ?? item.firstSentence ?? '요약이 없어요';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${formatDate(item.date)}, ${place}, ${summary}`}
      accessibilityHint="누르면 진료 요약을 열어요"
      onPress={onPress}
    >
      <Card>
        <AppText bold>{formatDate(item.date)}</AppText>
        {place ? <AppText tone="muted">{place}</AppText> : null}
        <AppText variant="key">{summary}</AppText>
      </Card>
    </Pressable>
  );
}
