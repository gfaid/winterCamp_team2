import type { Scanner } from '@/core/types';

import PrescriptionScanner, {
  type PrescriptionScannerErrorCode,
} from '../../modules/prescription-scanner';

export type ScannerErrorCode = PrescriptionScannerErrorCode;

const MESSAGES: Record<ScannerErrorCode, string> = {
  SCANNER_UNSUPPORTED: '이 휴대폰에서는 처방전 촬영을 쓸 수 없어요.',
  SCANNER_UNAVAILABLE: '촬영 화면을 열지 못했어요. 잠시 후 다시 시도해 주세요.',
  RECOGNITION_FAILED: '글자를 읽지 못했어요. 밝은 곳에서 다시 찍어 주세요.',
};

/** message는 화면에 그대로 보여 줄 수 있는 문장이다. */
export class ScannerError extends Error {
  readonly code: ScannerErrorCode;

  constructor(code: ScannerErrorCode, message = MESSAGES[code]) {
    super(message);
    this.name = 'ScannerError';
    this.code = code;
  }
}

/** 모르는 오류는 그 단계의 기본 오류로 바꾼다. */
function toScannerError(error: unknown, fallback: ScannerErrorCode): ScannerError {
  const { code, message } = (error ?? {}) as { code?: unknown; message?: unknown };
  const known =
    typeof code === 'string' && Object.hasOwn(MESSAGES, code) ? (code as ScannerErrorCode) : null;
  if ((known ?? fallback) !== 'SCANNER_UNAVAILABLE') return new ScannerError(known ?? fallback);

  const step = /\[(S\d(?:-\d+)?)\]/.exec(String(message))?.[1] ?? 'S0';
  // S5: 촬영 기능을 아직 내려받지 못했다. 처음 한 번만 인터넷이 필요하다.
  const text =
    step === 'S5'
      ? '촬영 기능을 아직 내려받지 못했어요. 인터넷에 연결하고 잠시 후 다시 시도해 주세요.'
      : MESSAGES.SCANNER_UNAVAILABLE;
  return new ScannerError('SCANNER_UNAVAILABLE', `${text} (오류 번호 ${step})`);
}

/** ML Kit 문서 스캐너와 한글 글자 인식. 모델을 바꿀 때는 이 파일만 바꾼다. */
export const scanner: Scanner = {
  async scan() {
    try {
      return await PrescriptionScanner.scanDocument();
    } catch (error) {
      throw toScannerError(error, 'SCANNER_UNAVAILABLE');
    }
  },

  async read(page) {
    try {
      return await PrescriptionScanner.recognizeText(page.uri);
    } catch (error) {
      throw toScannerError(error, 'RECOGNITION_FAILED');
    }
  },

  async discard(page) {
    // 못 지운 사진은 앱을 다시 켤 때 모듈이 비운다.
    await PrescriptionScanner.deleteScan(page.uri).catch(() => {});
  },
};
