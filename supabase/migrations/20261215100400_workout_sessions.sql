-- Forma migration 5: performed workout sessions, their exercises and sets.
-- Scheduled intent lives in workout_programs/program_days (migration 3)
-- and workout_schedules (migration 4); this migration records what
-- actually happened, and when it happened.

-- ---------------------------------------------------------------------------
-- workout_sessions
-- ---------------------------------------------------------------------------
create table public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  workout_program_id uuid references public.workout_programs (id) on delete set null,
  program_day_id uuid references public.program_days (id) on delete set null,
  workout_schedule_id uuid references public.workout_schedules (id) on delete set null,
  title text,
  scheduled_date date,
  started_at timestamptz,
  completed_at timestamptz check (
    completed_at is null or started_at is null or completed_at >= started_at
  ),
  status text not null default 'planned' check (
    status in ('planned', 'in_progress', 'completed', 'skipped', 'cancelled')
  ),
  perceived_exertion integer check (
    perceived_exertion is null or (perceived_exertion between 1 and 10)
  ),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_workout_sessions_updated_at
  before update on public.workout_sessions
  for each row execute function public.set_updated_at();

create index workout_sessions_user_idx on public.workout_sessions (user_id);
create index workout_sessions_user_date_idx
  on public.workout_sessions (user_id, scheduled_date desc);
create index workout_sessions_program_idx on public.workout_sessions (workout_program_id);
create index workout_sessions_schedule_idx on public.workout_sessions (workout_schedule_id);

alter table public.workout_sessions enable row level security;

grant select, insert, update, delete on public.workout_sessions to authenticated;

create policy "workout_sessions_select_own" on public.workout_sessions
  for select to authenticated
  using (auth.uid() = user_id);

create policy "workout_sessions_insert_own" on public.workout_sessions
  for insert to authenticated
  with check (auth.uid() = user_id);

create policy "workout_sessions_update_own" on public.workout_sessions
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "workout_sessions_delete_own" on public.workout_sessions
  for delete to authenticated
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- workout_session_exercises
-- ---------------------------------------------------------------------------
create table public.workout_session_exercises (
  id uuid primary key default gen_random_uuid(),
  workout_session_id uuid not null references public.workout_sessions (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete restrict,
  sort_order integer not null default 0,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workout_session_id, sort_order)
);

create trigger trg_workout_session_exercises_updated_at
  before update on public.workout_session_exercises
  for each row execute function public.set_updated_at();

create index workout_session_exercises_session_idx
  on public.workout_session_exercises (workout_session_id);
create index workout_session_exercises_exercise_idx
  on public.workout_session_exercises (exercise_id);

alter table public.workout_session_exercises enable row level security;

grant select, insert, update, delete on public.workout_session_exercises to authenticated;

create policy "workout_session_exercises_select_own_session" on public.workout_session_exercises
  for select to authenticated
  using (
    exists (
      select 1 from public.workout_sessions s
      where s.id = workout_session_exercises.workout_session_id
        and s.user_id = auth.uid()
    )
  );

create policy "workout_session_exercises_insert_own_session" on public.workout_session_exercises
  for insert to authenticated
  with check (
    exists (
      select 1 from public.workout_sessions s
      where s.id = workout_session_exercises.workout_session_id
        and s.user_id = auth.uid()
    )
    and exists (
      select 1 from public.exercises e
      where e.id = workout_session_exercises.exercise_id
        and (e.user_id is null or e.user_id = auth.uid())
    )
  );

create policy "workout_session_exercises_update_own_session" on public.workout_session_exercises
  for update to authenticated
  using (
    exists (
      select 1 from public.workout_sessions s
      where s.id = workout_session_exercises.workout_session_id
        and s.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.workout_sessions s
      where s.id = workout_session_exercises.workout_session_id
        and s.user_id = auth.uid()
    )
    and exists (
      select 1 from public.exercises e
      where e.id = workout_session_exercises.exercise_id
        and (e.user_id is null or e.user_id = auth.uid())
    )
  );

create policy "workout_session_exercises_delete_own_session" on public.workout_session_exercises
  for delete to authenticated
  using (
    exists (
      select 1 from public.workout_sessions s
      where s.id = workout_session_exercises.workout_session_id
        and s.user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- workout_sets
-- ---------------------------------------------------------------------------
create table public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  workout_session_exercise_id uuid not null
    references public.workout_session_exercises (id) on delete cascade,
  set_number integer not null check (set_number > 0),
  reps integer check (reps is null or reps >= 0),
  weight_kg numeric(7, 2) check (weight_kg is null or weight_kg >= 0),
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  rest_seconds integer check (rest_seconds is null or rest_seconds >= 0),
  is_completed boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workout_session_exercise_id, set_number)
);

create trigger trg_workout_sets_updated_at
  before update on public.workout_sets
  for each row execute function public.set_updated_at();

create index workout_sets_session_exercise_idx
  on public.workout_sets (workout_session_exercise_id);

alter table public.workout_sets enable row level security;

grant select, insert, update, delete on public.workout_sets to authenticated;

create policy "workout_sets_select_own_session" on public.workout_sets
  for select to authenticated
  using (
    exists (
      select 1
      from public.workout_session_exercises se
      join public.workout_sessions s on s.id = se.workout_session_id
      where se.id = workout_sets.workout_session_exercise_id
        and s.user_id = auth.uid()
    )
  );

create policy "workout_sets_insert_own_session" on public.workout_sets
  for insert to authenticated
  with check (
    exists (
      select 1
      from public.workout_session_exercises se
      join public.workout_sessions s on s.id = se.workout_session_id
      where se.id = workout_sets.workout_session_exercise_id
        and s.user_id = auth.uid()
    )
  );

create policy "workout_sets_update_own_session" on public.workout_sets
  for update to authenticated
  using (
    exists (
      select 1
      from public.workout_session_exercises se
      join public.workout_sessions s on s.id = se.workout_session_id
      where se.id = workout_sets.workout_session_exercise_id
        and s.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.workout_session_exercises se
      join public.workout_sessions s on s.id = se.workout_session_id
      where se.id = workout_sets.workout_session_exercise_id
        and s.user_id = auth.uid()
    )
  );

create policy "workout_sets_delete_own_session" on public.workout_sets
  for delete to authenticated
  using (
    exists (
      select 1
      from public.workout_session_exercises se
      join public.workout_sessions s on s.id = se.workout_session_id
      where se.id = workout_sets.workout_session_exercise_id
        and s.user_id = auth.uid()
    )
  );
