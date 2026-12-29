import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { fetchTimeline, fetchTimelineOwner } from '../api/timeline';
import type { TimelineFilters } from '../model/filters';

export function useTimeline(patientId: string | null, filters: TimelineFilters, limit: number) {
  const owner = useQuery({
    queryKey: ['timelineOwner', patientId],
    queryFn: () => fetchTimelineOwner(patientId ?? ''),
    enabled: patientId !== null,
  });
  const list = useQuery({
    queryKey: ['timeline', patientId, filters, limit],
    queryFn: () => fetchTimeline(patientId ?? '', filters, limit),
    enabled: patientId !== null,
    placeholderData: keepPreviousData, // "더 보기"를 눌러도 목록이 사라지지 않게
  });
  return { owner, list };
}
