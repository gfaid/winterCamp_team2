/** 진료 종료 처리: 녹음 업로드, 상태 변경, 요약 요청. */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { callFunction } from '@/lib/callFunction';
import { supabase } from '@/lib/supabase';

import { recordingFile } from './recorder';

const UPLOADS_KEY = 'visit:pendingUploads';
const KEEP_DAYS = 30;

type PendingUpload = { visitId: string; patientId: string };

async function readPending(): Promise<PendingUpload[]> {
  const raw = await AsyncStorage.getItem(UPLOADS_KEY);
  return raw ? (JSON.parse(raw) as PendingUpload[]) : [];
}

async function setPending(upload: PendingUpload, pending: boolean) {
  const rest = (await readPending()).filter((u) => u.visitId !== upload.visitId);
  await AsyncStorage.setItem(UPLOADS_KEY, JSON.stringify(pending ? [...rest, upload] : rest));
}

/** 계정을 지울 때, 그 사람의 밀린 업로드를 모두 잊는다. */
export async function forgetUploads(patientId: string): Promise<void> {
  const rest = (await readPending()).filter((u) => u.patientId !== patientId);
  await AsyncStorage.setItem(UPLOADS_KEY, JSON.stringify(rest));
}

/** 올리고 경로를 저장한다. 기기의 파일은 지우지 않는다. */
export async function uploadRecording(upload: PendingUpload): Promise<boolean> {
  const file = recordingFile(upload.visitId);
  if (!file.exists) return true;
  await setPending(upload, true);
  try {
    const path = `${upload.patientId}/${upload.visitId}.wav`;
    const { error } = await supabase.storage
      .from('recordings')
      .upload(path, await file.arrayBuffer(), { contentType: 'audio/wav', upsert: true });
    if (error) return false;
    const expires = new Date(Date.now() + KEEP_DAYS * 86_400_000).toISOString();
    const update = await supabase
      .from('visits')
      .update({ audio_path: path, audio_expires_at: expires })
      .eq('id', upload.visitId)
      .select('id');
    if (update.error) return false;
    if (update.data.length === 0) {
      // 그사이 지운 진료다. 어느 진료에도 속하지 않는 녹음이 서버에 남지 않게 한다.
      const removed = await supabase.storage.from('recordings').remove([path]);
      if (removed.error) return false;
    }
    return true;
  } catch {
    return false;
  }
}

/** 업로드와 진료 종료가 모두 끝난 뒤에만 부른다. 그 전에 지우면 이어 녹음할 때 앞부분을 덮어쓴다. */
async function discard(upload: PendingUpload) {
  const file = recordingFile(upload.visitId);
  if (file.exists) file.delete();
  await setPending(upload, false);
}

/** 이전에 실패한 업로드를 다시 시도한다. 본인 것 중 끝난 진료만 올린다. */
export async function retryPendingUploads(patientId: string): Promise<void> {
  for (const upload of await readPending()) {
    if (upload.patientId !== patientId) continue;
    const { data, error } = await supabase
      .from('visits')
      .select('status')
      .eq('id', upload.visitId)
      .maybeSingle();
    // 진료가 없으면 지운 진료다. uploadRecording이 서버를 정리하고, 기기의 파일도 지운다.
    if (error || data?.status === 'arrived' || data?.status === 'in_progress') continue;
    if (await uploadRecording(upload)) await discard(upload);
  }
}

/**
 * 녹음 업로드가 실패해도 요약은 진행한다.
 * 상태를 바꾸지 못하면 예외를 던진다. 요약 요청 실패는 파트2 화면에서 다시 시도한다.
 */
export async function finishVisit(input: PendingUpload & { manualNote: string }): Promise<void> {
  const uploaded = await uploadRecording(input);
  const { error } = await supabase
    .from('visits')
    .update({
      status: 'processing',
      ended_at: new Date().toISOString(),
      manual_note: input.manualNote,
    })
    .eq('id', input.visitId);
  if (error) throw new Error('status update failed');
  if (uploaded) await discard(input);
  await callFunction('summarize-visit', { visitId: input.visitId }).catch(() => undefined);
}
