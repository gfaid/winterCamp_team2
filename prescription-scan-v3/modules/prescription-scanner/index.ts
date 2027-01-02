import { requireNativeModule } from 'expo';

import type { OcrPage, ScannedPage } from '../../src/core/types';

/** 네이티브가 던지는 오류의 code */
export type PrescriptionScannerErrorCode =
  /** 사용자가 카메라 권한을 허용하지 않음 */
  | 'CAMERA_DENIED'
  /** 카메라를 열지 못하거나 사진을 찍지 못함 */
  | 'SCANNER_UNAVAILABLE'
  | 'RECOGNITION_FAILED'
  /** 사진을 가리지 못함. 원본은 돌려주지 않는다 */
  | 'MASK_FAILED';

type PrescriptionScannerModule = {
  /** 촬영 화면을 열고, 찍히면 바로 돌아온다. 사용자가 닫으면 null */
  scanDocument(): Promise<ScannedPage | null>;
  /** 눕혀 찍은 사진은 파일에 적힌 방향을 고쳐 바로 세운 뒤 읽는다. 크기와 좌표는 바로 선 사진 기준이다. */
  recognizeText(uri: string): Promise<OcrPage>;
  /**
   * keep 밖과 hide를 검게 칠하고 keep에 맞춰 자른 JPEG의 base64.
   * 점은 recognizeText와 같은 좌표이고 [x1, y1, … x4, y4]로 적는다.
   * size가 사진의 크기와 다르면 엉뚱한 곳을 가릴 수 있어 실패한다.
   */
  maskImage(
    uri: string,
    size: [width: number, height: number],
    keep: number[],
    hide: number[][],
    maxEdge: number,
  ): Promise<string>;
  /** 앱 캐시 안의 파일만 지운다. 이미 없으면 그냥 넘어간다. */
  deleteScan(uri: string): Promise<void>;
};

export default requireNativeModule<PrescriptionScannerModule>('PrescriptionScanner');
