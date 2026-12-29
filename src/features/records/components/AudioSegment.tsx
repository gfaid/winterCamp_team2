// 요약 문장의 근거가 된 녹음 구간만 들려준다.
import { useMutation } from '@tanstack/react-query';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEffect, useRef } from 'react';

import { AppText, Button } from '@/ui';

import { createAudioUrl } from '../api/recordActions';

type PlayerProps = { url: string; startMs: number; endMs: number };

function SegmentPlayer({ url, startMs, endMs }: PlayerProps) {
  const player = useAudioPlayer(url, { updateInterval: 200 });
  const status = useAudioPlayerStatus(player);
  const started = useRef(false);

  const playFromStart = async () => {
    await player.seekTo(startMs / 1000);
    player.play();
  };

  // 불러오기가 끝나면 한 번 자동으로 재생한다.
  useEffect(() => {
    if (status.isLoaded && !started.current) {
      started.current = true;
      void playFromStart();
    }
  });

  // 구간이 끝나면 멈춘다.
  useEffect(() => {
    if (status.playing && status.currentTime >= endMs / 1000) player.pause();
  }, [status.playing, status.currentTime, endMs, player]);

  return (
    <Button
      variant="secondary"
      label={status.playing ? '잠깐 멈추기' : '다시 듣기'}
      loading={!status.isLoaded}
      onPress={() => (status.playing ? player.pause() : void playFromStart())}
    />
  );
}

export function AudioSegment({
  audioPath,
  startMs,
  endMs,
}: {
  audioPath: string;
  startMs: number;
  endMs: number;
}) {
  // 누를 때마다 새로 만드는 임시 주소라 저장해 두지 않는다.
  const load = useMutation({ mutationFn: () => createAudioUrl(audioPath) });

  if (load.data) return <SegmentPlayer url={load.data} startMs={startMs} endMs={endMs} />;
  return (
    <>
      <Button
        variant="secondary"
        label="녹음 듣기"
        loading={load.isPending}
        onPress={() => load.mutate()}
      />
      {load.error ? <AppText tone="danger">{load.error.message}</AppText> : null}
    </>
  );
}
