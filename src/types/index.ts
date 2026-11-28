export type SportType = 'badminton' | 'football' | 'basketball' | 'other';

export type EquipmentTier = 'none' | 'portable' | 'dumbbells' | 'bands' | 'full_gym';

export type SensitiveZone = 'knees' | 'ankles' | 'lower_back' | 'shoulders' | 'hamstrings' | 'hips';

export type ExerciseCategory =
  | 'plyometrics'
  | 'acceleration'
  | 'cod_agility'
  | 'explosive_strength'
  | 'core';

export type WorkoutStatus = 'pending' | 'completed' | 'rescheduled';

export interface Profile {
  id: string;
  full_name: string;
  weight_kg: number;
  height_cm: number;
  sport: SportType;
  training_days_per_week: number;
  match_days: number[]; // 0 = Sun, 1 = Mon ... 6 = Sat
  equipment_tier: EquipmentTier;
  excluded_equipment: string[];
  sensitive_zones: SensitiveZone[];
  injuries_notes: string;
  calendar_sync_approved: boolean;
  google_refresh_token?: string | null;
  onboarding_completed: boolean;
}

export interface Benchmark {
  id: string;
  user_id: string;
  date: string; // YYYY-MM-DD
  vertical_jump_cm: number | null;
  sprint_10m_sec: number | null;
  agility_test_sec: number | null;
  is_manual_entry: boolean;
}

export interface ExerciseLibraryItem {
  id: string;
  external_exercise_id?: string | null;
  name: string;
  english_name: string;
  category: ExerciseCategory;
  sport_tags: SportType[];
  required_equipment: string;
  video_url?: string | null;
  execution_cues: string[];
  biomechanical_pattern: string;
  joint_stress?: SensitiveZone[];
}

export interface SetLog {
  set_number: number;
  weight_kg: number | null;
  reps_or_time: string;
  completed: boolean;
}

export interface WorkoutExercise {
  id: string;
  plan_id: string;
  exercise_id: string;
  exercise: ExerciseLibraryItem;
  order_index: number;
  sets: number;
  reps_or_time: string;
  rest_seconds: number;
  target_weight_kg: number | null;
  actual_weight_kg: number | null;
  actual_reps: string | null;
  set_logs: SetLog[];
  completed: boolean;
  substitution_note?: string;
}

export interface WorkoutPlan {
  id: string;
  user_id: string;
  scheduled_date: string; // YYYY-MM-DD
  scheduled_start_time: string; // HH:mm
  scheduled_end_time: string; // HH:mm
  google_event_id: string | null;
  title: string;
  focus: string;
  status: WorkoutStatus;
  fatigue_score: number | null;
  intensity_adjusted?: boolean;
  adjustment_reason?: string | null;
  exercises: WorkoutExercise[];
}

export interface CalendarEvent {
  id: string;
  summary: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  isExplodeLab: boolean;
  planId?: string;
  isSportLoad?: boolean;
}

export interface CalendarSyncResolution {
  rescheduledPlans: Array<{
    planId: string;
    title: string;
    oldDate: string;
    oldTime: string;
    newDate: string;
    newTime: string;
    reason: string;
  }>;
  intensityAdjustments: Array<{
    planId: string;
    title: string;
    reason: string;
  }>;
  createdGoogleEvents: number;
  updatedGoogleEvents: number;
}
