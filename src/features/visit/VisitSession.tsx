/** 동의 → 진료 중 → 마무리. visit 값에 따라 화면이 바뀐다. */
import { useKeepAwake } from 'expo-keep-awake';
import { Stack, useRouter } from 'expo-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';

import { dismissQuestion } from '@/contracts';
import { supabase } from '@/lib/supabase';
import {
  AppText,
  Block,
  Button,
  Card,
  ChoiceGroup,
  colors,
  Field,
  Icon,
  MIN_TOUCH_HEIGHT,
  Notice,
  Pill,
  Screen,
  Section,
  spacing,
} from '@/ui';

import { QuestionCards } from './components/QuestionCards';
import { finishVisit } from './finish';
import type { BoardQuestion } from './questionBoard';
import { useLiveVisit } from './useLiveVisit';

export type Visit = {
  id: string;
  patient_id: string;
  status: string;
  consent: string;
  started_at: string | null;
  manual_note: string;
};

type Props = { visit: Visit; onChanged: () => Promise<unknown> };

const KEEP_OR_DROP = [
  { value: 'keep' as const, label: '다음에 물어볼게요' },
  { value: 'drop' as const, label: '지울게요' },
];

function KeepScreenOn() {
  useKeepAwake();
  return null;
}

function useElapsed(since: string | null) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = since ? Math.max(0, Math.floor((now - Date.parse(since)) / 1000)) : 0;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
}

/** 녹음 중임을 항상 위에 보여 준다. */
function RecordingBar({
  started,
  elapsed,
  children,
}: {
  /** 마이크가 켜진 것을 확인했는지 */
  started: boolean;
  elapsed: string;
  children?: ReactNode;
}) {
  return (
    <View style={styles.bar}>
      {started ? <View style={styles.dot} /> : null}
      <AppText bold accessibilityLiveRegion="polite">
        {started ? '녹음 중' : '녹음을 준비하고 있어요'}
      </AppText>
      <AppText style={styles.elapsed}>{started ? elapsed : ''}</AppText>
      {children}
    </View>
  );
}

export function VisitSession({ visit, onChanged }: Props) {
  const router = useRouter();
  // 끄기를 눌렀으면 저장에 실패해도 다시 켜지 않는다.
  const [revoked, setRevoked] = useState(false);
  const granted = visit.consent === 'granted' && visit.status === 'in_progress' && !revoked;
  const live = useLiveVisit(visit.id, visit.patient_id, granted);
  const { startRecording, stopRecording } = live;
  const elapsed = useElapsed(visit.started_at);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** 진료 끝내기를 누른 순간 남아 있던 질문. 진료 중이면 null */
  const [remaining, setRemaining] = useState<BoardQuestion[] | null>(null);
  const [dropped, setDropped] = useState<string[]>([]);
  const [note, setNote] = useState(visit.manual_note);
  const [showText, setShowText] = useState(false);
  const startWhenGranted = useRef(false);

  const recordingOn = live.recording === 'on' || live.recording === 'starting';

  // 방금 "허락받았어요"를 누른 경우에만 바로 시작한다. 다시 들어온 화면에서는 버튼을 눌러야 한다.
  useEffect(() => {
    if (!granted || !startWhenGranted.current) return;
    startWhenGranted.current = false;
    void startRecording();
  }, [granted, startRecording]);

  useEffect(() => {
    if (!recordingOn) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [recordingOn]);

  const run = async (work: () => Promise<void>, message: string) => {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch {
      setError(message);
    } finally {
      setBusy(false);
    }
  };

  const update = async (values: {
    status?: string;
    consent?: string;
    consent_at?: string;
    started_at?: string;
  }) => {
    const { error: failed } = await supabase.from('visits').update(values).eq('id', visit.id);
    if (failed) throw failed;
    await onChanged();
  };

  const answerConsent = (yes: boolean) =>
    run(async () => {
      startWhenGranted.current = yes;
      const now = new Date().toISOString();
      await update({
        status: 'in_progress',
        consent: yes ? 'granted' : 'declined',
        consent_at: now,
        started_at: now,
      });
    }, '저장하지 못했어요. 인터넷 연결을 확인해 주세요.');

  const turnOff = () =>
    run(async () => {
      setRevoked(true);
      await stopRecording();
      await update({ consent: 'declined', consent_at: new Date().toISOString() });
    }, '녹음은 껐지만 저장하지 못했어요. 다시 눌러 주세요.');

  // 이때 이미 진료실을 나온다. 녹음과 음성 인식을 멈추고, 남은 질문은 더 늘리지 않는다.
  const endVisit = () => {
    setRemaining([...live.board.visible, ...live.board.waiting]);
    setDropped([]);
    void run(async () => {
      await stopRecording();
    }, '녹음을 마치지 못했어요. 다시 눌러 주세요.');
  };

  const finish = () =>
    run(async () => {
      if (!(await stopRecording())) throw new Error('segments not saved');
      await Promise.all(dropped.map((id) => dismissQuestion(id)));
      await finishVisit({
        visitId: visit.id,
        patientId: visit.patient_id,
        manualNote: note.trim(),
      });
      router.replace({ pathname: '/records/[visitId]', params: { visitId: visit.id } });
    }, '진료를 마치지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.');

  // 메모는 쓰는 동안 저장한다. 화면을 벗어나도 남아야 한다.
  useEffect(() => {
    if (note === visit.manual_note) return;
    const timer = setTimeout(() => {
      void supabase.from('visits').update({ manual_note: note }).eq('id', visit.id).then();
    }, 800);
    return () => clearTimeout(timer);
  }, [note, visit.id, visit.manual_note]);

  const errorNotice = error ? <Notice tone="danger" message={error} /> : null;
  const options = (
    <Stack.Screen options={{ headerBackVisible: !recordingOn, gestureEnabled: !recordingOn }} />
  );

  if (visit.consent === 'unknown') {
    return (
      <Screen
        footer={
          <>
            <Button label="허락받았어요" loading={busy} onPress={() => void answerConsent(true)} />
            <Button
              label="녹음 없이 할게요"
              variant="secondary"
              disabled={busy}
              onPress={() => void answerConsent(false)}
            />
          </>
        }
      >
        <Section title="진료실에서 이렇게 여쭤보세요">
          <Card tone="soft">
            <AppText variant="key">선생님, 진료 내용을 기억하려고 녹음해도 될까요?</AppText>
          </Card>
          <AppText variant="caption" tone="muted">
            · 녹음은 30일 뒤 자동으로 지워져요.{'\n'}· 요약과 대화 글은 직접 지울 때까지 보관해요.
            {'\n'}· 안 된다고 하셔도 질문과 메모는 쓸 수 있어요.
          </AppText>
          {errorNotice}
        </Section>
      </Screen>
    );
  }

  if (remaining) {
    return (
      <Screen
        footer={
          <>
            <Button label="진료 마치기" loading={busy} onPress={() => void finish()} />
            <Button
              label="진료로 돌아가기"
              variant="secondary"
              disabled={busy}
              onPress={() => setRemaining(null)}
            />
          </>
        }
      >
        {options}
        <Section flush>
          <View style={styles.intro}>
            {granted ? (
              <AppText bold accessibilityLiveRegion="polite">
                {recordingOn ? '녹음을 마치고 있어요' : '녹음을 마쳤어요'}
              </AppText>
            ) : null}
            <AppText variant="bodyLarge">
              {remaining.length > 0
                ? '못 물어본 질문이에요. 남길 것을 골라 주세요.'
                : '못 물어본 질문은 없어요.'}
            </AppText>
            {errorNotice}
          </View>
          {remaining.map((q) => {
            const keep = !dropped.includes(q.id);
            return (
              <Block key={q.id}>
                <AppText variant="key">{q.text}</AppText>
                <ChoiceGroup
                  hideLabel
                  label={q.text}
                  options={KEEP_OR_DROP}
                  value={keep ? 'keep' : 'drop'}
                  onChange={(value) =>
                    setDropped((d) => [
                      ...d.filter((id) => id !== q.id),
                      ...(value === 'drop' ? [q.id] : []),
                    ])
                  }
                />
              </Block>
            );
          })}
        </Section>
      </Screen>
    );
  }

  const reconnecting = recordingOn && live.sttStatus === 'reconnecting';
  return (
    <Screen
      header={
        recordingOn ? (
          <RecordingBar started={live.recording === 'on'} elapsed={elapsed}>
            <Pill
              variant="neutral"
              label="녹음 끄기"
              disabled={busy}
              onPress={() => void turnOff()}
            />
          </RecordingBar>
        ) : undefined
      }
      footer={<Button label="진료 끝내기" onPress={endVisit} />}
    >
      {options}
      {recordingOn ? <KeepScreenOn /> : null}
      {!recordingOn || reconnecting || error ? (
        <Section>
          {recordingOn ? null : <AppText bold>지금은 녹음하고 있지 않아요.</AppText>}
          {live.recording === 'denied' ? (
            <Notice message="마이크를 사용할 수 없어요. 휴대폰 설정에서 허용해 주세요. 질문은 계속 볼 수 있어요." />
          ) : null}
          {live.recording === 'error' ? (
            <Notice tone="danger" message="녹음을 시작하지 못했어요." />
          ) : null}
          {reconnecting ? (
            <Notice message="글로 옮기는 연결이 끊겼어요. 녹음은 계속하고 있어요." />
          ) : null}
          {errorNotice}
          {granted && !recordingOn ? (
            <>
              <Button label="녹음 시작" variant="outline" onPress={() => void startRecording()} />
              <Button
                label="녹음 끄기"
                variant="danger"
                disabled={busy}
                onPress={() => void turnOff()}
              />
            </>
          ) : null}
        </Section>
      ) : null}
      {granted ? (
        <Section flush>
          <Pressable
            accessibilityRole="button"
            aria-expanded={showText}
            onPress={() => setShowText((v) => !v)}
            style={styles.toggle}
          >
            <AppText style={styles.fill}>{showText ? '대화 글 닫기' : '대화 글 보기'}</AppText>
            <Icon name={showText ? 'up' : 'down'} size={20} color={colors.icon} />
          </Pressable>
          {showText ? (
            <Block soft>
              <AppText>{live.transcript.join('\n') || '아직 옮긴 글이 없어요.'}</AppText>
            </Block>
          ) : null}
        </Section>
      ) : null}

      <QuestionCards questions={live.board.visible} onAsked={live.asked} onSkip={live.skip} />

      <Section>
        {revoked && visit.consent === 'granted' ? (
          <Button
            label="녹음 끄기 저장"
            variant="danger"
            disabled={busy}
            onPress={() => void turnOff()}
          />
        ) : null}
        {visit.consent === 'declined' ? (
          <Field
            label="진료 메모"
            placeholder="기억해 둘 말씀을 적어 주세요"
            multiline
            value={note}
            onChangeText={setNote}
          />
        ) : null}
        <AppText tone="muted">
          숨쉬기 힘들거나 정신이 흐려지는 등 급한 증상은 바로 병원에 알리거나 119에 연락하세요.
        </AppText>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bar: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.danger },
  elapsed: { flex: 1, fontVariant: ['tabular-nums'] },
  intro: { paddingHorizontal: spacing.lg, paddingTop: 6, paddingBottom: spacing.lg, gap: 12 },
  toggle: {
    minHeight: MIN_TOUCH_HEIGHT,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
  },
});
