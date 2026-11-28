-- ExplodeLab PostgreSQL Schema & Row Level Security (Supabase)
create extension if not exists "pgcrypto";

-- 1. PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  weight_kg numeric(5,2),
  height_cm numeric(5,2),
  sport text not null default 'football' check (sport in ('badminton', 'football', 'basketball', 'other')),
  training_days_per_week smallint not null default 3 check (training_days_per_week between 1 and 7),
  match_days jsonb not null default '[]'::jsonb,
  equipment_tier text not null default 'none' check (equipment_tier in ('none', 'portable', 'dumbbells', 'bands', 'full_gym')),
  excluded_equipment jsonb not null default '[]'::jsonb,
  sensitive_zones jsonb not null default '[]'::jsonb,
  injuries_notes text default '',
  calendar_sync_approved boolean not null default false,
  google_refresh_token text,
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. BENCHMARKS
create table if not exists public.benchmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  date date not null default current_date,
  vertical_jump_cm numeric(5,2),
  sprint_10m_sec numeric(5,3),
  agility_test_sec numeric(5,3),
  is_manual_entry boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_benchmarks_user_date on public.benchmarks(user_id, date desc);

-- 3. EXERCISES LIBRARY
create table if not exists public.exercises_library (
  id uuid primary key default gen_random_uuid(),
  external_exercise_id text unique,
  name text not null,
  english_name text,
  category text not null check (category in ('plyometrics', 'acceleration', 'cod_agility', 'explosive_strength', 'core')),
  sport_tags text[] not null default '{}',
  required_equipment text not null default 'body weight',
  video_url text,
  execution_cues jsonb not null default '[]'::jsonb,
  biomechanical_pattern text,
  created_at timestamptz not null default now()
);

create index if not exists idx_exercises_category on public.exercises_library(category);
create index if not exists idx_exercises_equipment on public.exercises_library(required_equipment);

-- 4. WORKOUT PLANS
create table if not exists public.workout_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  scheduled_date date not null,
  scheduled_start_time time default '18:00',
  scheduled_end_time time default '18:50',
  google_event_id text,
  title text not null,
  focus text not null,
  status text not null default 'pending' check (status in ('pending', 'completed', 'rescheduled')),
  fatigue_score smallint check (fatigue_score between 1 and 10),
  intensity_adjusted boolean not null default false,
  adjustment_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_workout_plans_user_date on public.workout_plans(user_id, scheduled_date);
create unique index if not exists idx_workout_plans_google_event
  on public.workout_plans(user_id, google_event_id)
  where google_event_id is not null;

-- 5. WORKOUT EXERCISES
create table if not exists public.workout_exercises (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.workout_plans(id) on delete cascade,
  exercise_id uuid not null references public.exercises_library(id),
  order_index smallint not null default 0,
  sets smallint not null default 3 check (sets between 1 and 12),
  reps_or_time text not null,
  rest_seconds smallint not null default 90 check (rest_seconds between 15 and 300),
  target_weight_kg numeric(6,2),
  actual_weight_kg numeric(6,2),
  actual_reps text,
  set_logs jsonb not null default '[]'::jsonb,
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_workout_exercises_plan on public.workout_exercises(plan_id, order_index);

-- AUTO-UPDATE TIMESTAMPS
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_workout_plans_updated_at on public.workout_plans;
create trigger trg_workout_plans_updated_at
  before update on public.workout_plans
  for each row execute function public.set_updated_at();

drop trigger if exists trg_workout_exercises_updated_at on public.workout_exercises;
create trigger trg_workout_exercises_updated_at
  before update on public.workout_exercises
  for each row execute function public.set_updated_at();

-- AUTO-CREATE PROFILE ON SIGNUP
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ROW LEVEL SECURITY
alter table public.profiles enable row level security;
alter table public.benchmarks enable row level security;
alter table public.exercises_library enable row level security;
alter table public.workout_plans enable row level security;
alter table public.workout_exercises enable row level security;

-- Profiles policies
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Benchmarks policies
create policy "Users manage own benchmarks"
  on public.benchmarks for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Exercises library policies (shared catalog, authenticated read + cache insert)
create policy "Anyone authenticated can read exercises"
  on public.exercises_library for select
  to authenticated, anon
  using (true);

create policy "Authenticated users can cache ExerciseDB exercises"
  on public.exercises_library for insert
  to authenticated
  with check (true);

-- Workout plans policies
create policy "Users manage own workout plans"
  on public.workout_plans for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Workout exercises policies
create policy "Users manage exercises in own workout plans"
  on public.workout_exercises for all
  using (
    exists (
      select 1 from public.workout_plans wp
      where wp.id = workout_exercises.plan_id
        and wp.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.workout_plans wp
      where wp.id = workout_exercises.plan_id
        and wp.user_id = auth.uid()
    )
  );
