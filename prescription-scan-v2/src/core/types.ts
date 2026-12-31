// 단계 사이에 오가는 형식. 모델이나 저장소를 바꿀 때는 이 형식을 지키는 어댑터만 새로 만든다.

/** 이미지 안의 위치. 왼쪽 위가 (0, 0)이고 단위는 픽셀이다. */
export type Box = { x: number; y: number; width: number; height: number };

// ───────────── A. 촬영과 스캔 ─────────────

export type ScannedPage = { uri: string };

/** 글자 인식 결과의 한 줄. 모델이 알려 주지 않는 값은 null이다. */
export type OcrLine = {
  text: string;
  /** 0~1 */
  confidence: number | null;
  /** 줄이 기울었으면 가운데는 그대로 두고 반듯하게 돌려놓은 크기 */
  box: Box;
  /** 오른쪽으로 1픽셀 갈 때 내려가는 픽셀. 반듯하면 0 */
  slope: number | null;
};

export type OcrPage = { width: number; height: number; lines: OcrLine[] };

export type Point = { x: number; y: number };
/** 사진 위의 사각형. 왼쪽 위부터 시계 방향이고, 사진이 기울면 함께 기운다. */
export type Quad = [Point, Point, Point, Point];

/** AI에 보내도 되는 부분. keep 밖과 hide는 검게 칠한다. */
export type SafeArea = {
  keep: Quad;
  hide: Quad[];
  /** keep 안에 있고 가리지 않은 행 */
  rows: { id: number; text: string }[];
};

/** 약 표만 남기고 가린 사진. data는 base64이고 메모리에만 둔다. */
export type MaskedImage = { mediaType: 'image/jpeg'; data: string };

export interface Scanner {
  /** 자동 촬영 화면을 연다. 사용자가 닫으면 null */
  scan(): Promise<ScannedPage | null>;
  /** 사진에서 글자를 읽는다. */
  read(page: ScannedPage): Promise<OcrPage>;
  /** 약 표만 남긴 사진을 만든다. 가리지 못하면 원본을 주지 않고 실패한다. */
  mask(
    page: ScannedPage,
    size: Pick<OcrPage, 'width' | 'height'>,
    area: SafeArea,
  ): Promise<MaskedImage>;
  /** 다 읽은 사진을 지운다. 처방전에는 개인정보가 있어 남기지 않는다. */
  discard(page: ScannedPage): Promise<void>;
}

/** 같은 높이의 줄을 합친 한 행 */
export type Row = {
  id: number;
  text: string;
  /** 왼쪽부터 놓인 줄. 높이는 기울기를 편 값이다. */
  lines: OcrLine[];
  /** 배치로 보아 약이 적힌 행인지. AI의 답과 따로 센다. */
  looksLikeMedicine: boolean;
};

// ───────────── B. 분석 ─────────────

/** AI가 찾은 약. 적혀 있지 않은 값은 비워 둔다. */
export type FoundMedicine = {
  name: string;
  /** 한 번에 먹는 양. 예: "1정" */
  dosage: string;
  timesPerDay: number | null;
  days: number | null;
  /** 먹는 방법. 예: "식후 30분" */
  instruction: string;
  /** 근거가 된 행의 id. 사진에는 보이지만 휴대폰이 읽지 못한 약이면 비어 있다. */
  rowIds: number[];
  /** 이름이 확실하지 않거나 휴대폰이 읽은 글자와 다르면 true */
  uncertain: boolean;
};

export interface Analyzer {
  /** 이름은 사진에서 읽고, 행의 글자는 근거를 잇는 데 쓴다. */
  analyze(rows: SafeArea['rows'], image: MaskedImage): Promise<FoundMedicine[]>;
}

// ───────────── C. 검증 ─────────────

/** matched: DB에 있음, not_found: DB에 없음(미확인), not_checked: 대조하지 않음 */
export type DrugCheck = 'matched' | 'not_found' | 'not_checked';

/** 의약품 DB. 아직 없어서 지금은 모두 not_checked로 답한다. */
export interface DrugDirectory {
  /** 이름을 받은 순서대로 답한다. */
  check(names: string[]): Promise<DrugCheck[]>;
}

export type Problem =
  /** 약이 적힌 행인데 약 목록에 없다 */
  | 'missed'
  /** 글자가 흐리거나 이름이 원문과 다르다 */
  | 'unclear'
  /** 의약품 DB에 없다 */
  | 'not_found';

export type CheckedMedicine = FoundMedicine & {
  key: string;
  check: DrugCheck;
  problem: Problem | null;
  /** 정정할 때 보여 줄 처방전의 원문 */
  sourceText: string;
};

// ───────────── 저장 ─────────────

export type SavedMedicine = {
  id: string;
  name: string;
  dosage: string;
  timesPerDay: number | null;
  days: number | null;
  instruction: string;
  check: DrugCheck;
  /** 사용자가 맞는지 확인했는지. false면 "확인 안 됨"으로 보인다 (계약 6절 3항). */
  confirmed: boolean;
};

export type Prescription = {
  id: string;
  /** 이어진 진료. 아직 잇지 않았으면 null */
  visitId: string | null;
  createdAt: string;
  medicines: SavedMedicine[];
};

export type NewPrescription = {
  visitId: string | null;
  medicines: Omit<SavedMedicine, 'id'>[];
};

export interface PrescriptionStore {
  list(): Promise<Prescription[]>;
  get(id: string): Promise<Prescription | null>;
  add(prescription: NewPrescription): Promise<Prescription>;
  linkVisit(id: string, visitId: string | null): Promise<void>;
  updateMedicine(id: string, medicine: SavedMedicine): Promise<void>;
  remove(id: string): Promise<void>;
}

export type VisitOption = { id: string; date: string; hospitalName: string };

/** 처방을 이을 진료 기록. 읽기만 한다. */
export interface VisitDirectory {
  recent(): Promise<VisitOption[]>;
}
