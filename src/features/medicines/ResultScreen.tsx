// 결과 안내. 위험한 것부터 보인다.
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { AppText, Block, Button, Notice, Screen, Section } from '@/ui';

import type { Checked } from './checkBag';
import { type Existing, periodText } from './course';
import { SOURCE } from './drugData';
import { WarningPopup } from './WarningPopup';

export const NOT_CHECKED =
  '이 약은 함께 먹어도 되는지 확인하지 못했습니다. 의사나 약사에게 확인하세요.';

const describe = (other: Existing) =>
  `• ${other.name}${other.place ? ` (${other.place})` : ''}: ${periodText(other)}`;

/** 기존 약을 기간이 겹쳐 비교한 것, 비교하지 못한 것, 안 겹치는 것으로 나눈다. 없는 묶음은 뺀다. */
function groupByPeriod(
  unrecognized: boolean,
  together: Existing[],
  apart: Existing[],
  notCompared: string[],
) {
  const failed = (other: Existing) => unrecognized || notCompared.includes(other.name);
  const groups: [string, Existing[]][] = [
    ['기간이 겹쳐서 비교한 약', together.filter((other) => !failed(other))],
    ['기간이 겹치지만 비교하지 못한 약', together.filter(failed)],
    ['기간이 안 겹쳐서 비교하지 않은 약', apart],
  ];
  return groups.filter(([, others]) => others.length > 0);
}

type Props = { results: Checked[]; doneLabel?: string };

export function ResultScreen({ results, doneLabel = '일정으로 가기' }: Props) {
  const router = useRouter();
  const [warned, setWarned] = useState(false);
  const problems = results.filter(({ course }) => course.status === 'needs_check');
  const unknown = results.filter(({ course }) => course.unrecognized);
  const registered = results.filter(({ course }) => course.status === 'registered');

  const screen = (
    <Screen footer={<Button label={doneLabel} onPress={() => router.back()} />}>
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
          {registered.map(({ course, together, notCompared }, i) => (
            <Block key={i}>
              <AppText variant="key">{course.name}</AppText>
              {notCompared.length > 0 ? (
                <NotCompared names={notCompared} />
              ) : (
                <AppText>
                  {together.length > 0
                    ? '병용금기 자료에서는 문제를 찾지 못했어요. 모든 부작용을 알 수 있는 것은 아니에요.'
                    : '기존에 먹던 약과 기간이 겹치지 않아요.'}
                </AppText>
              )}
            </Block>
          ))}
        </Section>
      ) : null}
      <Section flush title="먹는 기간 비교">
        {results.map(({ course, together, apart, notCompared }, i) => (
          <Block key={i}>
            <AppText bold>{`${course.name}: ${periodText(course)}`}</AppText>
            {together.length + apart.length === 0 ? (
              <AppText>아직 비교할 약이 없어요.</AppText>
            ) : null}
            {groupByPeriod(course.unrecognized, together, apart, notCompared).map(
              ([title, others]) => (
                <AppText key={title}>{[title, ...others.map(describe)].join('\n')}</AppText>
              ),
            )}
          </Block>
        ))}
      </Section>
      <Section>
        <AppText variant="caption" tone="muted">
          {SOURCE}
        </AppText>
      </Section>
    </Screen>
  );
  return (
    <WarningPopup
      warnings={warned ? [] : problems.map(({ course }) => course)}
      onClose={() => setWarned(true)}
    >
      {screen}
    </WarningPopup>
  );
}

/** 기존 약이 자료에 없어 비교하지 못했을 때 */
function NotCompared({ names }: { names: string[] }) {
  if (names.length === 0) return null;
  return <Notice message={`비교하지 못한 약: ${names.join(', ')}\n${NOT_CHECKED}`} />;
}
