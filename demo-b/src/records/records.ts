// 기록 화면의 검색과 거르기. 보이는 글자를 모두 찾아야 해서, 읽어 온 기록에서 거른다.
import { periodStart, type Period } from '@/features/records/model/filters';

export type RecordItem = {
  visitId: string;
  date: string;
  status: string;
  hospitalId: string | null;
  hospitalName: string | null;
  department: string;
  hasRecording: boolean;
  sentences: string[];
  notes: string[];
  tests: string[];
  medications: { name: string; dosage: string; instruction: string; confirmed: boolean }[];
};

export type RecordView = 'visit' | 'test' | 'medicine';
export type RecordFilters = {
  search: string;
  hospitalId: string | null;
  department: string | null;
  period: Period;
};
export const NO_FILTERS: RecordFilters = {
  search: '',
  hospitalId: null,
  department: null,
  period: 'all',
};

export const activeCount = (filters: RecordFilters) =>
  [filters.hospitalId, filters.department, filters.period !== 'all'].filter(Boolean).length;

const matches = (search: string, texts: (string | null)[]) => {
  const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const text = texts.filter(Boolean).join(' ').toLowerCase();
  return words.every((word) => text.includes(word));
};

const medicineText = (m: RecordItem['medications'][number]) =>
  [m.name, m.dosage, m.instruction].join(' ');

export function filterRecords(records: RecordItem[], filters: RecordFilters): RecordItem[] {
  const since = periodStart(filters.period);
  return records.filter(
    (record) =>
      (!filters.hospitalId || record.hospitalId === filters.hospitalId) &&
      (!filters.department || record.department === filters.department) &&
      (!since || new Date(record.date) >= new Date(since)),
  );
}

export const searchVisits = (records: RecordItem[], search: string) =>
  records.filter((r) =>
    matches(search, [
      r.hospitalName,
      r.department,
      ...r.sentences,
      ...r.notes,
      ...r.tests,
      ...r.medications.map(medicineText),
    ]),
  );

export const searchTests = (records: RecordItem[], search: string) =>
  records.flatMap((record) =>
    record.tests
      .filter((test) => matches(search, [test, record.hospitalName, record.department]))
      .map((test) => ({ record, test })),
  );

export const searchMedicines = (records: RecordItem[], search: string) =>
  records.flatMap((record) =>
    record.medications
      .filter((m) => matches(search, [medicineText(m), record.hospitalName, record.department]))
      .map((medicine) => ({ record, medicine })),
  );
