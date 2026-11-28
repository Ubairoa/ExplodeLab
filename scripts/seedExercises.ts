/**
 * Local CLI seed script: fetches functional athletic exercises from ExerciseDB Open API
 * and upserts them into Supabase `exercises_library`.
 * Usage: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npm run seed:exercises
 */
import { createClient } from '@supabase/supabase-js';

const EXERCISEDB_BASE = process.env.VITE_EXERCISEDB_API_URL || 'https://oss.exercisedb.dev/api/v1';

const QUERIES = [
  { query: 'jump', category: 'plyometrics', sport_tags: ['basketball', 'badminton', 'football'], pattern: 'vertical_triple_extension' },
  { query: 'lunge', category: 'cod_agility', sport_tags: ['badminton', 'football', 'basketball'], pattern: 'unilateral_deceleration' },
  { query: 'squat', category: 'explosive_strength', sport_tags: ['football', 'basketball', 'badminton'], pattern: 'bilateral_lower_power' },
  { query: 'sprint', category: 'acceleration', sport_tags: ['football', 'basketball', 'badminton'], pattern: 'horizontal_acceleration' },
  { query: 'plank', category: 'core', sport_tags: ['badminton', 'football', 'basketball'], pattern: 'anti_extension_core' },
  { query: 'step', category: 'cod_agility', sport_tags: ['badminton', 'basketball', 'football'], pattern: 'unilateral_drive' },
] as const;

async function main() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Define SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY before running seed:exercises.');
  }

  const supabase = createClient(url, key);
  const seen = new Set<string>();
  const rows: Record<string, unknown>[] = [];

  for (const item of QUERIES) {
    const res = await fetch(`${EXERCISEDB_BASE}/exercises/search?q=${encodeURIComponent(item.query)}&limit=12`);
    if (!res.ok) continue;
    const json = await res.json();
    const list = Array.isArray(json) ? json : json?.data?.exercises || json?.data || [];

    for (const ex of list) {
      const extId = ex.exerciseId || ex.id;
      if (!extId || seen.has(extId)) continue;
      seen.add(extId);

      rows.push({
        external_exercise_id: extId,
        name: ex.name,
        english_name: ex.name,
        category: item.category,
        sport_tags: item.sport_tags,
        required_equipment: (ex.equipments?.[0] || ex.equipment || 'body weight').toLowerCase(),
        video_url: ex.gifUrl || null,
        execution_cues: (ex.instructions || []).slice(0, 3).map((s: string) => s.replace(/^Step:\d+\s*/i, '').trim()),
        biomechanical_pattern: item.pattern,
      });
    }
  }

  const { error } = await supabase.from('exercises_library').upsert(rows, {
    onConflict: 'external_exercise_id',
  });
  if (error) throw error;
  console.log(`Seeded ${rows.length} exercises from ExerciseDB Open API.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
