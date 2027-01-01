// 약 상세. 확인이 필요한 이유를 보고, 확인했으면 본인이 "확인"으로 바꾼다.
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useSession } from '@/contracts';
import { errorMessage } from '@/lib/errorMessage';
import { formatDate } from '@/lib/format';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import {
  AppText,
  ConfirmButton,
  EmptyState,
  ErrorState,
  Loading,
  Notice,
  Row,
  Screen,
  Section,
} from '@/ui';

import { confirmCourse, coursesKey, useCourses } from './api';
import { courseMark, dangerPeriods, type Existing, overlaps, periodText } from './course';
import { NOT_CHECKED } from './ResultScreen';

type Props = { courseId: string; /** 약 일정 말고 다른 곳에 적힌 약 */ others?: Existing[] };

export function DetailScreen({ courseId, others: elsewhere = [] }: Props) {
  const { userId } = useSession();
  const client = useQueryClient();
  const courses = useCourses(userId);
  useRefreshOnFocus(coursesKey(userId));
  const confirm = useMutation({
    networkMode: 'always',
    mutationFn: () => confirmCourse(courseId),
    onSuccess: () => client.invalidateQueries({ queryKey: coursesKey(userId) }),
  });

  if (!courses.data) {
    return courses.error ? (
      <ErrorState message={errorMessage(courses.error)} onRetry={() => void courses.refetch()} />
    ) : (
      <Loading />
    );
  }
  const course = courses.data.find(({ id }) => id === courseId);
  if (!course) return <EmptyState title="약을 찾을 수 없어요" />;

  const others = courses.data.filter((other) => other.id !== courseId && overlaps(course, other));
  const elsewhereNow = elsewhere.filter((other) => overlaps(course, other));
  const mark = courseMark(course);
  const confirmed = course.status === 'confirmed';

  return (
    <Screen>
      <Section title={course.name}>
        {mark ? <AppText bold>{mark}</AppText> : null}
        {confirmed ? (
          <AppText bold tone="primary">
            ✓ 확인함
          </AppText>
        ) : null}
        <AppText>{`먹는 기간: ${periodText(course)}`}</AppText>
        <AppText>{`복용 일수: ${course.days}일`}</AppText>
        {course.ingredient ? <AppText>{`성분명: ${course.ingredient}`}</AppText> : null}
        {course.unrecognized ? (
          <AppText tone="muted">자료에서 찾지 못한 약이에요 (미인식).</AppText>
        ) : null}
      </Section>

      {course.warning ? (
        <Section title={confirmed ? '확인 전에 나온 경고' : '확인이 필요한 이유'}>
          <Notice tone={confirmed ? 'soft' : 'danger'} message={course.warning} />
          {dangerPeriods(course, [...others, ...elsewhereNow]).map(({ id, name, from, to }) => (
            <AppText key={id}>
              {`함께 먹는 기간 (${name}): ${formatDate(from)} ~ ${formatDate(to)}`}
            </AppText>
          ))}
        </Section>
      ) : null}

      {mark ? (
        <Section>
          <Notice
            message={course.status === 'needs_check' ? '의사나 약사에게 확인하세요.' : NOT_CHECKED}
          />
          {confirm.error ? <Notice tone="danger" message={errorMessage(confirm.error)} /> : null}
          <ConfirmButton
            label={'"확인"으로 바꾸기'}
            question="의사나 약사에게 먹어도 된다고 확인하셨나요? 바꾸면 일정의 표시가 사라지고, 되돌릴 수 없어요."
            confirmLabel="네, 확인했어요"
            loading={confirm.isPending}
            onConfirm={() => confirm.mutate()}
          />
        </Section>
      ) : null}

      <Section flush title="기간이 겹치는 약" count={others.length + elsewhereNow.length}>
        {others.map((other) => (
          <Row
            key={other.id}
            title={other.name}
            badge={courseMark(other)}
            caption={periodText(other)}
          />
        ))}
        {elsewhereNow.map((other) => (
          <Row
            key={other.id}
            title={other.name}
            caption={[periodText(other), other.place].filter(Boolean).join(' · ')}
          />
        ))}
      </Section>
    </Screen>
  );
}
