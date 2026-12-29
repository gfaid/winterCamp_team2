/** 진료 중: 담아 둔 질문, (허락한 경우) 녹음·STT·AI 질문을 묶는다. */
import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useRef, useState } from 'react';

import { dismissQuestion, markQuestionAsked } from '@/contracts';
import { callFunction } from '@/lib/callFunction';
import { supabase } from '@/lib/supabase';

import { addQuestions, type Board, createAskScheduler, emptyBoard, resolveQuestion } from './questionBoard';
import { MicrophoneDeniedError, useVisitRecorder } from './recorder';
import { createSegmentStore } from './segmentStore';
import { SonioxSession, type SttStatus } from './soniox';
import { toFileMs } from './timeline';
import { loadVisitContext } from './visitContext';

export type RecordingState = 'off' | 'starting' | 'on' | 'denied' | 'error';

type GeneratedQuestion = {
  id: string;
  text: string;
  source: 'ai';
  evidence_label: string | null;
};

async function healthTerms(patientId: string) {
  const { data } = await supabase
    .from('health_profiles')
    .select('conditions, medications')
    .eq('user_id', patientId)
    .maybeSingle();
  return [...(data?.conditions ?? []), ...(data?.medications ?? [])].slice(0, 100);
}

export function useLiveVisit(visitId: string, patientId: string, consented: boolean) {
  const [board, setBoard] = useState<Board>(emptyBoard);
  const [recording, setRecording] = useState<RecordingState>('off');
  const [sttStatus, setSttStatus] = useState<SttStatus>('connecting');
  const [transcript, setTranscript] = useState<string[]>([]);
  const session = useRef<SonioxSession | null>(null);
  const scheduler = useRef<ReturnType<typeof createAskScheduler> | null>(null);
  const store = useRef<ReturnType<typeof createSegmentStore> | null>(null);
  store.current ??= createSegmentStore(visitId);
  /** 시작을 기다리는 동안 끄면 값이 바뀌어 시작이 취소된다. */
  const run = useRef(0);
  const starting = useRef(false);

  const recorder = useVisitRecorder((data, startByte) => session.current?.send(data, startByte));

  const loadQuestions = useCallback(
    () =>
      loadVisitContext(patientId).then((context) =>
        setBoard((b) => addQuestions(b, context.pendingQuestions)),
      ),
    [patientId],
  );

  useEffect(() => {
    void loadQuestions();
    // 진료 중에 보호자가 담은 질문도 받는다.
    const channel = supabase
      .channel(`visit-questions-${visitId}-${Math.random()}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'questions', filter: `patient_id=eq.${patientId}` },
        () => void loadQuestions(),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [visitId, patientId, loadQuestions]);

  const stopRecording = useCallback(async () => {
    run.current += 1;
    starting.current = false;
    scheduler.current?.stop();
    scheduler.current = null;
    await recorder.stop();
    await session.current?.stop();
    session.current = null;
    const saved = (await store.current?.flush()) ?? true;
    setRecording('off');
    return saved;
  }, [recorder]);

  const startRecording = useCallback(async () => {
    // 동의 없이는 마이크를 켜지 않는다 (계약 4절).
    if (!consented || session.current || starting.current) return;
    starting.current = true;
    const mine = ++run.current;
    const cancelled = () => mine !== run.current;
    setRecording('starting');
    const segments = store.current!;

    const stt = new SonioxSession(
      {
        getKey: () => callFunction('stt-token', { visitId }),
        onStatus: setSttStatus,
        onUtterance: (u, sessionStartByte, connection) => {
          segments.add({
            // 화자 번호는 연결마다 새로 매겨지므로 연결 번호를 붙인다.
            raw_speaker: u.speaker === null ? null : `${connection}-${u.speaker}`,
            text: u.text,
            start_ms: toFileMs(u.startMs, sessionStartByte),
            end_ms: toFileMs(u.endMs, sessionStartByte),
          });
          setTranscript((t) => [...t, u.text]);
        },
        onEndpoint: () => scheduler.current?.request(),
      },
      await healthTerms(patientId).catch(() => []),
    );
    if (cancelled()) return;
    session.current = stt;

    scheduler.current = createAskScheduler(async () => {
      await segments.flush();
      const recentSegments = segments
        .recent(30)
        .map((s) => ({ seq: s.seq, rawSpeaker: s.raw_speaker, text: s.text }));
      if (recentSegments.length === 0) return;
      // 응답이 없으면 다음 질문까지 막히므로 끊는다.
      const abort = new AbortController();
      const timeout = setTimeout(() => abort.abort(), 15_000);
      const { questions } = await callFunction<{ questions: GeneratedQuestion[] }>(
        'generate-questions',
        { visitId, recentSegments },
        { signal: abort.signal },
      ).finally(() => clearTimeout(timeout));
      if (cancelled()) {
        // 녹음을 마친 뒤에 도착한 질문은 사용자가 고를 기회가 없었으므로 남기지 않는다.
        for (const q of questions) void dismissQuestion(q.id).catch(() => undefined);
        return;
      }
      setBoard((b) =>
        addQuestions(
          b,
          questions.map((q) => ({ ...q, evidenceLabel: q.evidence_label })),
        ),
      );
    });

    try {
      await segments.load();
      if (cancelled()) return;
      setTranscript(segments.recent(1000).map((s) => s.text));
      if (!(await recorder.start(visitId)) || cancelled()) return;
      starting.current = false;
      setRecording('on');
      void stt.connect();
    } catch (error) {
      if (cancelled()) return;
      await stopRecording();
      setRecording(error instanceof MicrophoneDeniedError ? 'denied' : 'error');
    }
  }, [visitId, patientId, consented, recorder, stopRecording]);

  // 화면을 벗어나면 STT를 닫는다. 녹음 스트림은 훅이 해제하면서 멈추고 파일을 닫는다.
  // 녹음 중에는 알림이 와도 소리를 내지 않는다.
  const quiet = recording === 'starting' || recording === 'on';
  useEffect(() => {
    if (!quiet) return;
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
    return () => Notifications.setNotificationHandler(null);
  }, [quiet]);

  useEffect(
    () => () => {
      run.current += 1;
      scheduler.current?.stop();
      void session.current?.stop();
      session.current = null;
    },
    [],
  );

  const asked = useCallback(
    (id: string) => {
      setBoard((b) => resolveQuestion(b, id));
      void markQuestionAsked(id, visitId).catch(() => undefined);
    },
    [visitId],
  );
  const skip = useCallback((id: string) => {
    setBoard((b) => resolveQuestion(b, id));
    void dismissQuestion(id).catch(() => undefined);
  }, []);

  return { board, recording, sttStatus, transcript, startRecording, stopRecording, asked, skip };
}
