# ExplodeLab — Functional Athletic Performance PWA

Progressive Web App mobile-first enfocada en **rendimiento deportivo funcional** (pliometría, aceleración, cambios de dirección COD, reactividad y potencia específica para bádminton, fútbol y baloncesto).

## Stack
- **Frontend:** React 19 + Vite + TypeScript + Tailwind CSS v4 (PWA instalable con `manifest.json` y Service Worker).
- **Backend / DB / Auth:** Supabase (PostgreSQL con RLS, Google OAuth 2.0 con permisos de Calendar, Edge Functions).
- **Media de ejercicios:** [ExerciseDB Open API](https://oss.exercisedb.dev/api/v1) sin API Key + caché automático en `exercises_library`.
- **Gráficos:** Recharts (benchmarks, progresión por ejercicio, carga semanal vs fatiga RPE).
- **Audio:** Web Audio API sintetizada (cero dependencias MP3) + vibración háptica.

## Estructura del Proyecto
```
explodelab/
├── public/
│   ├── manifest.json
│   ├── sw.js
│   └── icons/icon.svg
├── scripts/
│   └── seedExercises.ts
├── supabase/
│   ├── schema.sql
│   └── functions/
│       ├── generate-workout/index.ts
│       ├── substitute-exercise/index.ts
│       ├── sync-calendar/index.ts
│       └── seed-exercises/index.ts
└── src/
    ├── components/
    │   ├── analytics/ProgressDashboard.tsx
    │   ├── calendar/CalendarConsentModal.tsx
    │   ├── calendar/CalendarSyncSheet.tsx
    │   ├── home/TodayWeekView.tsx
    │   ├── onboarding/OnboardingFlow.tsx
    │   ├── onboarding/GuidedPhysicalTest.tsx
    │   ├── profile/ProfileView.tsx
    │   └── workout/SessionPlayer.tsx
    │   └── workout/RestTimerOverlay.tsx
    ├── data/exerciseCatalog.ts
    ├── lib/
    │   ├── audio.ts
    │   ├── storage.ts
    │   └── supabase.ts
    ├── services/
    │   ├── exerciseDbService.ts
    │   ├── googleCalendarService.ts
    │   └── workoutEngine.ts
    └── types/index.ts
```

## Puesta en marcha rápida
1. Copia `.env.example` a `.env` y completa tus credenciales de Supabase (opcional: si no las configuras, la app funciona en modo local interactivo).
2. Ejecuta `supabase/schema.sql` en el SQL Editor de tu proyecto Supabase.
3. Despliega las Edge Functions (`generate-workout`, `substitute-exercise`, `sync-calendar`, `seed-exercises`) y configura los secretos `GEMINI_API_KEY` (o `OPENAI_API_KEY`), `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`.
4. Inicia en desarrollo:
   ```bash
   npm install
   npm run dev
   ```

*Exercise media powered by AscendAPI / ExerciseDB*
