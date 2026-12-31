// 브라우저에서 화면을 확인할 때만 쓴다. 앱은 store.ts(SQLite)를 쓴다.
import type { Prescription, PrescriptionStore } from '@/core/types';

const KEY = 'prescriptions';
const load = () => JSON.parse(localStorage.getItem(KEY) ?? '[]') as Prescription[];
const save = (list: Prescription[]) => localStorage.setItem(KEY, JSON.stringify(list));
const change = (id: string, edit: (item: Prescription) => Prescription) =>
  save(load().map((item) => (item.id === id ? edit(item) : item)));

export const store: PrescriptionStore = {
  list: async () => load(),
  get: async (id) => load().find((item) => item.id === id) ?? null,
  async add({ visitId, medicines }) {
    const prescription: Prescription = {
      id: crypto.randomUUID(),
      visitId,
      createdAt: new Date().toISOString(),
      medicines: medicines.map((medicine) => ({ ...medicine, id: crypto.randomUUID() })),
    };
    save([prescription, ...load()]);
    return prescription;
  },
  linkVisit: async (id, visitId) => change(id, (item) => ({ ...item, visitId })),
  updateMedicine: async (id, medicine) =>
    change(id, (item) => ({
      ...item,
      medicines: item.medicines.map((m) => (m.id === medicine.id ? medicine : m)),
    })),
  remove: async (id) => save(load().filter((item) => item.id !== id)),
};
