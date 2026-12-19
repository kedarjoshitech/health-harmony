export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      backup_runs: {
        Row: {
          commit_sha: string | null
          counts: NonNullable<Json>
          created_at: string
          db_size_bytes: number | null
          destination: string
          error: string | null
          file_path: string | null
          id: string
          purged_records: number
          repo: string | null
          run_month: string
          status: string
          total_records: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          commit_sha?: string | null
          counts?: NonNullable<Json>
          created_at?: string
          db_size_bytes?: number | null
          destination?: string
          error?: string | null
          file_path?: string | null
          id?: string
          purged_records?: number
          repo?: string | null
          run_month: string
          status?: string
          total_records?: number
          user_id: string
        }
        Update: {
          commit_sha?: string | null
          counts?: NonNullable<Json>
          created_at?: string
          db_size_bytes?: number | null
          destination?: string
          error?: string | null
          file_path?: string | null
          id?: string
          purged_records?: number
          repo?: string | null
          run_month?: string
          status?: string
          total_records?: number
          user_id?: string
        }
        Relationships: []
      }
      documents: {
        Row: {
          category: string
          created_at: string
          file_name: string
          file_path: string
          file_size: number
          id: string
          mime_type: string
          notes: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          file_name: string
          file_path: string
          file_size?: number
          id?: string
          mime_type?: string
          notes?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string
          created_at?: string
          file_name?: string
          file_path?: string
          file_size?: number
          id?: string
          mime_type?: string
          notes?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      exercises: {
        Row: {
          created_at: string
          equipment: string | null
          id: string
          is_preset: boolean
          muscle_group: string
          name: string
          notes: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          equipment?: string | null
          id?: string
          is_preset?: boolean
          muscle_group?: string
          name: string
          notes?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          equipment?: string | null
          id?: string
          is_preset?: boolean
          muscle_group?: string
          name?: string
          notes?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      food_items: {
        Row: {
          category: string
          created_at: string
          default_serving: string | null
          id: string
          is_preset: boolean
          name: string
          notes: string | null
          updated_at: string
          user_id: string
          veg_type: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          default_serving?: string | null
          id?: string
          is_preset?: boolean
          name: string
          notes?: string | null
          updated_at?: string
          user_id: string
          veg_type?: string
        }
        Update: {
          category?: string
          created_at?: string
          default_serving?: string | null
          id?: string
          is_preset?: boolean
          name?: string
          notes?: string | null
          updated_at?: string
          user_id?: string
          veg_type?: string
        }
        Relationships: []
      }
      food_logs: {
        Row: {
          calories: number | null
          carbs_g: number | null
          consumed_at: string
          created_at: string
          fats_g: number | null
          food_item_id: string | null
          food_name: string
          id: string
          meal_type: string
          notes: string | null
          protein_g: number | null
          quantity: string | null
          restaurant_name: string | null
          source: string
          updated_at: string
          user_id: string
          veg_type: string
        }
        ComputedFields: never
        Insert: {
          calories?: number | null
          carbs_g?: number | null
          consumed_at?: string
          created_at?: string
          fats_g?: number | null
          food_item_id?: string | null
          food_name: string
          id?: string
          meal_type?: string
          notes?: string | null
          protein_g?: number | null
          quantity?: string | null
          restaurant_name?: string | null
          source?: string
          updated_at?: string
          user_id: string
          veg_type?: string
        }
        Update: {
          calories?: number | null
          carbs_g?: number | null
          consumed_at?: string
          created_at?: string
          fats_g?: number | null
          food_item_id?: string | null
          food_name?: string
          id?: string
          meal_type?: string
          notes?: string | null
          protein_g?: number | null
          quantity?: string | null
          restaurant_name?: string | null
          source?: string
          updated_at?: string
          user_id?: string
          veg_type?: string
        }
        Relationships: []
      }
      glucose_readings: {
        Row: {
          created_at: string
          id: string
          notes: string | null
          recorded_at: string
          source: string
          trend: string | null
          user_id: string
          value_mgdl: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          notes?: string | null
          recorded_at: string
          source?: string
          trend?: string | null
          user_id: string
          value_mgdl: number
        }
        Update: {
          created_at?: string
          id?: string
          notes?: string | null
          recorded_at?: string
          source?: string
          trend?: string | null
          user_id?: string
          value_mgdl?: number
        }
        Relationships: []
      }
      glucose_settings: {
        Row: {
          alerts_enabled: boolean
          created_at: string
          high_threshold: number
          id: string
          last_alert_at: string | null
          last_sync_at: string | null
          libre_enabled: boolean
          low_threshold: number
          target_high: number
          target_low: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alerts_enabled?: boolean
          created_at?: string
          high_threshold?: number
          id?: string
          last_alert_at?: string | null
          last_sync_at?: string | null
          libre_enabled?: boolean
          low_threshold?: number
          target_high?: number
          target_low?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          alerts_enabled?: boolean
          created_at?: string
          high_threshold?: number
          id?: string
          last_alert_at?: string | null
          last_sync_at?: string | null
          libre_enabled?: boolean
          low_threshold?: number
          target_high?: number
          target_low?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      goals: {
        Row: {
          category: string
          created_at: string
          current_value: number | null
          description: string | null
          direction: string
          id: string
          is_preset: boolean | null
          metric_type: string | null
          name: string
          start_date: string
          status: string
          target_date: string | null
          target_unit: string | null
          target_value: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          current_value?: number | null
          description?: string | null
          direction?: string
          id?: string
          is_preset?: boolean | null
          metric_type?: string | null
          name: string
          start_date?: string
          status?: string
          target_date?: string | null
          target_unit?: string | null
          target_value?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string
          created_at?: string
          current_value?: number | null
          description?: string | null
          direction?: string
          id?: string
          is_preset?: boolean | null
          metric_type?: string | null
          name?: string
          start_date?: string
          status?: string
          target_date?: string | null
          target_unit?: string | null
          target_value?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      google_health_tokens: {
        Row: {
          access_token: string
          created_at: string
          expires_at: string
          last_sync_at: string | null
          refresh_token: string
          scope: string | null
          token_type: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          created_at?: string
          expires_at: string
          last_sync_at?: string | null
          refresh_token: string
          scope?: string | null
          token_type?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string
          created_at?: string
          expires_at?: string
          last_sync_at?: string | null
          refresh_token?: string
          scope?: string | null
          token_type?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      habit_logs: {
        Row: {
          count: number | null
          created_at: string
          habit_id: string
          id: string
          logged_date: string
          notes: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          count?: number | null
          created_at?: string
          habit_id: string
          id?: string
          logged_date?: string
          notes?: string | null
          user_id: string
        }
        Update: {
          count?: number | null
          created_at?: string
          habit_id?: string
          id?: string
          logged_date?: string
          notes?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "habit_logs_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
        ]
      }
      habits: {
        Row: {
          category: string
          created_at: string
          description: string | null
          frequency: string
          id: string
          is_active: boolean | null
          is_private: boolean | null
          name: string
          reminder_time: string | null
          target_count: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          description?: string | null
          frequency?: string
          id?: string
          is_active?: boolean | null
          is_private?: boolean | null
          name: string
          reminder_time?: string | null
          target_count?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string | null
          frequency?: string
          id?: string
          is_active?: boolean | null
          is_private?: boolean | null
          name?: string
          reminder_time?: string | null
          target_count?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      health_metrics: {
        Row: {
          created_at: string
          id: string
          metric_type: string
          notes: string | null
          recorded_at: string
          source: string
          unit: string
          user_id: string
          value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          metric_type: string
          notes?: string | null
          recorded_at?: string
          source?: string
          unit: string
          user_id: string
          value: number
        }
        Update: {
          created_at?: string
          id?: string
          metric_type?: string
          notes?: string | null
          recorded_at?: string
          source?: string
          unit?: string
          user_id?: string
          value?: number
        }
        Relationships: []
      }
      pain_logs: {
        Row: {
          action_taken: string[]
          body_part: string
          created_at: string
          duration_minutes: number | null
          id: string
          medication: string | null
          notes: string | null
          occurred_at: string
          pain_level: number
          pain_type: string | null
          relief_level: number | null
          side: string | null
          triggers: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_taken?: string[]
          body_part: string
          created_at?: string
          duration_minutes?: number | null
          id?: string
          medication?: string | null
          notes?: string | null
          occurred_at?: string
          pain_level: number
          pain_type?: string | null
          relief_level?: number | null
          side?: string | null
          triggers?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          action_taken?: string[]
          body_part?: string
          created_at?: string
          duration_minutes?: number | null
          id?: string
          medication?: string | null
          notes?: string | null
          occurred_at?: string
          pain_level?: number
          pain_type?: string | null
          relief_level?: number | null
          side?: string | null
          triggers?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      personal_records: {
        Row: {
          achieved_at: string
          created_at: string
          exercise_id: string
          id: string
          record_type: string
          reps: number | null
          set_id: string | null
          user_id: string
          value: number
          weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          achieved_at?: string
          created_at?: string
          exercise_id: string
          id?: string
          record_type: string
          reps?: number | null
          set_id?: string | null
          user_id: string
          value: number
          weight_kg?: number | null
        }
        Update: {
          achieved_at?: string
          created_at?: string
          exercise_id?: string
          id?: string
          record_type?: string
          reps?: number | null
          set_id?: string | null
          user_id?: string
          value?: number
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "personal_records_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "personal_records_set_id_fkey"
            columns: ["set_id"]
            isOneToOne: false
            referencedRelation: "workout_sets"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          age: number | null
          avatar_url: string | null
          created_at: string
          dietary_goals: string[] | null
          display_name: string
          gender: string | null
          health_conditions: string[] | null
          height_cm: number | null
          id: string
          timezone: string | null
          updated_at: string
          user_id: string
          weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          age?: number | null
          avatar_url?: string | null
          created_at?: string
          dietary_goals?: string[] | null
          display_name: string
          gender?: string | null
          health_conditions?: string[] | null
          height_cm?: number | null
          id?: string
          timezone?: string | null
          updated_at?: string
          user_id: string
          weight_kg?: number | null
        }
        Update: {
          age?: number | null
          avatar_url?: string | null
          created_at?: string
          dietary_goals?: string[] | null
          display_name?: string
          gender?: string | null
          health_conditions?: string[] | null
          height_cm?: number | null
          id?: string
          timezone?: string | null
          updated_at?: string
          user_id?: string
          weight_kg?: number | null
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          updated_at?: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      supplement_logs: {
        Row: {
          created_at: string
          id: string
          schedule_id: string | null
          skipped_reason: string | null
          status: string
          supplement_id: string
          taken_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          schedule_id?: string | null
          skipped_reason?: string | null
          status?: string
          supplement_id: string
          taken_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          schedule_id?: string | null
          skipped_reason?: string | null
          status?: string
          supplement_id?: string
          taken_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplement_logs_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "supplement_schedules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplement_logs_supplement_id_fkey"
            columns: ["supplement_id"]
            isOneToOne: false
            referencedRelation: "supplements"
            referencedColumns: ["id"]
          },
        ]
      }
      supplement_schedules: {
        Row: {
          created_at: string
          days_of_week: number[] | null
          id: string
          is_active: boolean | null
          meal_relation: string | null
          supplement_id: string
          time_of_day: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          days_of_week?: number[] | null
          id?: string
          is_active?: boolean | null
          meal_relation?: string | null
          supplement_id: string
          time_of_day: string
          user_id: string
        }
        Update: {
          created_at?: string
          days_of_week?: number[] | null
          id?: string
          is_active?: boolean | null
          meal_relation?: string | null
          supplement_id?: string
          time_of_day?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplement_schedules_supplement_id_fkey"
            columns: ["supplement_id"]
            isOneToOne: false
            referencedRelation: "supplements"
            referencedColumns: ["id"]
          },
        ]
      }
      supplements: {
        Row: {
          brand: string | null
          category: string
          created_at: string
          dosage: string | null
          id: string
          is_active: boolean | null
          name: string
          notes: string | null
          product_url: string | null
          unit: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          category?: string
          created_at?: string
          dosage?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          notes?: string | null
          product_url?: string | null
          unit?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          brand?: string | null
          category?: string
          created_at?: string
          dosage?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          notes?: string | null
          product_url?: string | null
          unit?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      water_logs: {
        Row: {
          amount_ml: number
          created_at: string
          id: string
          logged_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_ml: number
          created_at?: string
          id?: string
          logged_at?: string
          user_id: string
        }
        Update: {
          amount_ml?: number
          created_at?: string
          id?: string
          logged_at?: string
          user_id?: string
        }
        Relationships: []
      }
      water_settings: {
        Row: {
          created_at: string
          daily_goal_ml: number
          id: string
          reminder_end_time: string
          reminder_interval_minutes: number
          reminder_start_time: string
          reminders_enabled: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          daily_goal_ml?: number
          id?: string
          reminder_end_time?: string
          reminder_interval_minutes?: number
          reminder_start_time?: string
          reminders_enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          daily_goal_ml?: number
          id?: string
          reminder_end_time?: string
          reminder_interval_minutes?: number
          reminder_start_time?: string
          reminders_enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      workout_sessions: {
        Row: {
          created_at: string
          duration_minutes: number | null
          ended_at: string | null
          id: string
          name: string
          notes: string | null
          started_at: string
          template_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_minutes?: number | null
          ended_at?: string | null
          id?: string
          name: string
          notes?: string | null
          started_at?: string
          template_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          duration_minutes?: number | null
          ended_at?: string | null
          id?: string
          name?: string
          notes?: string | null
          started_at?: string
          template_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workout_sessions_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "workout_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      workout_sets: {
        Row: {
          created_at: string
          exercise_id: string
          id: string
          is_warmup: boolean
          logged_at: string
          notes: string | null
          reps: number
          rpe: number | null
          session_id: string
          set_number: number
          user_id: string
          weight_kg: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          exercise_id: string
          id?: string
          is_warmup?: boolean
          logged_at?: string
          notes?: string | null
          reps?: number
          rpe?: number | null
          session_id: string
          set_number?: number
          user_id: string
          weight_kg?: number
        }
        Update: {
          created_at?: string
          exercise_id?: string
          id?: string
          is_warmup?: boolean
          logged_at?: string
          notes?: string | null
          reps?: number
          rpe?: number | null
          session_id?: string
          set_number?: number
          user_id?: string
          weight_kg?: number
        }
        Relationships: [
          {
            foreignKeyName: "workout_sets_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workout_sets_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "workout_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      workout_template_exercises: {
        Row: {
          created_at: string
          display_order: number
          exercise_id: string
          id: string
          rest_seconds: number
          target_reps: number
          target_sets: number
          template_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number
          exercise_id: string
          id?: string
          rest_seconds?: number
          target_reps?: number
          target_sets?: number
          template_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_order?: number
          exercise_id?: string
          id?: string
          rest_seconds?: number
          target_reps?: number
          target_sets?: number
          template_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workout_template_exercises_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workout_template_exercises_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "workout_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      workout_templates: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          split_type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          split_type?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          split_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_database_size_bytes: {
        Args: Record<PropertyKey, never>
        Returns: number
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

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
