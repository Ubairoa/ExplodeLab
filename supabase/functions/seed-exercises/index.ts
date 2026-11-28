import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const EXERCISEDB_BASE = 'https://oss.exercisedb.dev/api/v1';

const SEED_QUERIES: Array<{
  query: string;
  category: 'plyometrics' | 'acceleration' | 'cod_agility' | 'explosive_strength' | 'core';
  sport_tags: string[];
  pattern: string;
}> = [
  { query: 'jump', category: 'plyometrics', sport_tags: ['basketball', 'badminton', 'football'], pattern: 'vertical_triple_extension' },
  { query: 'lunge', category: 'cod_agility', sport_tags: ['badminton', 'football', 'basketball'], pattern: 'unilateral_deceleration' },
  { query: 'squat', category: 'explosive_strength', sport_tags: ['football', 'basketball', 'badminton'], pattern: 'bilateral_lower_power' },
  { query: 'sprint', category: 'acceleration', sport_tags: ['football', 'basketball', 'badminton'], pattern: 'horizontal_acceleration' },
  { query: 'plank', category: 'core', sport_tags: ['badminton', 'football', 'basketball'], pattern: 'anti_extension_core' },
  { query: 'step', category: 'cod_agility', sport_tags: ['badminton', 'basketball', 'football'], pattern: 'unilateral_drive' },
];

interface ExerciseDBItem {
  exerciseId?: string;
  id?: string;
  name: string;
  gifUrl?: string;
  equipments?: string[];
  equipment?: string;
  instructions?: string[];
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const rowsToUpsert: Record<string, unknown>[] = [];
    const seenIds = new Set<string>();

    for (const seed of SEED_QUERIES) {
      const res = await fetch(`${EXERCISEDB_BASE}/exercises/search?q=${encodeURIComponent(seed.query)}&limit=12`);
      if (!res.ok) continue;

      const payload = await res.json();
      const items: ExerciseDBItem[] = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.data?.exercises)
          ? payload.data.exercises
          : Array.isArray(payload?.data)
            ? payload.data
            : [];

      for (const item of items) {
        const extId = item.exerciseId || item.id;
        if (!extId || seenIds.has(extId)) continue;
        seenIds.add(extId);

        const equipment = item.equipments?.[0] || item.equipment || 'body weight';
        const cues = (item.instructions || []).slice(0, 3).map((step) =>
          step.replace(/^Step:\d+\s*/i, '').trim()
        );

        rowsToUpsert.push({
          external_exercise_id: extId,
          name: item.name,
          english_name: item.name,
          category: seed.category,
          sport_tags: seed.sport_tags,
          required_equipment: equipment.toLowerCase(),
          video_url: item.gifUrl || null,
          execution_cues: cues.length > 0 ? cues : [
            'Mantén el core activo y la columna neutra.',
            'Prioriza la máxima velocidad en la fase concéntrica.',
            'Controla el aterrizaje absorbiendo el impacto con cadera y tobillo.',
          ],
          biomechanical_pattern: seed.pattern,
        });
      }
    }

    if (rowsToUpsert.length > 0) {
      const { error } = await supabase
        .from('exercises_library')
        .upsert(rowsToUpsert, { onConflict: 'external_exercise_id' });
      if (error) throw error;
    }

    return new Response(
      JSON.stringify({
        seeded: rowsToUpsert.length,
        attribution: 'Exercise media powered by AscendAPI / ExerciseDB',
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Seed failed' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
