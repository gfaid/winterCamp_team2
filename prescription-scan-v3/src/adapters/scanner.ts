import type { Quad, Scanner } from '@/core/types';

import PrescriptionScanner, {
  type PrescriptionScannerErrorCode,
} from '../../modules/prescription-scanner';

export type ScannerErrorCode = PrescriptionScannerErrorCode;

const MESSAGES: Record<ScannerErrorCode, string> = {
  CAMERA_DENIED:
    '카메라를 쓸 수 있게 허용해 주세요. 휴대폰 설정 > 애플리케이션 > 처방약 인식 0.3 > 권한에서 켤 수 있어요.',
  SCANNER_UNAVAILABLE: '카메라를 쓰지 못했어요. 다른 앱을 닫고 다시 시도해 주세요.',
  MASK_FAILED: '사진에서 개인정보를 가리지 못해 보내지 않았어요. 다시 찍어 주세요.',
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

  // C1: 카메라를 열지 못함, C2: 사진을 찍지 못함, C0: 그 밖의 오류
  const step = /\[(C\d)\]/.exec(String(message))?.[1] ?? 'C0';
  return new ScannerError(
    'SCANNER_UNAVAILABLE',
    `${MESSAGES.SCANNER_UNAVAILABLE} (오류 번호 ${step})`,
  );
}

/** 보낼 사진의 긴 변(픽셀). 더 크면 줄인다. */
const MAX_EDGE = 2000;

/** 앱 안의 촬영 화면과 ML Kit 한글 글자 인식. 모델을 바꿀 때는 이 파일만 바꾼다. */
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

  async mask(page, size, { keep, hide }) {
    const flat = (quad: Quad) => quad.flatMap(({ x, y }) => [x, y]);
    try {
      const data = await PrescriptionScanner.maskImage(
        page.uri,
        [size.width, size.height],
        flat(keep),
        hide.map(flat),
        MAX_EDGE,
      );
      return { mediaType: 'image/jpeg', data };
    } catch (error) {
      throw toScannerError(error, 'MASK_FAILED');
    }
  },

  async discard(page) {
    // 못 지운 사진은 앱을 다시 켤 때 모듈이 비운다.
    await PrescriptionScanner.deleteScan(page.uri).catch(() => {});
  },
};
