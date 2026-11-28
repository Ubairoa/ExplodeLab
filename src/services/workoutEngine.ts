import { ATHLETIC_CATALOG } from '../data/exerciseCatalog';
import { supabase } from '../lib/supabase';
import type {
  CalendarEvent,
  EquipmentTier,
  ExerciseCategory,
  ExerciseLibraryItem,
  Profile,
  WorkoutExercise,
  WorkoutPlan,
} from '../types';
import { resolveExerciseMedia } from './exerciseDbService';

const TIER_ALLOWED_EQUIPMENT: Record<EquipmentTier, string[]> = {
  none: ['body weight'],
  portable: ['body weight', 'jump rope', 'resistance band', 'bench'],
  dumbbells: ['body weight', 'dumbbell', 'bench'],
  bands: ['body weight', 'resistance band', 'bench'],
  full_gym: [
    'body weight',
    'jump rope',
    'resistance band',
    'dumbbell',
    'kettlebell',
    'barbell',
    'plyo box',
    'medicine ball',
    'sled',
    'bench',
  ],
};

const SPORT_LOAD_KEYWORDS = ['partido', 'entreno', 'torneo', 'match', 'training', 'liga', 'copa', 'competición'];

export function isSportLoadEvent(summary: string): boolean {
  const lower = summary.toLowerCase();
  return SPORT_LOAD_KEYWORDS.some((kw) => lower.includes(kw));
}

export function getWeekDates(baseDate = new Date()): string[] {
  const start = new Date(baseDate);
  const day = start.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  start.setDate(start.getDate() + diffToMonday);

  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return formatLocalDate(d);
  });
}

export function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isEquipmentAvailable(
  equipment: string,
  tier: EquipmentTier,
  excluded: string[]
): boolean {
  const normalized = equipment.toLowerCase().trim();
  if (normalized === 'body weight') return true;
  const excludedLower = excluded.map((e) => e.toLowerCase().trim());
  if (excludedLower.includes(normalized)) return false;
  return TIER_ALLOWED_EQUIPMENT[tier].includes(normalized);
}

function buildEligiblePool(profile: Profile): ExerciseLibraryItem[] {
  const injuredText = profile.injuries_notes.toLowerCase();

  return ATHLETIC_CATALOG.filter((ex) => {
    if (!isEquipmentAvailable(ex.required_equipment, profile.equipment_tier, profile.excluded_equipment)) {
      return false;
    }

    // Soft-filter exercises that heavily stress acutely injured zones
    if (ex.joint_stress?.length) {
      const highRiskKnee =
        (profile.sensitive_zones.includes('knees') || injuredText.includes('rodilla') || injuredText.includes('lca')) &&
        ex.id === 'ex-box-jump';
      const highRiskBack =
        (profile.sensitive_zones.includes('lower_back') || injuredText.includes('lumbar') || injuredText.includes('hernia')) &&
        (ex.id === 'ex-trap-bar-jump' || ex.id === 'ex-kb-swing');
      if (highRiskKnee || highRiskBack) return false;
    }

    return true;
  });
}

function pickBestExercise(
  pool: ExerciseLibraryItem[],
  category: ExerciseCategory,
  sport: Profile['sport'],
  usedIds: Set<string>,
  preferLowImpact = false
): ExerciseLibraryItem | null {
  const candidates = pool
    .filter((ex) => ex.category === category && !usedIds.has(ex.id))
    .sort((a, b) => {
      const aSport = a.sport_tags.includes(sport) ? 2 : 0;
      const bSport = b.sport_tags.includes(sport) ? 2 : 0;
      const aImpact = preferLowImpact && (a.joint_stress?.length || 0) > 0 ? -3 : 0;
      const bImpact = preferLowImpact && (b.joint_stress?.length || 0) > 0 ? -3 : 0;
      // Prefer equipment-specific over plain bodyweight if user has gear
      const aGear = a.required_equipment !== 'body weight' ? 1 : 0;
      const bGear = b.required_equipment !== 'body weight' ? 1 : 0;
      return bSport + bImpact + bGear - (aSport + aImpact + aGear);
    });

  return candidates[0] || pool.find((ex) => !usedIds.has(ex.id)) || null;
}

function makeSetLogs(sets: number, weight: number | null, reps: string) {
  return Array.from({ length: sets }, (_, idx) => ({
    set_number: idx + 1,
    weight_kg: weight,
    reps_or_time: reps,
    completed: false,
  }));
}

interface SessionBlueprint {
  title: string;
  focus: string;
  categories: ExerciseCategory[];
}

const SPORT_BLUEPRINTS: Record<Profile['sport'], SessionBlueprint[]> = {
  badminton: [
    {
      title: 'Reactividad y Primer Paso',
      focus: 'Pliometría reactiva + Desplazamiento lateral',
      categories: ['plyometrics', 'cod_agility', 'acceleration', 'core'],
    },
    {
      title: 'Frenada Excéntrica y Potencia',
      focus: 'Desaceleración en zancada + Cadena posterior',
      categories: ['cod_agility', 'explosive_strength', 'plyometrics', 'core'],
    },
    {
      title: 'Explosividad de Pista',
      focus: 'Salto vertical + Rotación de tronco',
      categories: ['plyometrics', 'explosive_strength', 'acceleration', 'core'],
    },
  ],
  football: [
    {
      title: 'Aceleración 0-10m y Sprint',
      focus: 'Potencia horizontal + Cadena posterior',
      categories: ['acceleration', 'plyometrics', 'explosive_strength', 'core'],
    },
    {
      title: 'Cambios de Dirección (COD)',
      focus: 'Frenada unilateral + Cortes laterales',
      categories: ['cod_agility', 'plyometrics', 'explosive_strength', 'core'],
    },
    {
      title: 'Potencia Explosiva de Tren Inferior',
      focus: 'Fuerza a alta velocidad + Estabilidad pélvica',
      categories: ['explosive_strength', 'acceleration', 'cod_agility', 'core'],
    },
  ],
  basketball: [
    {
      title: 'Salto Vertical y Triple Extensión',
      focus: 'Pliometría vertical + Fuerza reactiva',
      categories: ['plyometrics', 'explosive_strength', 'cod_agility', 'core'],
    },
    {
      title: 'Agilidad Defensiva y Primer Paso',
      focus: 'Desplazamiento lateral + Aceleración corta',
      categories: ['cod_agility', 'acceleration', 'plyometrics', 'core'],
    },
    {
      title: 'Potencia Funcional Total',
      focus: 'Fuerza explosiva + Core antirrotación',
      categories: ['explosive_strength', 'plyometrics', 'acceleration', 'core'],
    },
  ],
  other: [
    {
      title: 'Potencia y Pliometría Base',
      focus: 'Triple extensión + Reactividad de tobillo',
      categories: ['plyometrics', 'explosive_strength', 'acceleration', 'core'],
    },
    {
      title: 'Agilidad y Frenada Atlética',
      focus: 'COD multidireccional + Estabilidad central',
      categories: ['cod_agility', 'acceleration', 'explosive_strength', 'core'],
    },
    {
      title: 'Velocidad y Fuerza Explosiva',
      focus: 'Aceleración + Cadena posterior',
      categories: ['acceleration', 'explosive_strength', 'plyometrics', 'core'],
    },
  ],
};

function chooseTrainingDates(weekDates: string[], profile: Profile, calendarEvents: CalendarEvent[]): string[] {
  const sportEventDates = new Set(
    calendarEvents.filter((e) => !e.isExplodeLab && (e.isSportLoad || isSportLoadEvent(e.summary))).map((e) => e.date)
  );

  // Score each day in week: avoid match days, prefer non-consecutive days
  const candidates = weekDates.map((dateStr, idx) => {
    const weekday = new Date(`${dateStr}T12:00:00`).getDay();
    const isMatchDay = profile.match_days.includes(weekday) || sportEventDates.has(dateStr);
    return { dateStr, idx, isMatchDay };
  });

  const nonMatch = candidates.filter((c) => !c.isMatchDay);
  const count = Math.min(Math.max(profile.training_days_per_week, 2), 6);

  const chosen: string[] = [];
  const step = nonMatch.length / count;
  for (let i = 0; i < count && nonMatch.length > 0; i++) {
    const pick = nonMatch[Math.min(Math.floor(i * step), nonMatch.length - 1)];
    if (pick && !chosen.includes(pick.dateStr)) {
      chosen.push(pick.dateStr);
    }
  }

  // Fill remaining if user trains more days than free days
  for (const c of candidates) {
    if (chosen.length >= count) break;
    if (!chosen.includes(c.dateStr)) chosen.push(c.dateStr);
  }

  return chosen.sort();
}

export async function generateWeeklyMicrocycle(
  profile: Profile,
  calendarEvents: CalendarEvent[] = []
): Promise<WorkoutPlan[]> {
  const weekDates = getWeekDates();

  // Attempt Supabase Edge Function (LLM) first when configured
  if (supabase) {
    try {
      const { data, error } = await supabase.functions.invoke('generate-workout', {
        body: {
          profile,
          calendarEvents,
          weekStartDate: weekDates[0],
        },
      });
      if (!error && Array.isArray(data?.sessions) && data.sessions.length > 0) {
        return data.sessions.map((s: Record<string, unknown>, idx: number) => {
          const planId = `plan-${Date.now()}-${idx}`;
          const rawExercises = (s.exercises as Array<Record<string, unknown>>) || [];
          return {
            id: planId,
            user_id: profile.id,
            scheduled_date: String(s.scheduled_date),
            scheduled_start_time: String(s.scheduled_start_time || '18:00'),
            scheduled_end_time: String(s.scheduled_end_time || '18:50'),
            google_event_id: null,
            title: String(s.title),
            focus: String(s.focus),
            status: 'pending',
            fatigue_score: null,
            intensity_adjusted: Boolean(s.intensity_adjusted),
            adjustment_reason: (s.adjustment_reason as string) || null,
            exercises: rawExercises.map((ex, exIdx) => {
              const sets = Number(ex.sets) || 3;
              const reps = String(ex.reps_or_time || '6 reps');
              const weight = ex.target_weight_kg != null ? Number(ex.target_weight_kg) : null;
              return {
                id: `${planId}-ex-${exIdx}`,
                plan_id: planId,
                exercise_id: String(ex.exercise_id || `llm-ex-${exIdx}`),
                order_index: exIdx,
                sets,
                reps_or_time: reps,
                rest_seconds: Number(ex.rest_seconds) || 90,
                target_weight_kg: weight,
                actual_weight_kg: weight,
                actual_reps: reps,
                set_logs: makeSetLogs(sets, weight, reps),
                completed: false,
                exercise: {
                  id: String(ex.exercise_id || `llm-ex-${exIdx}`),
                  name: String(ex.name),
                  english_name: String(ex.english_name || ex.name),
                  category: (ex.category as ExerciseCategory) || 'plyometrics',
                  sport_tags: [profile.sport],
                  required_equipment: String(ex.required_equipment || 'body weight'),
                  video_url: (ex.video_url as string) || null,
                  execution_cues: Array.isArray(ex.execution_cues) ? (ex.execution_cues as string[]) : [],
                  biomechanical_pattern: String(ex.biomechanical_pattern || ex.category || 'vertical_triple_extension'),
                },
              };
            }),
          } satisfies WorkoutPlan;
        });
      }
    } catch {
      // Fallback to local intelligent generator
    }
  }

  // Deterministic sports-science microcycle generator
  const pool = buildEligiblePool(profile);
  const blueprints = SPORT_BLUEPRINTS[profile.sport];
  const trainingDates = chooseTrainingDates(weekDates, profile, calendarEvents);

  const sportLoadDateSet = new Set(
    calendarEvents
      .filter((e) => !e.isExplodeLab && (e.isSportLoad || isSportLoadEvent(e.summary)))
      .map((e) => e.date)
  );

  // Also include user's declared match_days
  for (const d of weekDates) {
    const weekday = new Date(`${d}T12:00:00`).getDay();
    if (profile.match_days.includes(weekday)) {
      sportLoadDateSet.add(d);
    }
  }

  const plans: WorkoutPlan[] = trainingDates.map((dateStr, idx) => {
    const bp = blueprints[idx % blueprints.length];
    const planId = `plan-${dateStr}-${idx}`;

    // Check if tomorrow has a match / heavy sport event
    const nextDay = new Date(`${dateStr}T12:00:00`);
    nextDay.setDate(nextDay.getDate() + 1);
    const nextDayStr = formatLocalDate(nextDay);
    const isPreMatchDay = sportLoadDateSet.has(nextDayStr);

    const nextDayEvent = calendarEvents.find(
      (e) => e.date === nextDayStr && !e.isExplodeLab && (e.isSportLoad || isSportLoadEvent(e.summary))
    );

    const usedInSession = new Set<string>();
    const exercises: WorkoutExercise[] = [];

    bp.categories.forEach((cat, exIdx) => {
      const picked = pickBestExercise(
        pool,
        cat,
        profile.sport,
        usedInSession,
        isPreMatchDay || profile.sensitive_zones.length > 0
      );
      if (!picked) return;
      usedInSession.add(picked.id);

      const baseSets = isPreMatchDay ? 2 : cat === 'core' ? 3 : 4;
      const reps =
        cat === 'plyometrics'
          ? isPreMatchDay
            ? '4 reps'
            : '6 reps'
          : cat === 'acceleration'
            ? '15s'
            : cat === 'core'
              ? '30s'
              : '6 reps';
      const rest = cat === 'core' ? 45 : isPreMatchDay ? 75 : cat === 'plyometrics' ? 105 : 90;
      const targetWeight =
        picked.required_equipment === 'dumbbell'
          ? Math.round((profile.weight_kg * 0.16) / 2) * 2
          : picked.required_equipment === 'kettlebell'
            ? Math.round((profile.weight_kg * 0.2) / 2) * 2
            : picked.required_equipment === 'barbell'
              ? Math.round((profile.weight_kg * 0.65) / 2.5) * 2.5
              : null;

      exercises.push({
        id: `${planId}-ex-${exIdx}`,
        plan_id: planId,
        exercise_id: picked.id,
        exercise: picked,
        order_index: exIdx,
        sets: baseSets,
        reps_or_time: reps,
        rest_seconds: rest,
        target_weight_kg: targetWeight,
        actual_weight_kg: targetWeight,
        actual_reps: reps,
        set_logs: makeSetLogs(baseSets, targetWeight, reps),
        completed: false,
      });
    });

    // Find an open evening slot avoiding personal calendar conflicts
    const dayPersonal = calendarEvents.filter((e) => e.date === dateStr && !e.isExplodeLab);
    const preferredSlots = [
      { start: '18:00', end: '18:50' },
      { start: '19:30', end: '20:20' },
      { start: '08:00', end: '08:50' },
      { start: '17:00', end: '17:50' },
    ];
    const freeSlot =
      preferredSlots.find(
        (slot) =>
          !dayPersonal.some((ev) => !(slot.end <= ev.startTime || slot.start >= ev.endTime))
      ) || preferredSlots[0];

    return {
      id: planId,
      user_id: profile.id,
      scheduled_date: dateStr,
      scheduled_start_time: freeSlot.start,
      scheduled_end_time: freeSlot.end,
      google_event_id: null,
      title: isPreMatchDay ? `${bp.title} (Activación Pre-Partido)` : bp.title,
      focus: isPreMatchDay
        ? 'Carga de piernas reducida · Reactividad neural y core'
        : bp.focus,
      status: 'pending',
      fatigue_score: null,
      intensity_adjusted: isPreMatchDay,
      adjustment_reason: isPreMatchDay
        ? `Intensidad de piernas reducida automáticamente por "${nextDayEvent?.summary || 'Partido / Entreno técnico'}" al día siguiente.`
        : null,
      exercises,
    };
  });

  // Warm up ExerciseDB GIFs asynchronously in background for the first session
  if (plans[0]) {
    Promise.all(
      plans[0].exercises.map(async (item) => {
        const media = await resolveExerciseMedia(item.exercise);
        if (media.video_url) {
          item.exercise.video_url = media.video_url;
        }
      })
    ).catch(() => {});
  }

  return plans;
}

export async function substituteExerciseForMissingEquipment(
  currentWorkoutExercise: WorkoutExercise,
  profile: Profile,
  excludedEquipment: string[]
): Promise<WorkoutExercise> {
  // Try LLM Edge Function first when Supabase is configured
  if (supabase) {
    try {
      const { data, error } = await supabase.functions.invoke('substitute-exercise', {
        body: {
          currentExercise: currentWorkoutExercise.exercise,
          profile,
          excludedEquipment,
        },
      });

      if (!error && data?.name) {
        const replacementExercise: ExerciseLibraryItem = {
          id: data.exercise_id || `sub-${Date.now()}`,
          name: data.name,
          english_name: data.english_name || data.name,
          category: data.category || currentWorkoutExercise.exercise.category,
          sport_tags: [profile.sport],
          required_equipment: data.required_equipment || 'body weight',
          video_url: data.video_url || null,
          execution_cues: data.execution_cues || currentWorkoutExercise.exercise.execution_cues,
          biomechanical_pattern:
            data.biomechanical_pattern || currentWorkoutExercise.exercise.biomechanical_pattern,
        };

        if (!replacementExercise.video_url) {
          const media = await resolveExerciseMedia(replacementExercise);
          replacementExercise.video_url = media.video_url;
        }

        return {
          ...currentWorkoutExercise,
          exercise_id: replacementExercise.id,
          exercise: replacementExercise,
          target_weight_kg: data.target_weight_kg ?? null,
          actual_weight_kg: data.target_weight_kg ?? null,
          set_logs: makeSetLogs(
            currentWorkoutExercise.sets,
            data.target_weight_kg ?? null,
            currentWorkoutExercise.reps_or_time
          ),
          completed: false,
          substitution_note:
            data.substitution_note ||
            `Sustituido manteniendo estímulo ${replacementExercise.biomechanical_pattern.replace(/_/g, ' ')}.`,
        };
      }
    } catch {
      // Fallback to local biomechanical substitution
    }
  }

  // Local intelligent biomechanical matcher
  const updatedProfile: Profile = { ...profile, excluded_equipment: excludedEquipment };
  const pool = buildEligiblePool(updatedProfile).filter(
    (ex) => ex.id !== currentWorkoutExercise.exercise.id
  );

  // 1st priority: exact same biomechanical pattern
  let match = pool.find(
    (ex) => ex.biomechanical_pattern === currentWorkoutExercise.exercise.biomechanical_pattern
  );
  // 2nd priority: same category
  if (!match) {
    match = pool.find((ex) => ex.category === currentWorkoutExercise.exercise.category);
  }
  // 3rd priority: safe bodyweight athletic exercise
  if (!match) {
    match =
      ATHLETIC_CATALOG.find(
        (ex) =>
          ex.required_equipment === 'body weight' &&
          ex.category === currentWorkoutExercise.exercise.category &&
          ex.id !== currentWorkoutExercise.exercise.id
      ) || ATHLETIC_CATALOG[0];
  }

  const enrichedMatch: ExerciseLibraryItem = { ...match };
  const media = await resolveExerciseMedia(enrichedMatch);
  if (media.video_url) {
    enrichedMatch.video_url = media.video_url;
  }

  const newWeight =
    enrichedMatch.required_equipment === 'body weight' ? null : currentWorkoutExercise.target_weight_kg;

  return {
    ...currentWorkoutExercise,
    exercise_id: enrichedMatch.id,
    exercise: enrichedMatch,
    target_weight_kg: newWeight,
    actual_weight_kg: newWeight,
    set_logs: makeSetLogs(currentWorkoutExercise.sets, newWeight, currentWorkoutExercise.reps_or_time),
    completed: false,
    substitution_note: `Material "${currentWorkoutExercise.exercise.required_equipment}" excluido. Reemplazado manteniendo el mismo estímulo biomecánico (${enrichedMatch.required_equipment === 'body weight' ? 'sin material' : enrichedMatch.required_equipment}).`,
  };
}
