import { useMutation } from '@tanstack/react-query';
import { StyleSheet, View } from 'react-native';

import { useSession } from '@/contracts';
import { addQuestion } from '@/features/records/api/recordActions';
import { queryClient } from '@/lib/queryClient';
import { AppText, Button, Card } from '@/ui';
import { shortDay } from '@b/lib/time';

import { DUR_DATE } from './dur';
import type { DrugItem, Finding } from './safety';

const dateText = (day: string) => day.split('-').map(Number).join('. ');

const sourceText = (item: DrugItem) =>
  item.visitId
    ? `• ${item.name}, ${shortDay(item.from)} ${item.place}${item.confirmed ? '' : ' (확인 안 됨)'}`
    : `• ${item.name}, 약 시간표에 있음`;

function overlapText({ overlap, sure, items }: Finding): string {
  if (!overlap) return '드시는 기간은 겹치지 않아요.';
  const unsure = sure ? '' : ' 며칠 치인지 적지 않은 약이 있어 넉넉히 잡았어요.';
  if (items.some((item) => item.visitId === null) && overlap.to > '9000') {
    return '지금 함께 드시고 있어요.';
  }
  const range =
    overlap.from === overlap.to
      ? shortDay(overlap.from)
      : `${shortDay(overlap.from)}부터 ${shortDay(overlap.to)}까지`;
  return `드시는 기간이 ${range} 겹쳐요.${unsure}`;
}

function AskButton({ patientId, text }: { patientId: string; text: string }) {
  const { userId } = useSession();
  const save = useMutation({
    mutationFn: () => addQuestion({ patientId, userId: userId!, text }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['questions'] });
      void queryClient.invalidateQueries({ queryKey: ['home'] });
    },
  });
  if (save.isSuccess) {
    return <AppText accessibilityLiveRegion="polite">✓ 물어볼 질문에 담았어요.</AppText>;
  }
  return (
    <>
      <Button
        variant="outline"
        label="물어볼 질문으로 담기"
        accessibilityLabel={`물어볼 질문으로 담기: ${text}`}
        loading={save.isPending}
        onPress={() => save.mutate()}
      />
      {save.error ? <AppText tone="danger">{save.error.message}</AppText> : null}
    </>
  );
}

export function FindingList({
  findings,
  unknown,
  patientId,
}: {
  findings: Finding[];
  unknown: string[];
  patientId: string;
}) {
  const need = findings.filter((finding) => finding.level === 'check').length;
  return (
    <View style={styles.list}>
      <AppText variant="key" accessibilityLiveRegion="polite">
        {need > 0 ? `확인할 것이 ${need}개 있어요` : '함께 확인할 것을 찾지 못했어요'}
      </AppText>
      {need === 0 ? (
        <AppText>
          비교한 자료에 걸린 것이 없다는 뜻이에요. 안전하다는 뜻은 아니니 약사에게 한 번 더 확인해
          보세요.
        </AppText>
      ) : null}
      {findings.map((finding) => (
        <Card key={finding.key} tone={finding.level === 'check' ? 'warning' : 'default'}>
          <View style={styles.texts}>
            <AppText variant="caption" bold tone={finding.level === 'check' ? 'warning' : 'muted'}>
              {finding.level === 'check' ? '⚠ 확인이 필요해요' : '참고'}
            </AppText>
            <AppText bold variant="bodyLarge">
              {finding.title}
            </AppText>
            <AppText>{finding.risk}</AppText>
            <AppText variant="caption" tone="muted">
              근거: {finding.source}
            </AppText>
          </View>
          <View>
            {finding.items.map((item) => (
              <AppText key={item.id} variant="caption">
                {sourceText(item)}
              </AppText>
            ))}
            <AppText variant="caption">{overlapText(finding)}</AppText>
          </View>
          {finding.level === 'check' ? (
            <AskButton patientId={patientId} text={finding.question} />
          ) : null}
        </Card>
      ))}
      {unknown.length > 0 ? (
        <Card>
          <AppText bold>확인할 수 없는 약: {unknown.join(', ')}</AppText>
          <AppText>이름을 알 수 없어 비교하지 못했어요. 약사에게 함께 보여 주세요.</AppText>
        </Card>
      ) : null}
      <AppText variant="caption" tone="muted">
        드시던 약을 혼자 끊거나 줄이지 말고 의사나 약사에게 확인해 보세요. 식약처 DUR의 병용금기와
        효능군 중복 자료({dateText(DUR_DATE)}), 몇 가지 예시 규칙으로 비교해요. 나이, 임신, 용량
        주의는 보지 않아요. 출처: 한국의약품안전관리원(공공데이터포털)
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({ list: { gap: 14 }, texts: { gap: 4 } });
