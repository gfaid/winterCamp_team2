import { type Href, useRouter } from 'expo-router';
import { View } from 'react-native';

import { useSession } from '@/contracts';
import { coursesKey, useCourses } from '@/features/medicines/api';
import { type Course, lastDay, periodText } from '@/features/medicines/course';
import { errorMessage } from '@/lib/errorMessage';
import { today } from '@/lib/format';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { AppText, Block, Button, ErrorState, Loading, Screen, Section } from '@/ui';
import { tabHref } from '@b/profile/profile';

import { BASE, PROBLEM, type TryCase } from './tryDrafts';

const STATUS: Record<Course['status'], string> = {
  registered: '등록',
  needs_check: '확인 필요',
  confirmed: '확인함',
  unchecked: '확인하지 못함',
};

function Done({ when }: { when: boolean }) {
  return when ? (
    <AppText bold tone="primary">
      ✓ 해 봤어요
    </AppText>
  ) : null;
}

/** 약 관리 기능을 사진 없이 차례로 눌러 확인하는 시험용 화면. 저장과 비교는 실제 기능을 그대로 쓴다. */
export function TryScreen() {
  const router = useRouter();
  const { userId } = useSession();
  const { data, error, refetch } = useCourses(userId);
  useRefreshOnFocus(coursesKey(userId));
  if (!data) {
    return error ? (
      <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
    ) : (
      <Loading />
    );
  }
  const now = today();
  const base = data.some((course) => course.name === BASE && lastDay(course) >= now);
  const apart = data.some((course) => course.name === PROBLEM && lastDay(course) < now);
  const warned = data.find((course) => course.status === 'needs_check');
  const confirmed = data.some((course) => course.status === 'confirmed');
  const problem = warned !== undefined || data.some((course) => course.warning !== '');
  const add = (kind: TryCase) => () => router.push(`/medicines/add?try=${kind}` as Href);
  const open = (href: string) => () => router.push(tabHref(href as Href));

  return (
    <Screen>
      <Section title="준비: 먹는 약 넣기">
        <AppText>{`${BASE}을 오늘부터 7일 먹는 약으로 넣어요. 다음 화면에서 "맞아요"를 눌러 주세요.`}</AppText>
        <Done when={base} />
        <Button label="먹는 약 넣기" disabled={base} onPress={add('base')} />
      </Section>

      <Section title="1. 복용 기간 비교">
        <AppText>
          {`한 달 전에 5일 먹은 ${PROBLEM}을 넣어요. 함께 먹으면 안 되는 약이지만 기간이 안 겹쳐서 경고 없이 등록돼요.`}
        </AppText>
        <Done when={apart} />
        <Button label="기간이 안 겹치는 약 넣기" disabled={!base || apart} onPress={add('apart')} />
      </Section>

      <Section title="2, 3. 함께 먹으면 안 되는 약과 경고창">
        <AppText>
          {`같은 ${PROBLEM}을 오늘부터 먹는 약으로 넣어요. 기간이 겹쳐서 경고창이 떠요.`}
        </AppText>
        <Done when={problem} />
        <Button
          label="함께 먹으면 안 되는 약 넣기"
          disabled={!base || problem}
          onPress={add('problem')}
        />
      </Section>

      <Section flush title="4. DB에 저장된 약" count={data.length}>
        {data.map((course) => (
          <Block key={course.id}>
            <View>
              <AppText bold>{course.name}</AppText>
              <AppText>{`먹는 기간: ${periodText(course)}`}</AppText>
              <AppText>{`상태: ${STATUS[course.status]}${course.unrecognized ? ', 미인식' : ''}`}</AppText>
              <AppText>{`경고: ${course.warning || '없음'}`}</AppText>
            </View>
          </Block>
        ))}
        <Block>
          <AppText variant="caption" tone="muted">
            약 저장 표(medication_courses)에서 읽은 내용이에요. 데모의 DB는 이 페이지 안에 있어서,
            로그아웃해도 남지만 페이지를 새로 열면 처음으로 돌아가요.
          </AppText>
        </Block>
      </Section>

      <Section title="5. 일정 반영과 표시">
        <AppText>넣은 약이 일정에 나오고, 함께 먹으면 안 되는 약이 겹치는 날에만 ⚠ 표시가 붙었는지 봐요.</AppText>
        <Button
          variant="secondary"
          label="달력에서 보기"
          disabled={data.length === 0}
          onPress={open('/my-calendar')}
        />
        <Button
          variant="secondary"
          label="약 일정에서 보기"
          disabled={data.length === 0}
          onPress={open('/my-medicines?view=courses')}
        />
      </Section>

      <Section title={'6. "확인"으로 바꾸기'}>
        <AppText>
          {`약 정보에서 ["확인"으로 바꾸기]를 눌러요. 돌아오면 4번의 상태가 "확인함"이 되고 일정의 ⚠ 표시가 사라져요.`}
        </AppText>
        <Done when={confirmed} />
        <Button
          label="확인이 필요한 약 열기"
          disabled={!warned}
          onPress={() => warned && router.push(`/medicines/${warned.id}` as Href)}
        />
      </Section>
    </Screen>
  );
}
