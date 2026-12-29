// 진료 녹음 전체 듣기. 본인은 대화 글을 눌러 그 자리부터 들을 수 있다.
import { useMutation, useQuery } from '@tanstack/react-query';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { createAudioUrl } from '@/features/records/api/recordActions';
import { errorMessage, unwrap } from '@/lib/errorMessage';
import { supabase } from '@/lib/supabase';
import {
  AppText,
  Button,
  colors,
  ErrorState,
  Icon,
  Loading,
  MIN_TOUCH_HEIGHT,
  Pill,
  Section,
  shadow,
} from '@/ui';

const SKIP = 10;
const SPEEDS = [1, 0.8, 1.3];
const SPEAKERS: Record<string, string> = { doctor: '의사', patient: '나' };

const clockText = (seconds: number) => {
  const total = Math.max(0, Math.floor(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

function useLines(visitId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['recordingLines', visitId],
    enabled,
    queryFn: () =>
      unwrap(
        supabase
          .from('transcript_segments')
          .select('seq, speaker, text, start_ms, end_ms')
          .eq('visit_id', visitId)
          .order('seq'),
      ),
  });
}

function Player({ url, visitId, isOwner }: { url: string; visitId: string; isOwner: boolean }) {
  const player = useAudioPlayer(url, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);
  const [width, setWidth] = useState(0);
  const [speed, setSpeed] = useState(SPEEDS[0]!);
  const [open, setOpen] = useState(false);
  const lines = useLines(visitId, isOwner && open);

  const length = Number.isFinite(status.duration) ? status.duration : 0;
  const move = (seconds: number) =>
    void player.seekTo(Math.min(Math.max(0, seconds), length || seconds));
  const toggle = () => {
    if (status.playing) return player.pause();
    if (length > 0 && status.currentTime >= length - 0.2) move(0);
    player.play();
  };
  const changeSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]!;
    player.setPlaybackRate(next);
    setSpeed(next);
  };
  if (!status.isLoaded) return <Loading message="녹음을 불러오고 있어요" />;
  const ms = status.currentTime * 1000;
  return (
    <>
      <Pressable
        accessibilityRole="progressbar"
        accessibilityLabel={`${clockText(length)} 가운데 ${clockText(status.currentTime)}`}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        onPress={(event) => width > 0 && move((event.nativeEvent.locationX / width) * length)}
        style={styles.track}
      >
        <View style={[styles.bar, styles.noTouch]}>
          <View
            style={[
              styles.done,
              { width: `${length ? Math.min(100, (status.currentTime / length) * 100) : 0}%` },
            ]}
          />
        </View>
      </Pressable>
      <View style={styles.times}>
        <AppText variant="caption" tone="muted" style={styles.number}>
          {clockText(status.currentTime)}
        </AppText>
        <AppText variant="caption" tone="muted" style={styles.number}>
          {clockText(length)}
        </AppText>
      </View>
      <View style={styles.controls}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${SKIP}초 앞으로 돌아가기`}
          onPress={() => move(status.currentTime - SKIP)}
          style={styles.skip}
        >
          <Icon name="rewind" size={28} />
          <AppText variant="caption" bold>
            {SKIP}초
          </AppText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={status.playing ? '잠깐 멈추기' : '재생'}
          onPress={toggle}
          style={({ pressed }) => [styles.play, pressed && styles.playPressed]}
        >
          <Icon name={status.playing ? 'pause' : 'play'} size={34} color={colors.onPrimary} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${SKIP}초 건너뛰기`}
          onPress={() => move(status.currentTime + SKIP)}
          style={styles.skip}
        >
          <Icon name="forward" size={28} />
          <AppText variant="caption" bold>
            {SKIP}초
          </AppText>
        </Pressable>
      </View>
      <View style={styles.tools}>
        <Pill
          label={`빠르기 ${speed}배`}
          accessibilityLabel={`빠르기 ${speed}배, 누르면 바뀌어요`}
          onPress={changeSpeed}
        />
        {isOwner ? (
          <Pill
            variant="neutral"
            label={open ? '대화 글 접기' : '대화 글 보기'}
            expanded={open}
            onPress={() => setOpen(!open)}
          />
        ) : null}
      </View>
      {open && lines.isPending ? <Loading /> : null}
      {open && lines.error ? (
        <ErrorState message={errorMessage(lines.error)} onRetry={() => void lines.refetch()} />
      ) : null}
      {open && lines.data ? (
        <View>
          {lines.data.length === 0 ? <AppText>받아쓴 대화가 없어요.</AppText> : null}
          {lines.data.map((line, i) => {
            const on =
              ms >= line.start_ms && ms < (lines.data[i + 1]?.start_ms ?? line.end_ms + 1000);
            return (
              <Pressable
                key={line.seq}
                accessibilityRole="button"
                accessibilityHint="누르면 여기부터 들려줘요"
                aria-current={on}
                onPress={() => {
                  move(line.start_ms / 1000);
                  player.play();
                }}
                style={[styles.lineRow, on && styles.lineOn]}
              >
                <AppText variant="caption" bold tone={on ? 'primary' : 'muted'}>
                  {on ? '▶ ' : ''}
                  {SPEAKERS[line.speaker] ?? '말한 사람 모름'} · {clockText(line.start_ms / 1000)}
                </AppText>
                <AppText bold={on}>{line.text}</AppText>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </>
  );
}

export function RecordingPlayer({
  audioPath,
  visitId,
  isOwner,
}: {
  audioPath: string;
  visitId: string;
  isOwner: boolean;
}) {
  // 누를 때마다 새로 만드는 임시 주소라 저장해 두지 않는다.
  const load = useMutation({ mutationFn: () => createAudioUrl(audioPath) });
  return (
    <Section title="진료 녹음" aside="30일 동안 들을 수 있어요">
      {load.data ? (
        <Player url={load.data} visitId={visitId} isOwner={isOwner} />
      ) : (
        <Button
          label="녹음 전체 듣기"
          icon="play"
          variant="secondary"
          loading={load.isPending}
          onPress={() => load.mutate()}
        />
      )}
      {load.error ? <AppText tone="danger">{load.error.message}</AppText> : null}
    </Section>
  );
}

const styles = StyleSheet.create({
  track: { minHeight: 32, justifyContent: 'center' },
  bar: { height: 12, borderRadius: 6, backgroundColor: colors.primarySoft, overflow: 'hidden' },
  noTouch: { pointerEvents: 'none' },
  done: { height: '100%', borderRadius: 6, backgroundColor: colors.primary },
  times: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -12 },
  number: { fontVariant: ['tabular-nums'] },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 28 },
  skip: { width: 64, minHeight: MIN_TOUCH_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  play: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    ...shadow.button,
  },
  playPressed: { backgroundColor: colors.primaryPressed },
  tools: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  lineRow: {
    minHeight: MIN_TOUCH_HEIGHT,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
  },
  lineOn: { backgroundColor: colors.primarySoft },
});
