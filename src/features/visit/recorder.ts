/**
 * 녹음 어댑터. 라이브러리를 바꾸면 이 파일만 바꾼다.
 * expo-audio의 AudioStream이 조각 전달과 WAV 저장을 함께 한다.
 */
import { requestRecordingPermissionsAsync, setAudioModeAsync, useAudioStream } from 'expo-audio';
import { Directory, File, Paths } from 'expo-file-system';
import { useCallback, useEffect, useRef } from 'react';

import { pcmBytesInWav, SAMPLE_RATE } from './timeline';

const STALL_MS = 3000;

export class MicrophoneDeniedError extends Error {}

export const recordingFile = (visitId: string) =>
  new File(Paths.document, 'recordings', `${visitId}.wav`);

/** onChunk의 startByte는 녹음 파일 안에서 그 조각이 시작하는 위치다. */
export function useVisitRecorder(onChunk: (data: ArrayBuffer, startByte: number) => void) {
  const active = useRef<File | null>(null);
  const bytes = useRef(0);
  const writing = useRef(false);
  const lastChunkAt = useRef(0);
  const restarting = useRef(false);
  /** stop()마다 올라간다. 기다리는 동안 값이 바뀌었으면 마이크를 켜지 않는다. */
  const token = useRef(0);
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const serial = useCallback(<T,>(work: () => Promise<T>): Promise<T> => {
    const result = chain.current.then(work, work);
    chain.current = result.catch(() => undefined);
    return result;
  }, []);

  const { stream } = useAudioStream({
    sampleRate: SAMPLE_RATE,
    channels: 1,
    encoding: 'int16',
    onBuffer: (buffer) => {
      lastChunkAt.current = Date.now();
      // 파일에 쓰기 시작한 뒤의 조각만 센다. 그래야 STT 시간이 파일 시간과 맞는다.
      if (!writing.current) return;
      const startByte = bytes.current;
      bytes.current += buffer.data.byteLength;
      onChunk(buffer.data, startByte);
    },
  });

  const begin = useCallback(
    async (file: File) => {
      await stream.start();
      // 같은 경로에 다시 시작하면 이어 쓴다.
      bytes.current = file.exists ? pcmBytesInWav(file.size) : 0;
      await stream.startFileRecordingAsync({ uri: file.uri, format: 'wav' });
      lastChunkAt.current = Date.now();
      writing.current = true;
    },
    [stream],
  );

  const halt = useCallback(async () => {
    writing.current = false;
    try {
      await stream.stopFileRecordingAsync();
    } catch {
      // 스트림이 이미 끝나 파일이 닫힌 경우
    }
    stream.stop();
  }, [stream]);

  /** 녹음을 켰으면 true. 켜는 도중 stop()이 불리면 false. */
  const start = useCallback(
    async (visitId: string) => {
      if (active.current) return true;
      const mine = token.current;
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) throw new MicrophoneDeniedError();
      return serial(async () => {
        if (mine !== token.current) return false;
        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
          allowsBackgroundRecording: true,
        });
        new Directory(Paths.document, 'recordings').create({
          idempotent: true,
          intermediates: true,
        });
        const file = recordingFile(visitId);
        if (mine !== token.current) return false;
        try {
          await begin(file);
        } catch (error) {
          stream.stop();
          throw error;
        }
        if (mine !== token.current) {
          await halt();
          return false;
        }
        active.current = file;
        return true;
      });
    },
    [begin, halt, serial, stream],
  );

  const stop = useCallback(async () => {
    token.current += 1;
    await serial(async () => {
      if (!active.current) return;
      active.current = null;
      await halt();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    });
  }, [halt, serial]);

  // 전화 등으로 끊기면 스트림이 스스로 살아나지 않는다. 조각이 멈추면 다시 시작한다.
  useEffect(() => {
    const timer = setInterval(() => {
      const file = active.current;
      if (!file || restarting.current || Date.now() - lastChunkAt.current < STALL_MS) return;
      restarting.current = true;
      const mine = token.current;
      void serial(async () => {
        if (mine !== token.current) return;
        await halt();
        await begin(file);
        if (mine !== token.current) await halt();
      })
        .catch(() => undefined) // 통화 중이면 실패한다. 다음 주기에 다시 시도한다.
        .finally(() => {
          lastChunkAt.current = Date.now();
          restarting.current = false;
        });
    }, 1000);
    return () => clearInterval(timer);
  }, [begin, halt, serial]);

  return { start, stop };
}
