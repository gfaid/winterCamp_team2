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
      pharmacies: Table<Pharmacy, 'name' | 'address' | 'phone' | 'lat' | 'lng'>;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
  };
};

export const demoDb = supabase as unknown as SupabaseClient<DemoDatabase>;
