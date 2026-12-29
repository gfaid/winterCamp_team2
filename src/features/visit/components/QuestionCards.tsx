import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card, spacing } from '@/ui';

import type { BoardQuestion } from '../questionBoard';

const sourceLabel = { ai: 'AI가 정리했어요', patient: '내가 담은 질문', guardian: '가족이 담은 질문' };

type Props = {
  questions: BoardQuestion[];
  onAsked: (id: string) => void;
  onSkip: (id: string) => void;
};

export function QuestionCards({ questions, onAsked, onSkip }: Props) {
  if (questions.length === 0) {
    return <AppText tone="muted">지금은 보여 드릴 질문이 없어요.</AppText>;
  }
  return questions.map((q) => (
    <Card key={q.id}>
      <AppText variant="key">{q.text}</AppText>
      <AppText tone="muted">
        {sourceLabel[q.source]}
        {q.evidenceLabel ? ` · ${q.evidenceLabel}` : ''}
      </AppText>
      <View style={styles.row}>
        <Button
          label="물어봤어요"
          accessibilityLabel={`물어봤어요: ${q.text}`}
          variant="secondary"
          flex
          onPress={() => onAsked(q.id)}
        />
        <Button
          label="넘기기"
          accessibilityLabel={`넘기기: ${q.text}`}
          variant="secondary"
          flex
          onPress={() => onSkip(q.id)}
        />
      </View>
    </Card>
  ));
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: spacing.sm } });
