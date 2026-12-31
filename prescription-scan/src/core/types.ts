// 단계 사이에 오가는 형식. 모델이나 저장소를 바꿀 때는 이 형식을 지키는 어댑터만 새로 만든다.

/** 이미지 안의 위치. 왼쪽 위가 (0, 0)이고 단위는 픽셀이다. */
export type Box = { x: number; y: number; width: number; height: number };

// ───────────── A. 촬영과 스캔 ─────────────

export type ScannedPage = { uri: string };

/** 글자 인식 결과의 한 줄. confidence는 0~1이고, 알려 주지 않는 모델이면 null이다. */
export type OcrLine = { text: string; confidence: number | null; box: Box };

export type OcrPage = { width: number; height: number; lines: OcrLine[] };

export interface Scanner {
  /** 자동 촬영 화면을 연다. 사용자가 닫으면 null */
  scan(): Promise<ScannedPage | null>;
  /** 사진에서 글자를 읽는다. */
  read(page: ScannedPage): Promise<OcrPage>;
  /** 다 읽은 사진을 지운다. 처방전에는 개인정보가 있어 남기지 않는다. */
  discard(page: ScannedPage): Promise<void>;
}

/** 같은 높이의 줄을 합친 한 행. 분석에는 글자(id, text)만 보낸다. */
export type Row = {
  id: number;
  text: string;
  confidence: number | null;
  /** 배치로 보아 약이 적힌 행인지. AI의 답과 따로 센다. */
  looksLikeMedicine: boolean;
};

// ───────────── B. 텍스트 분석 ─────────────

/** AI가 행에서 찾은 약. 적혀 있지 않은 값은 비워 둔다. */
export type FoundMedicine = {
  name: string;
  /** 한 번에 먹는 양. 예: "1정" */
  dosage: string;
  timesPerDay: number | null;
  days: number | null;
  /** 먹는 방법. 예: "식후 30분" */
  instruction: string;
  /** 근거가 된 행의 id */
  rowIds: number[];
  /** 글자가 흐려 이름이 확실하지 않으면 true */
  uncertain: boolean;
};

export interface Analyzer {
  analyze(rows: Pick<Row, 'id' | 'text'>[]): Promise<FoundMedicine[]>;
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
