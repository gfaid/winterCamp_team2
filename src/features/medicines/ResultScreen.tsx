// 결과 안내. 위험한 것부터 보인다.
import { useRouter } from 'expo-router';

import { AppText, Block, Button, Notice, Screen, Section } from '@/ui';

import type { Checked } from './checkBag';
import { SOURCE } from './drugData';

export const NOT_CHECKED =
  '이 약은 함께 먹어도 되는지 확인하지 못했습니다. 의사나 약사에게 확인하세요.';

export function ResultScreen({ results }: { results: Checked[] }) {
  const router = useRouter();
  const problems = results.filter(({ course }) => course.status === 'needs_check');
  const unknown = results.filter(({ course }) => course.unrecognized);
  const registered = results.filter(({ course }) => course.status === 'registered');

  return (
    <Screen footer={<Button label="일정으로 가기" onPress={() => router.back()} />}>
      {problems.length > 0 ? (
        <Section flush title="⚠ 확인이 필요해요" count={problems.length}>
          {problems.map(({ course, notCompared }, i) => (
            <Block key={i}>
              <AppText variant="key">{course.name}</AppText>
              <Notice
                tone="danger"
                message={`${course.warning}\n의사나 약사에게 확인하세요.`}
              />
              <NotCompared names={notCompared} />
            </Block>
          ))}
        </Section>
      ) : null}
      {unknown.length > 0 ? (
        <Section flush title="약을 찾지 못했어요" count={unknown.length}>
          {unknown.map(({ course }, i) => (
            <Block key={i}>
              <AppText variant="key">{course.name}</AppText>
              <Notice message={NOT_CHECKED} />
            </Block>
          ))}
        </Section>
      ) : null}
      {registered.length > 0 ? (
        <Section flush title="등록됐습니다" count={registered.length}>
          {registered.map(({ course, overlapped, notCompared }, i) => (
            <Block key={i}>
              <AppText variant="key">{course.name}</AppText>
              {notCompared.length > 0 ? (
                <NotCompared names={notCompared} />
              ) : (
                <AppText>
                  {overlapped
                    ? '병용금기 자료에서는 문제를 찾지 못했어요. 모든 부작용을 알 수 있는 것은 아니에요.'
                    : '기존에 먹던 약과 기간이 겹치지 않아요.'}
                </AppText>
              )}
            </Block>
          ))}
        </Section>
      ) : null}
      <Section>
        <AppText variant="caption" tone="muted">
          {SOURCE}
        </AppText>
      </Section>
    </Screen>
  );
}

/** 기존 약이 자료에 없어 비교하지 못했을 때 */
function NotCompared({ names }: { names: string[] }) {
  if (names.length === 0) return null;
  return <Notice message={`비교하지 못한 약: ${names.join(', ')}\n${NOT_CHECKED}`} />;
}
