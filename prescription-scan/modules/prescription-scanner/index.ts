import { requireNativeModule } from 'expo';

import type { OcrPage, ScannedPage } from '../../src/core/types';

/** 네이티브가 던지는 오류의 code */
export type PrescriptionScannerErrorCode =
  /** 메모리가 부족하거나 지원하지 않는 기기 */
  | 'SCANNER_UNSUPPORTED'
  /** Google Play 서비스가 없거나 스캐너를 내려받지 못함 */
  | 'SCANNER_UNAVAILABLE'
  | 'RECOGNITION_FAILED';

type PrescriptionScannerModule = {
  /** 사용자가 닫으면 null */
  scanDocument(): Promise<ScannedPage | null>;
  recognizeText(uri: string): Promise<OcrPage>;
  /** 앱 캐시 안의 파일만 지운다. 이미 없으면 그냥 넘어간다. */
  deleteScan(uri: string): Promise<void>;
};

export default requireNativeModule<PrescriptionScannerModule>('PrescriptionScanner');
