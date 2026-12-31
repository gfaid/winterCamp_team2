
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "family_links": {
                  Row: {
                    "accepted_at": string | null,"created_at": string,"guardian_id": string,"id": string,"relation": string,"requested_at": string,"requested_by": string,"share_arrival": boolean,"share_audio": boolean,"share_questions": boolean,"share_summary": boolean,"status": string,"ward_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"created_at"?: string,"guardian_id": string,"id"?: string,"relation": string,"requested_at"?: string,"requested_by": string,"share_arrival"?: boolean,"share_audio"?: boolean,"share_questions"?: boolean,"share_summary"?: boolean,"status"?: string,"ward_id": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"created_at"?: string,"guardian_id"?: string,"id"?: string,"relation"?: string,"requested_at"?: string,"requested_by"?: string,"share_arrival"?: boolean,"share_audio"?: boolean,"share_questions"?: boolean,"share_summary"?: boolean,"status"?: string,"ward_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "family_links_guardian_id_fkey"
      columns: ["guardian_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "family_links_requested_by_fkey"
      columns: ["requested_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "family_links_ward_id_fkey"
      columns: ["ward_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"health_profiles": {
                  Row: {
                    "allergies": (string)[],"conditions": (string)[],"medications": (string)[],"note": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "allergies"?: (string)[],"conditions"?: (string)[],"medications"?: (string)[],"note"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "allergies"?: (string)[],"conditions"?: (string)[],"medications"?: (string)[],"note"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "health_profiles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"hospitals": {
                  Row: {
                    "address": string,"created_at": string,"created_by": string | null,"id": string,"lat": number,"lng": number,"name": string,"phone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"lat": number,"lng": number,"name": string,"phone"?: string
                  }
                  Update: {
                    "address"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"lat"?: number,"lng"?: number,"name"?: string,"phone"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "hospitals_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"medication_courses": {
                  Row: {
                    "created_at": string,"days": number,"dispensed_on": string,"id": string,"ingredient": string,"name": string,"status": string,"unrecognized": boolean,"user_id": string,"warning": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"days": number,"dispensed_on": string,"id"?: string,"ingredient"?: string,"name": string,"status"?: string,"unrecognized"?: boolean,"user_id"?: string,"warning"?: string
                  }
                  Update: {
                    "created_at"?: string,"days"?: number,"dispensed_on"?: string,"id"?: string,"ingredient"?: string,"name"?: string,"status"?: string,"unrecognized"?: boolean,"user_id"?: string,"warning"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "medication_courses_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string,"created_at": string,"data": NonNullable<Json>,"event_key": string | null,"id": string,"read_at": string | null,"title": string,"type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"data"?: NonNullable<Json>,"event_key"?: string | null,"id"?: string,"read_at"?: string | null,"title": string,"type": string,"user_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"data"?: NonNullable<Json>,"event_key"?: string | null,"id"?: string,"read_at"?: string | null,"title"?: string,"type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"display_name": string,"id": string,"is_minor": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name"?: string,"id": string,"is_minor"?: boolean
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string,"id"?: string,"is_minor"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"push_tickets": {
                  Row: {
                    "created_at": string,"id": string,"token": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id": string,"token": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"token"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_tickets_token_fkey"
      columns: ["token"]
isOneToOne: false
      referencedRelation: "push_tokens"
      referencedColumns: ["token"]
    }
                  ]
                },"push_tokens": {
                  Row: {
                    "platform": string,"token": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "platform": string,"token": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "platform"?: string,"token"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_tokens_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"questions": {
                  Row: {
                    "answer_note": string,"author_id": string | null,"created_at": string,"evidence_label": string | null,"evidence_visit_id": string | null,"id": string,"patient_id": string,"source": string,"status": string,"text": string,"visit_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "answer_note"?: string,"author_id"?: string | null,"created_at"?: string,"evidence_label"?: string | null,"evidence_visit_id"?: string | null,"id"?: string,"patient_id": string,"source": string,"status"?: string,"text": string,"visit_id"?: string | null
                  }
                  Update: {
                    "answer_note"?: string,"author_id"?: string | null,"created_at"?: string,"evidence_label"?: string | null,"evidence_visit_id"?: string | null,"id"?: string,"patient_id"?: string,"source"?: string,"status"?: string,"text"?: string,"visit_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "questions_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "questions_evidence_visit_id_fkey"
      columns: ["evidence_visit_id"]
isOneToOne: false
      referencedRelation: "visits"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "questions_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "questions_visit_id_fkey"
      columns: ["visit_id"]
isOneToOne: false
      referencedRelation: "visits"
      referencedColumns: ["id"]
    }
                  ]
                },"subscription_invites": {
                  Row: {
                    "code": string,"created_at": string,"expires_at": string,"subscription_id": string,"used_at": string | null,"used_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"expires_at"?: string,"subscription_id": string,"used_at"?: string | null,"used_by"?: string | null
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"expires_at"?: string,"subscription_id"?: string,"used_at"?: string | null,"used_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscription_invites_subscription_id_fkey"
      columns: ["subscription_id"]
isOneToOne: false
      referencedRelation: "subscriptions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscription_invites_used_by_fkey"
      columns: ["used_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"subscription_members": {
                  Row: {
                    "joined_at": string,"role": string,"subscription_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "joined_at"?: string,"role": string,"subscription_id": string,"user_id": string
                  }
                  Update: {
                    "joined_at"?: string,"role"?: string,"subscription_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscription_members_subscription_id_fkey"
      columns: ["subscription_id"]
isOneToOne: false
      referencedRelation: "subscriptions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscription_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"subscriptions": {
                  Row: {
                    "created_at": string,"id": string,"max_members": number,"owner_id": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"max_members": number,"owner_id": string,"status"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"max_members"?: number,"owner_id"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscriptions_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"summary_sentences": {
                  Row: {
                    "end_ms": number | null,"explanation": string | null,"id": string,"ord": number,"segment_seqs": (number)[],"start_ms": number | null,"text": string,"visit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "end_ms"?: number | null,"explanation"?: string | null,"id"?: string,"ord": number,"segment_seqs"?: (number)[],"start_ms"?: number | null,"text": string,"visit_id": string
                  }
                  Update: {
                    "end_ms"?: number | null,"explanation"?: string | null,"id"?: string,"ord"?: number,"segment_seqs"?: (number)[],"start_ms"?: number | null,"text"?: string,"visit_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "summary_sentences_visit_id_fkey"
      columns: ["visit_id"]
isOneToOne: false
      referencedRelation: "visits"
      referencedColumns: ["id"]
    }
                  ]
                },"transcript_segments": {
                  Row: {
                    "end_ms": number,"id": string,"raw_speaker": string | null,"seq": number,"speaker": string,"start_ms": number,"text": string,"visit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "end_ms": number,"id"?: string,"raw_speaker"?: string | null,"seq": number,"speaker"?: string,"start_ms": number,"text": string,"visit_id": string
                  }
                  Update: {
                    "end_ms"?: number,"id"?: string,"raw_speaker"?: string | null,"seq"?: number,"speaker"?: string,"start_ms"?: number,"text"?: string,"visit_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "transcript_segments_visit_id_fkey"
      columns: ["visit_id"]
isOneToOne: false
      referencedRelation: "visits"
      referencedColumns: ["id"]
    }
                  ]
                },"user_consents": {
                  Row: {
                    "decided_at": string,"granted": boolean,"id": string,"kind": string,"user_id": string,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "decided_at"?: string,"granted": boolean,"id"?: string,"kind": string,"user_id": string,"version": string
                  }
                  Update: {
                    "decided_at"?: string,"granted"?: boolean,"id"?: string,"kind"?: string,"user_id"?: string,"version"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_consents_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"user_hospitals": {
                  Row: {
                    "geofence_enabled": boolean,"hospital_id": string,"radius_m": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "geofence_enabled"?: boolean,"hospital_id": string,"radius_m"?: number,"user_id": string
                  }
                  Update: {
                    "geofence_enabled"?: boolean,"hospital_id"?: string,"radius_m"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_hospitals_hospital_id_fkey"
      columns: ["hospital_id"]
isOneToOne: false
      referencedRelation: "hospitals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_hospitals_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"visit_medications": {
                  Row: {
                    "confirmed": boolean,"dosage": string,"id": string,"instruction": string,"name": string,"visit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "confirmed"?: boolean,"dosage"?: string,"id"?: string,"instruction"?: string,"name": string,"visit_id": string
                  }
                  Update: {
                    "confirmed"?: boolean,"dosage"?: string,"id"?: string,"instruction"?: string,"name"?: string,"visit_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "visit_medications_visit_id_fkey"
      columns: ["visit_id"]
isOneToOne: false
      referencedRelation: "visits"
      referencedColumns: ["id"]
    }
                  ]
                },"visit_summaries": {
                  Row: {
                    "created_at": string,"findings": (string)[],"lifestyle": (string)[],"next_visit_confirmed": boolean,"next_visit_date": string | null,"precautions": (string)[],"symptoms": (string)[],"tests": (string)[],"visit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"findings"?: (string)[],"lifestyle"?: (string)[],"next_visit_confirmed"?: boolean,"next_visit_date"?: string | null,"precautions"?: (string)[],"symptoms"?: (string)[],"tests"?: (string)[],"visit_id": string
                  }
                  Update: {
                    "created_at"?: string,"findings"?: (string)[],"lifestyle"?: (string)[],"next_visit_confirmed"?: boolean,"next_visit_date"?: string | null,"precautions"?: (string)[],"symptoms"?: (string)[],"tests"?: (string)[],"visit_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "visit_summaries_visit_id_fkey"
      columns: ["visit_id"]
isOneToOne: true
      referencedRelation: "visits"
      referencedColumns: ["id"]
    }
                  ]
                },"visits": {
                  Row: {
                    "audio_expires_at": string | null,"audio_path": string | null,"consent": string,"consent_at": string | null,"created_at": string,"department": string,"ended_at": string | null,"hospital_id": string | null,"id": string,"manual_note": string,"patient_id": string,"started_at": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "audio_expires_at"?: string | null,"audio_path"?: string | null,"consent"?: string,"consent_at"?: string | null,"created_at"?: string,"department"?: string,"ended_at"?: string | null,"hospital_id"?: string | null,"id"?: string,"manual_note"?: string,"patient_id": string,"started_at"?: string | null,"status"?: string
                  }
                  Update: {
                    "audio_expires_at"?: string | null,"audio_path"?: string | null,"consent"?: string,"consent_at"?: string | null,"created_at"?: string,"department"?: string,"ended_at"?: string | null,"hospital_id"?: string | null,"id"?: string,"manual_note"?: string,"patient_id"?: string,"started_at"?: string | null,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "visits_hospital_id_fkey"
      columns: ["hospital_id"]
isOneToOne: false
      referencedRelation: "hospitals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visits_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "can_see_profile":
{ Args: { "p_user": string }; Returns: boolean
                           },
"can_view":
{ Args: { "p_patient": string,"p_scope": string }; Returns: boolean
                           },
"complete_onboarding":
{ Args: { "display_name": string,"health_profile": boolean,"health_record": boolean,"is_minor": boolean,"privacy": boolean,"version": string }; Returns: undefined
                           },
"create_invite":
{ Args: Record<PropertyKey, never>; Returns: {
              "code": string,"expires_at": string
            }[]
                           },
"create_subscription":
{ Args: { "max_members": number }; Returns: string
                           },
"detach_member":
{ Args: { "p_subscription": string,"p_user": string }; Returns: undefined
                           },
"join_subscription":
{ Args: { "code": string }; Returns: string
                           },
"leave_subscription":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"lock_owned_subscription":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"my_subscription":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"register_push_token":
{ Args: { "platform": string,"token": string }; Returns: undefined
                           },
"remove_member":
{ Args: { "user_id": string }; Returns: undefined
                           },
"request_link":
{ Args: { "my_role": string,"other_id": string,"relation": string }; Returns: string
                           },
"require_user":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"respond_link":
{ Args: { "accept": boolean,"guardian_confirmed"?: boolean,"link_id": string }; Returns: undefined
                           },
"revoke_link":
{ Args: { "link_id": string }; Returns: undefined
                           },
"run_purge_audio":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"save_visit_summary":
{ Args: { "p_result": Json,"p_visit": string }; Returns: boolean
                           },
"set_health_profile_consent":
{ Args: { "granted": boolean,"version": string }; Returns: undefined
                           },
"update_max_members":
{ Args: { "max_members": number }; Returns: undefined
                           },
"update_share":
{ Args: { "arrival": boolean,"audio": boolean,"link_id": string,"questions": boolean,"summary": boolean }; Returns: undefined
                           },
"visit_patient":
{ Args: { "p_visit": string }; Returns: string
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
