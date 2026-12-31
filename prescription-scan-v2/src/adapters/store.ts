// 약 목록을 휴대폰의 SQLite에 저장한다. 사진과 처방전 원문은 저장하지 않는다.
import { randomUUID } from 'expo-crypto';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import type { DrugCheck, Prescription, PrescriptionStore, SavedMedicine } from '@/core/types';

import { currentUserId } from './session';

const SCHEMA = `
  pragma journal_mode = wal;
  pragma foreign_keys = on;
  create table if not exists prescriptions (
    id text primary key,
    owner_id text not null,
    visit_id text,
    created_at text not null
  );
  create table if not exists medicines (
    id text primary key,
    prescription_id text not null references prescriptions(id) on delete cascade,
    position integer not null,
    name text not null,
    dosage text not null default '',
    times_per_day integer,
    days integer,
    instruction text not null default '',
    db_check text not null check (db_check in ('matched', 'not_found', 'not_checked')),
    confirmed integer not null default 0
  );
`;

let opened: Promise<SQLiteDatabase> | null = null;
function database(): Promise<SQLiteDatabase> {
  opened ??= openDatabaseAsync('prescriptions.db').then(async (db) => {
    await db.execAsync(SCHEMA);
    return db;
  });
  // 열지 못했으면 다음에 다시 연다.
  opened.catch(() => (opened = null));
  return opened;
}

type PrescriptionRow = { id: string; visit_id: string | null; created_at: string };
type MedicineRow = {
  id: string;
  name: string;
  dosage: string;
  times_per_day: number | null;
  days: number | null;
  instruction: string;
  db_check: DrugCheck;
  confirmed: number;
};

const toMedicine = (row: MedicineRow): SavedMedicine => ({
  id: row.id,
  name: row.name,
  dosage: row.dosage,
  timesPerDay: row.times_per_day,
  days: row.days,
  instruction: row.instruction,
  check: row.db_check,
  confirmed: row.confirmed === 1,
});

async function withMedicines(db: SQLiteDatabase, row: PrescriptionRow): Promise<Prescription> {
  const medicines = await db.getAllAsync<MedicineRow>(
    'select * from medicines where prescription_id = ? order by position',
    row.id,
  );
  return {
    id: row.id,
    visitId: row.visit_id,
    createdAt: row.created_at,
    medicines: medicines.map(toMedicine),
  };
}

// 같은 휴대폰을 여러 사람이 써도 로그인한 사람의 것만 보인다.
export const store: PrescriptionStore = {
  async list() {
    const db = await database();
    const rows = await db.getAllAsync<PrescriptionRow>(
      'select * from prescriptions where owner_id = ? order by created_at desc',
      await currentUserId(),
    );
    return Promise.all(rows.map((row) => withMedicines(db, row)));
  },

  async get(id) {
    const db = await database();
    const row = await db.getFirstAsync<PrescriptionRow>(
      'select * from prescriptions where id = ? and owner_id = ?',
      id,
      await currentUserId(),
    );
    return row ? withMedicines(db, row) : null;
  },

  async add({ visitId, medicines }) {
    const db = await database();
    const prescription: Prescription = {
      id: randomUUID(),
      visitId,
      createdAt: new Date().toISOString(),
      medicines: medicines.map((medicine) => ({ ...medicine, id: randomUUID() })),
    };
    const owner = await currentUserId();
    await db.withExclusiveTransactionAsync(async (tx) => {
      await tx.runAsync(
        'insert into prescriptions (id, owner_id, visit_id, created_at) values (?, ?, ?, ?)',
        prescription.id,
        owner,
        visitId,
        prescription.createdAt,
      );
      for (const [position, medicine] of prescription.medicines.entries()) {
        await tx.runAsync(
          `insert into medicines (id, prescription_id, position, name, dosage, times_per_day, days,
             instruction, db_check, confirmed) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          medicine.id,
          prescription.id,
          position,
          medicine.name,
          medicine.dosage,
          medicine.timesPerDay,
          medicine.days,
          medicine.instruction,
          medicine.check,
          medicine.confirmed ? 1 : 0,
        );
      }
    });
    return prescription;
  },

  async linkVisit(id, visitId) {
    const db = await database();
    await db.runAsync(
      'update prescriptions set visit_id = ? where id = ? and owner_id = ?',
      visitId,
      id,
      await currentUserId(),
    );
  },

  async updateMedicine(id, medicine) {
    const db = await database();
    await db.runAsync(
      `update medicines set name = ?, dosage = ?, times_per_day = ?, days = ?, instruction = ?,
         db_check = ?, confirmed = ?
       where id = ? and prescription_id in (select id from prescriptions where id = ? and owner_id = ?)`,
      medicine.name,
      medicine.dosage,
      medicine.timesPerDay,
      medicine.days,
      medicine.instruction,
      medicine.check,
      medicine.confirmed ? 1 : 0,
      medicine.id,
      id,
      await currentUserId(),
    );
  },

  async remove(id) {
    const db = await database();
    await db.runAsync(
      'delete from medicines where prescription_id in (select id from prescriptions where id = ? and owner_id = ?)',
      id,
      await currentUserId(),
    );
    await db.runAsync(
      'delete from prescriptions where id = ? and owner_id = ?',
      id,
      await currentUserId(),
    );
  },
};
