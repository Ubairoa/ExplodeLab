import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const EXERCISEDB_BASE = 'https://oss.exercisedb.dev/api/v1';

async function fetchExerciseDbGif(query: string) {
  try {
    const res = await fetch(`${EXERCISEDB_BASE}/exercises/search?q=${encodeURIComponent(query)}&limit=2`);
    if (!res.ok) return null;
    const payload = await res.json();
    const list = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.data?.exercises)
        ? payload.data.exercises
        : Array.isArray(payload?.data)
          ? payload.data
          : [];
    return list[0] || null;
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { currentExercise, profile, excludedEquipment } = await req.json();

    const geminiKey = Deno.env.get('GEMINI_API_KEY');
    const openAiKey = Deno.env.get('OPENAI_API_KEY');

    const prompt = `Sustituye este ejercicio deportivo funcional manteniendo el MISMO estímulo biomecánico (${currentExercise.biomechanical_pattern || currentExercise.category}):
Ejercicio actual: ${currentExercise.name} (${currentExercise.english_name || ''}), categoría ${currentExercise.category}, equipo no disponible: ${currentExercise.required_equipment}.
Deporte: ${profile.sport}. Nivel de equipo: ${profile.equipment_tier}. Material EXCLUIDO que NO tiene: ${JSON.stringify(excludedEquipment)}.
Lesiones/zonas sensibles: ${JSON.stringify(profile.sensitive_zones || [])} / ${profile.injuries_notes || 'ninguna'}.
Devuelve SOLO JSON:
{
  "name": "Nombre en español",
  "english_name": "English ExerciseDB search phrase",
  "category": "${currentExercise.category}",
  "required_equipment": "body weight | ...",
  "biomechanical_pattern": "${currentExercise.biomechanical_pattern || currentExercise.category}",
  "sets": ${currentExercise.sets || 3},
  "reps_or_time": "${currentExercise.reps_or_time || '8 reps'}",
  "rest_seconds": ${currentExercise.rest_seconds || 90},
  "target_weight_kg": null,
  "execution_cues": ["punto 1", "punto 2", "punto 3"],
  "substitution_note": "Por qué conserva el estímulo"
}`;

    let replacement: Record<string, unknown> | null = null;

    if (geminiKey) {
      const model = Deno.env.get('GEMINI_MODEL') || 'gemini-2.5-flash';
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0.3 },
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) replacement = JSON.parse(text);
      }
    } else if (openAiKey) {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model: Deno.env.get('OPENAI_MODEL') || 'gpt-4o-mini',
          response_format: { type: 'json_object' },
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.3,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const text = data.choices?.[0]?.message?.content;
        if (text) replacement = JSON.parse(text);
      }
    }

    if (!replacement) {
      throw new Error('No LLM provider configured for substitute-exercise');
    }

    const media = await fetchExerciseDbGif(String(replacement.english_name || replacement.name));
    if (media?.gifUrl) {
      replacement.video_url = media.gifUrl;
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (supabaseUrl && serviceKey && media?.exerciseId) {
      const supabase = createClient(supabaseUrl, serviceKey);
      const { data } = await supabase
        .from('exercises_library')
        .upsert(
          {
            external_exercise_id: media.exerciseId,
            name: replacement.name,
            english_name: replacement.english_name,
            category: replacement.category,
            sport_tags: [profile.sport],
            required_equipment: replacement.required_equipment,
            video_url: media.gifUrl,
            execution_cues: replacement.execution_cues,
            biomechanical_pattern: replacement.biomechanical_pattern,
          },
          { onConflict: 'external_exercise_id' }
        )
        .select('id')
        .single();
      if (data) replacement.exercise_id = data.id;
    }

    return new Response(JSON.stringify(replacement), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Substitution error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
