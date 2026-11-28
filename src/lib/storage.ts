import type { Benchmark, CalendarEvent, Profile, WorkoutPlan } from '../types';
import { formatLocalDate } from '../services/workoutEngine';

const STORAGE_KEYS = {
  PROFILE: 'explodelab_profile_v1',
  PLANS: 'explodelab_plans_v1',
  BENCHMARKS: 'explodelab_benchmarks_v1',
  CALENDAR: 'explodelab_calendar_v1',
  WEEKLY_HISTORY: 'explodelab_weekly_history_v1',
};

export interface WeeklyLoadPoint {
  week: string;
  loadVolume: number; // total sets * reps proxy or tonnage index
  avgFatigue: number; // 1-10 RPE
}

export interface ExerciseProgressPoint {
  date: string;
  exerciseName: string;
  weightKg: number;
  reps: number;
  estimatedPowerIndex: number;
}

export interface AnalyticsHistory {
  weeklyLoad: WeeklyLoadPoint[];
  exerciseLogs: ExerciseProgressPoint[];
}

export function loadStoredState<T>(key: keyof typeof STORAGE_KEYS, fallback: T): T {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS[key]);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function saveStoredState<T>(key: keyof typeof STORAGE_KEYS, value: T) {
  try {
    localStorage.setItem(STORAGE_KEYS[key], JSON.stringify(value));
  } catch {
    // Ignore storage quota issues
  }
}

export function clearAllStoredState() {
  Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
}

export function createSeedAnalyticsHistory(baseBenchmark?: Benchmark | null): {
  benchmarks: Benchmark[];
  history: AnalyticsHistory;
} {
  const today = new Date();
  const daysAgo = (n: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() - n);
    return formatLocalDate(d);
  };

  const baseJump = baseBenchmark?.vertical_jump_cm ?? 46;
  const baseSprint = baseBenchmark?.sprint_10m_sec ?? 1.92;
  const baseAgility = baseBenchmark?.agility_test_sec ?? 4.78;

  const benchmarks: Benchmark[] = [
    {
      id: 'bm-hist-1',
      user_id: baseBenchmark?.user_id || 'local-athlete',
      date: daysAgo(28),
      vertical_jump_cm: Math.max(24, Number((baseJump - 3.5).toFixed(1))),
      sprint_10m_sec: Number((baseSprint + 0.09).toFixed(2)),
      agility_test_sec: Number((baseAgility + 0.16).toFixed(2)),
      is_manual_entry: true,
    },
    {
      id: 'bm-hist-2',
      user_id: baseBenchmark?.user_id || 'local-athlete',
      date: daysAgo(14),
      vertical_jump_cm: Math.max(25, Number((baseJump - 1.6).toFixed(1))),
      sprint_10m_sec: Number((baseSprint + 0.04).toFixed(2)),
      agility_test_sec: Number((baseAgility + 0.07).toFixed(2)),
      is_manual_entry: true,
    },
  ];

  if (baseBenchmark) {
    benchmarks.push(baseBenchmark);
  } else {
    benchmarks.push({
      id: 'bm-current',
      user_id: 'local-athlete',
      date: daysAgo(0),
      vertical_jump_cm: baseJump,
      sprint_10m_sec: baseSprint,
      agility_test_sec: baseAgility,
      is_manual_entry: true,
    });
  }

  const history: AnalyticsHistory = {
    weeklyLoad: [
      { week: 'Sem 1', loadVolume: 62, avgFatigue: 5.8 },
      { week: 'Sem 2', loadVolume: 74, avgFatigue: 6.5 },
      { week: 'Sem 3', loadVolume: 82, avgFatigue: 7.4 },
      { week: 'Sem 4', loadVolume: 70, avgFatigue: 6.1 },
    ],
    exerciseLogs: [
      { date: daysAgo(21), exerciseName: 'Salto Vertical (CMJ)', weightKg: 0, reps: 5, estimatedPowerIndex: 78 },
      { date: daysAgo(14), exerciseName: 'Salto Vertical (CMJ)', weightKg: 0, reps: 6, estimatedPowerIndex: 83 },
      { date: daysAgo(7), exerciseName: 'Salto Vertical (CMJ)', weightKg: 0, reps: 6, estimatedPowerIndex: 88 },
      { date: daysAgo(21), exerciseName: 'Sentadilla Goblet', weightKg: 14, reps: 6, estimatedPowerIndex: 72 },
      { date: daysAgo(14), exerciseName: 'Sentadilla Goblet', weightKg: 16, reps: 6, estimatedPowerIndex: 79 },
      { date: daysAgo(7), exerciseName: 'Sentadilla Goblet', weightKg: 18, reps: 6, estimatedPowerIndex: 86 },
      { date: daysAgo(21), exerciseName: 'Frenada en Zancada', weightKg: 8, reps: 6, estimatedPowerIndex: 70 },
      { date: daysAgo(14), exerciseName: 'Frenada en Zancada', weightKg: 10, reps: 6, estimatedPowerIndex: 76 },
      { date: daysAgo(7), exerciseName: 'Frenada en Zancada', weightKg: 12, reps: 6, estimatedPowerIndex: 84 },
    ],
  };

  return { benchmarks, history };
}

export type PersistedProfile = Profile | null;
export type PersistedPlans = WorkoutPlan[];
export type PersistedCalendar = CalendarEvent[];
