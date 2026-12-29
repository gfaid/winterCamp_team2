// "녹음 듣기" 버튼을 보일지, 못 듣는다면 이유가 무엇인지 정한다.

export type AudioInfo = {
  consent: string;
  /** 녹음 파일이 저장소에 실제로 있는지 확인했으면 true */
  audioFound: boolean;
  audioExpiresAt: string | null;
  /** 본인이거나, 녹음 공유를 허락받은 보호자 */
  canListen: boolean;
};

/** 진료 전체의 녹음이 있으면 null, 없으면 화면에 보일 이유 */
export function noRecordingReason(info: AudioInfo, now: Date = new Date()): string | null {
  if (info.consent !== 'granted') return '녹음하지 않은 진료예요.';
  if (info.audioExpiresAt && new Date(info.audioExpiresAt) <= now) {
    return '녹음은 30일이 지나 들을 수 없어요.';
  }
  if (!info.audioFound) return '확인된 녹음이 없어요.';
  return null;
}

/** 이 문장의 녹음을 들을 수 있으면 null, 아니면 화면에 보일 이유 */
export function audioBlockedReason(info: AudioInfo, startMs: number | null): string | null {
  if (!info.canListen) return '녹음을 들을 권한이 없어요.';
  const missing = noRecordingReason(info);
  if (missing) return missing;
  if (startMs === null) return '이 문장은 녹음 구간이 없어요.';
  return null;
}
