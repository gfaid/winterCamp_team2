// 약 일정 (첫 화면). 약마다 먹는 기간을 보인다.
import { useRouter } from 'expo-router';

import { useSession } from '@/contracts';
import { errorMessage } from '@/lib/errorMessage';
import { daysUntil, formatDate, today } from '@/lib/format';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { Button, EmptyState, ErrorState, Loading, Notice, Row, Screen, Section } from '@/ui';

import { coursesKey, useCourses } from './api';
import { type Course, lastDay } from './course';

function CourseRow({ course, past }: { course: Course; past?: boolean }) {
  const end = lastDay(course);
  const left = daysUntil(end);
  const status = past ? '끝남' : left === 0 ? '오늘까지' : `${left}일 남음`;
  return (
    <Row
      title={course.name}
      badge="확인 전"
      over={`${formatDate(course.dispensedOn)} ~ ${formatDate(end)}`}
      caption={[status, course.ingredient].filter(Boolean).join(' · ')}
    />
  );
}

export function ScheduleScreen() {
  const { userId } = useSession();
  const router = useRouter();
  const courses = useCourses(userId);
  useRefreshOnFocus(coursesKey(userId));

  const now = today();
  const current = courses.data?.filter((course) => lastDay(course) >= now) ?? [];
  const past = courses.data?.filter((course) => lastDay(course) < now) ?? [];

  return (
    <Screen footer={<Button label="약 추가" onPress={() => router.push('/medicines/add')} />}>
      {courses.error ? (
        <ErrorState
          message={errorMessage(courses.error)}
          onRetry={() => void courses.refetch()}
        />
      ) : !courses.data ? (
        <Loading />
      ) : courses.data.length === 0 ? (
        <EmptyState title="아직 넣은 약이 없어요" message="약봉투를 보고 약을 넣어 주세요." />
      ) : (
        <>
          <Section>
            <Notice message="함께 먹어도 되는지는 아직 확인하지 않았어요. 의사나 약사에게 확인하세요." />
          </Section>
          <Section flush title="먹는 약" count={current.length}>
            {current.map((course) => (
              <CourseRow key={course.id} course={course} />
            ))}
          </Section>
          {past.length > 0 ? (
            <Section flush title="기간이 지난 약" count={past.length}>
              {past.map((course) => (
                <CourseRow key={course.id} course={course} past />
              ))}
            </Section>
          ) : null}
        </>
      )}
    </Screen>
  );
}
