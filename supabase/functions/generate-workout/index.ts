import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const EXERCISEDB_BASE = 'https://oss.exercisedb.dev/api/v1';

async function resolveExerciseMedia(englishName: string): Promise<{
  external_exercise_id: string | null;
  video_url: string | null;
  execution_cues: string[];
}> {
  try {
    const res = await fetch(`${EXERCISEDB_BASE}/exercises/search?q=${encodeURIComponent(englishName)}&limit=3`);
    if (!res.ok) return { external_exercise_id: null, video_url: null, execution_cues: [] };
    const payload = await res.json();
    const list = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.data?.exercises)
        ? payload.data.exercises
        : Array.isArray(payload?.data)
          ? payload.data
          : [];
    const hit = list[0];
    if (!hit) return { external_exercise_id: null, video_url: null, execution_cues: [] };
    return {
      external_exercise_id: hit.exerciseId || hit.id || null,
      video_url: hit.gifUrl || null,
      execution_cues: (hit.instructions || []).slice(0, 3).map((s: string) => s.replace(/^Step:\d+\s*/i, '').trim()),
    };
  } catch {
    return { external_exercise_id: null, video_url: null, execution_cues: [] };
  }
}

async function callLLM(systemPrompt: string, userPrompt: string): Promise<string> {
  const geminiKey = Deno.env.get('GEMINI_API_KEY');
  if (geminiKey) {
    const model = Deno.env.get('GEMINI_MODEL') || 'gemini-2.5-flash';
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.35,
          },
        }),
      }
    );
    if (!res.ok) throw new Error(`Gemini error: ${res.status}`);
    const data = await res.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  }

  const openAiKey = Deno.env.get('OPENAI_API_KEY');
  if (openAiKey) {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${openAiKey}`,
      },
      body: JSON.stringify({
        model: Deno.env.get('OPENAI_MODEL') || 'gpt-4o-mini',
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.35,
      }),
    });
    if (!res.ok) throw new Error(`OpenAI error: ${res.status}`);
    const data = await res.json();
    return data.choices?.[0]?.message?.content || '{}';
  }

  throw new Error('Configure GEMINI_API_KEY or OPENAI_API_KEY in Supabase Edge Function secrets.');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { profile, calendarEvents = [], weekStartDate } = await req.json();

    const systemPrompt = `Eres un preparador físico de élite especializado en rendimiento deportivo funcional (pliometría, aceleración, cambios de dirección COD, potencia reactiva).
NUNCA diseñes rutinas de culturismo ni hipertrofia aislada.
Responde EXCLUSIVAMENTE en JSON válido con la estructura:
{
  "sessions": [
    {
      "scheduled_date": "YYYY-MM-DD",
      "scheduled_start_time": "18:00",
      "scheduled_end_time": "18:50",
      "title": "string",
      "focus": "string",
      "intensity_adjusted": boolean,
      "adjustment_reason": "string | null",
      "exercises": [
        {
          "name": "Nombre en español",
          "english_name": "Short English ExerciseDB search term e.g. jump squat",
          "category": "plyometrics | acceleration | cod_agility | explosive_strength | core",
          "required_equipment": "body weight | dumbbell | resistance band | box | kettlebell | barbell",
          "biomechanical_pattern": "string",
          "sets": 3,
          "reps_or_time": "6 reps | 20s",
          "rest_seconds": 90,
          "target_weight_kg": null,
          "execution_cues": ["cue 1", "cue 2", "cue 3"]
        }
      ]
    }
  ]
}
Reglas estrictas:
- Respeta excluded_equipment y equipment_tier: jamás prescribas material excluido.
- Respeta sensitive_zones e injuries_notes modificando impacto y ángulo articular.
- Si el día siguiente hay un evento con palabra clave Partido/Entreno/Torneo en calendarEvents, baja intensidad de piernas (intensity_adjusted=true, menos volumen pliométrico, enfoque reactividad ligera/core).`;

    const userPrompt = JSON.stringify({
      weekStartDate,
      profile,
      calendarEvents,
    });

    const raw = await callLLM(systemPrompt, userPrompt);
    const parsed = JSON.parse(raw);

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const supabase = supabaseUrl && serviceKey ? createClient(supabaseUrl, serviceKey) : null;

    for (const session of parsed.sessions || []) {
      for (const ex of session.exercises || []) {
        let cached: { id?: string; video_url?: string | null; execution_cues?: string[] } | null = null;
        if (supabase) {
          const { data } = await supabase
            .from('exercises_library')
            .select('id, video_url, execution_cues')
            .ilike('english_name', `%${ex.english_name}%`)
            .limit(1)
            .maybeSingle();
          cached = data;
        }

        if (cached?.video_url) {
          ex.exercise_id = cached.id;
          ex.video_url = cached.video_url;
        } else {
          const media = await resolveExerciseMedia(ex.english_name || ex.name);
          ex.video_url = media.video_url;
          if (supabase && media.external_exercise_id) {
            const { data: inserted } = await supabase
              .from('exercises_library')
              .upsert(
                {
                  external_exercise_id: media.external_exercise_id,
                  name: ex.name,
                  english_name: ex.english_name,
                  category: ex.category,
                  sport_tags: [profile.sport],
                  required_equipment: ex.required_equipment,
                  video_url: media.video_url,
                  execution_cues: ex.execution_cues?.length ? ex.execution_cues : media.execution_cues,
                  biomechanical_pattern: ex.biomechanical_pattern,
                },
                { onConflict: 'external_exercise_id' }
              )
              .select('id')
              .single();
            if (inserted) ex.exercise_id = inserted.id;
          }
        }
      }
    }

    return new Response(JSON.stringify(parsed), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Generation error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
