// 데모B에만 있는 표(server/schema.sql)의 타입. 실제 앱에 넣을 때는 npm run gen:types로 만든 타입을 쓴다.
import type { SupabaseClient } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';

type Table<Row, Required extends keyof Row> = {
  Row: Row;
  Insert: Pick<Row, Required> & Partial<Row>;
  Update: Partial<Row>;
  Relationships: [];
};

type Medicine = {
  id: string;
  user_id: string;
  name: string;
  memo: string;
  times: string[];
  remind: boolean;
  course_id: string | null;
  starts_on: string | null;
  ends_on: string | null;
  created_at: string;
};
type Intake = { medicine_id: string; day: string; time: string; taken_at: string };
type Appointment = {
  id: string;
  user_id: string;
  kind: 'visit' | 'test';
  title: string;
  hospital_id: string | null;
  starts_at: string;
  created_at: string;
};
type FamilyPost = {
  id: string;
  subscription_id: string;
  author_id: string;
  kind: 'notice' | 'chat';
  body: string;
  created_at: string;
};
/** 원래 표에 days(며칠 치)를 더했다. */
type VisitMedication = {
  id: string;
  visit_id: string;
  name: string;
  dosage: string;
  instruction: string;
  confirmed: boolean;
  days: number | null;
};
type Pharmacy = {
  id: string;
  name: string;
  address: string;
  phone: string;
  lat: number;
  lng: number;
};

type DemoDatabase = {
  public: {
    Tables: {
      medicines: Table<Medicine, 'name' | 'times'>;
      medicine_intakes: Table<Intake, 'medicine_id' | 'day' | 'time'>;
      appointments: Table<Appointment, 'kind' | 'title' | 'starts_at'>;
      family_posts: Table<FamilyPost, 'kind' | 'body'>;
      visit_medications: Table<VisitMedication, 'visit_id' | 'name'>;
      subscription_members: Table<{ user_id: string; guardian: boolean }, 'user_id'>;
      pharmacies: Table<Pharmacy, 'name' | 'address' | 'phone' | 'lat' | 'lng'>;
    };
    Views: Record<string, never>;
    Functions: {
      set_family_guardians: { Args: { guardians: string[] }; Returns: undefined };
      register_visit: {
        Args: {
          p_patient: string;
          p_hospital: string | null;
          p_department: string;
          p_at: string;
          p_medicines: { name: string; dosage: string; instruction: string; days: number | null }[];
        };
        Returns: string;
      };
    };
  };
};

export const demoDb = supabase as unknown as SupabaseClient<DemoDatabase>;
