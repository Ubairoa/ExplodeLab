import { supabase } from '../lib/supabase';
import type { ExerciseCategory, ExerciseLibraryItem, SportType } from '../types';

const EXERCISEDB_BASE =
  (import.meta.env.VITE_EXERCISEDB_API_URL as string | undefined) ||
  'https://oss.exercisedb.dev/api/v1';

const GIF_CACHE_KEY = 'explodelab_exercisedb_cache_v1';

interface ExerciseDbRawItem {
  exerciseId?: string;
  id?: string;
  name: string;
  gifUrl?: string;
  equipments?: string[];
  equipment?: string;
  instructions?: string[];
}

interface CachedExerciseMedia {
  external_exercise_id: string | null;
  video_url: string | null;
  execution_cues: string[];
  required_equipment?: string;
}

function readCache(): Record<string, CachedExerciseMedia> {
  try {
    const raw = localStorage.getItem(GIF_CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeCache(cache: Record<string, CachedExerciseMedia>) {
  try {
    localStorage.setItem(GIF_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage quota errors
  }
}

function extractExerciseList(payload: unknown): ExerciseDbRawItem[] {
  if (Array.isArray(payload)) return payload as ExerciseDbRawItem[];
  const obj = payload as Record<string, unknown> | null;
  if (!obj) return [];
  if (Array.isArray(obj.data)) return obj.data as ExerciseDbRawItem[];
  const nested = obj.data as Record<string, unknown> | undefined;
  if (nested && Array.isArray(nested.exercises)) {
    return nested.exercises as ExerciseDbRawItem[];
  }
  return [];
}

export async function searchExerciseDb(query: string, limit = 6): Promise<ExerciseDbRawItem[]> {
  try {
    const url = `${EXERCISEDB_BASE}/exercises/search?q=${encodeURIComponent(query)}&limit=${limit}`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const payload = await res.json();
    return extractExerciseList(payload);
  } catch {
    return [];
  }
}

export async function listExerciseDbExercises(limit = 100): Promise<ExerciseDbRawItem[]> {
  try {
    const res = await fetch(`${EXERCISEDB_BASE}/exercises?limit=${limit}`);
    if (!res.ok) return [];
    const payload = await res.json();
    return extractExerciseList(payload);
  } catch {
    return [];
  }
}

export async function listExerciseDbEquipments(): Promise<string[]> {
  try {
    const res = await fetch(`${EXERCISEDB_BASE}/exercises/equipments`);
    if (!res.ok) return [];
    const payload = await res.json();
    const list = Array.isArray(payload) ? payload : payload?.data || [];
    return list.map((item: string | { name?: string }) =>
      typeof item === 'string' ? item : item.name || ''
    ).filter(Boolean);
  } catch {
    return [];
  }
}

export async function resolveExerciseMedia(
  exercise: ExerciseLibraryItem
): Promise<{ video_url: string | null; execution_cues: string[]; external_exercise_id?: string | null }> {
  if (exercise.video_url) {
    return {
      video_url: exercise.video_url,
      execution_cues: exercise.execution_cues,
      external_exercise_id: exercise.external_exercise_id,
    };
  }

  const key = (exercise.english_name || exercise.name).toLowerCase().trim();
  const cache = readCache();
  if (cache[key] && cache[key].video_url) {
    return {
      video_url: cache[key].video_url,
      execution_cues:
        exercise.execution_cues.length > 0 ? exercise.execution_cues : cache[key].execution_cues,
      external_exercise_id: cache[key].external_exercise_id,
    };
  }

  // Try searching with full english_name first, then fallback to primary keyword
  let hits = await searchExerciseDb(key, 4);
  if (hits.length === 0 && key.includes(' ')) {
    const keyword = key.split(' ').slice(-1)[0];
    hits = await searchExerciseDb(keyword, 4);
  }

  const best = hits.find((h) => Boolean(h.gifUrl)) || hits[0];
  if (!best) {
    return { video_url: null, execution_cues: exercise.execution_cues };
  }

  const cues = (best.instructions || [])
    .slice(0, 3)
    .map((step) => step.replace(/^Step:\d+\s*/i, '').trim())
    .filter(Boolean);

  const resolved: CachedExerciseMedia = {
    external_exercise_id: best.exerciseId || best.id || null,
    video_url: best.gifUrl || null,
    execution_cues: cues,
    required_equipment: (best.equipments?.[0] || best.equipment || exercise.required_equipment).toLowerCase(),
  };

  cache[key] = resolved;
  writeCache(cache);

  // Persist into Supabase exercises_library cache when connected
  if (supabase && resolved.external_exercise_id && resolved.video_url) {
    supabase
      .from('exercises_library')
      .upsert(
        {
          external_exercise_id: resolved.external_exercise_id,
          name: exercise.name,
          english_name: exercise.english_name,
          category: exercise.category,
          sport_tags: exercise.sport_tags,
          required_equipment: resolved.required_equipment || exercise.required_equipment,
          video_url: resolved.video_url,
          execution_cues: exercise.execution_cues.length ? exercise.execution_cues : resolved.execution_cues,
          biomechanical_pattern: exercise.biomechanical_pattern,
        },
        { onConflict: 'external_exercise_id' }
      )
      .then(() => {});
  }

  return {
    video_url: resolved.video_url,
    execution_cues: exercise.execution_cues.length > 0 ? exercise.execution_cues : resolved.execution_cues,
    external_exercise_id: resolved.external_exercise_id,
  };
}

export async function seedExercisesFromApi(): Promise<ExerciseLibraryItem[]> {
  if (supabase) {
    try {
      const { data } = await supabase.functions.invoke('seed-exercises');
      if (data?.seeded) {
        const { data: rows } = await supabase.from('exercises_library').select('*').limit(80);
        if (rows && rows.length > 0) return rows as ExerciseLibraryItem[];
      }
    } catch {
      // Fallback to direct client fetch
    }
  }

  const seedQueries: Array<{ q: string; cat: ExerciseCategory; pattern: string }> = [
    { q: 'jump', cat: 'plyometrics', pattern: 'vertical_triple_extension' },
    { q: 'lunge', cat: 'cod_agility', pattern: 'unilateral_deceleration' },
    { q: 'squat', cat: 'explosive_strength', pattern: 'bilateral_lower_power' },
    { q: 'sprint', cat: 'acceleration', pattern: 'horizontal_acceleration' },
    { q: 'plank', cat: 'core', pattern: 'anti_extension_core' },
    { q: 'step', cat: 'cod_agility', pattern: 'unilateral_drive' },
  ];

  const results: ExerciseLibraryItem[] = [];
  const seen = new Set<string>();

  await Promise.all(
    seedQueries.map(async ({ q, cat, pattern }) => {
      const items = await searchExerciseDb(q, 5);
      for (const item of items) {
        const extId = item.exerciseId || item.id;
        if (!extId || seen.has(extId)) continue;
        seen.add(extId);
        results.push({
          id: `edb-${extId}`,
          external_exercise_id: extId,
          name: item.name,
          english_name: item.name,
          category: cat,
          sport_tags: ['badminton', 'football', 'basketball'] as SportType[],
          required_equipment: (item.equipments?.[0] || item.equipment || 'body weight').toLowerCase(),
          video_url: item.gifUrl || null,
          execution_cues: (item.instructions || [])
            .slice(0, 3)
            .map((s) => s.replace(/^Step:\d+\s*/i, '').trim()),
          biomechanical_pattern: pattern,
        });
      }
    })
  );

  return results;
}
