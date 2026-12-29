import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Block, colors, Mascot, Pill, Section } from '@/ui';

import type { BoardQuestion } from '../questionBoard';

const sourceLabel = {
  ai: 'AI가 정리했어요',
  patient: '내가 담은 질문',
  guardian: '가족이 담은 질문',
};

type Props = {
  questions: BoardQuestion[];
  onAsked: (id: string) => void;
  onSkip: (id: string) => void;
};

export function QuestionCards({ questions, onAsked, onSkip }: Props) {
  return (
    <Section
      flush
      title="지금 물어볼 질문"
      aside={questions.length > 0 ? '물어봤으면 체크' : undefined}
    >
      {questions.length === 0 ? (
        <Block>
          <Mascot pose="listen" />
          <AppText tone="muted">지금은 보여 드릴 질문이 없어요.</AppText>
        </Block>
      ) : null}
      {questions.map((q) => (
        <Block key={q.id} soft={q.source === 'ai'}>
          <Pressable
            role="checkbox"
            aria-checked={false}
            accessibilityLabel={`물어봤어요: ${q.text}`}
            onPress={() => onAsked(q.id)}
            style={styles.row}
          >
            <View style={styles.box} />
            <View style={styles.text}>
              <AppText variant="key">{q.text}</AppText>
              <AppText variant="caption" tone="muted">
                {sourceLabel[q.source]}
                {q.evidenceLabel ? ` · ${q.evidenceLabel}` : ''}
              </AppText>
            </View>
          </Pressable>
          <View style={styles.skip}>
            <Pill
              label="넘기기"
              accessibilityLabel={`넘기기: ${q.text}`}
              onPress={() => onSkip(q.id)}
            />
          </View>
        </Block>
      ))}
    </Section>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 14 },
  box: {
    width: 28,
    height: 28,
    marginTop: 3,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: colors.controlBorder,
    backgroundColor: colors.surface,
  },
  text: { flex: 1, gap: 4 },
  skip: { alignItems: 'flex-end', marginVertical: -8 },
});
