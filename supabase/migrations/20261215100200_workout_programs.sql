-- Forma migration 3: training programs, program days, and exercises in a day.
-- A program is a structured plan (e.g. Push/Pull/Legs, Upper/Lower, Full Body,
-- or fully custom): days with prescribed exercises, sets/reps/target weights.
-- Ownership is inherited: days belong to programs, program-exercises belong
-- to days. Their RLS policies check ownership through the parent chain.

-- ---------------------------------------------------------------------------
-- workout_programs
-- ---------------------------------------------------------------------------
create table public.workout_programs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  description text,
  -- What the program is built around: 'strength', 'muscle_gain', 'fat_loss',
  -- 'endurance', 'general_fitness', or a free-text custom goal.
  goal text,
  experience_level text check (
    experience_level is null or experience_level in ('beginner', 'intermediate', 'advanced')
  ),
  -- Planned length in weeks; null = open-ended.
  duration_weeks integer check (duration_weeks is null or duration_weeks > 0),
  -- Slug of the built-in structure the program was created from
  -- ('push_pull_legs', 'upper_lower', 'full_body', 'beginner_gym', ...),
  -- null = fully custom.
  template_slug text,
  status text not null default 'draft' check (
    status in ('draft', 'active', 'paused', 'completed', 'archived')
  ),
  start_date date,
  end_date date check (end_date is null or start_date is null or end_date >= start_date),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_workout_programs_updated_at
  before update on public.workout_programs
  for each row execute function public.set_updated_at();

create index workout_programs_user_id_idx on public.workout_programs (user_id);
create index workout_programs_user_status_idx on public.workout_programs (user_id, status);

alter table public.workout_programs enable row level security;

grant select, insert, update, delete on public.workout_programs to authenticated;

create policy "workout_programs_select_own" on public.workout_programs
  for select to authenticated
  using (auth.uid() = user_id);

create policy "workout_programs_insert_own" on public.workout_programs
  for insert to authenticated
  with check (auth.uid() = user_id);

create policy "workout_programs_update_own" on public.workout_programs
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "workout_programs_delete_own" on public.workout_programs
  for delete to authenticated
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- program_days (one program day per weekday; day_of_week ISO: 1=Mon..7=Sun)
-- ---------------------------------------------------------------------------
create table public.program_days (
  id uuid primary key default gen_random_uuid(),
  workout_program_id uuid not null references public.workout_programs (id) on delete cascade,
  day_of_week integer not null check (day_of_week between 1 and 7),
  title text,
  notes text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workout_program_id, day_of_week, sort_order)
);

create trigger trg_program_days_updated_at
  before update on public.program_days
  for each row execute function public.set_updated_at();

create index program_days_program_idx on public.program_days (workout_program_id);

alter table public.program_days enable row level security;

grant select, insert, update, delete on public.program_days to authenticated;

create policy "program_days_select_own_program" on public.program_days
  for select to authenticated
  using (
    exists (
      select 1 from public.workout_programs p
      where p.id = program_days.workout_program_id and p.user_id = auth.uid()
    )
  );

create policy "program_days_insert_own_program" on public.program_days
  for insert to authenticated
  with check (
    exists (
      select 1 from public.workout_programs p
      where p.id = program_days.workout_program_id and p.user_id = auth.uid()
    )
  );

create policy "program_days_update_own_program" on public.program_days
  for update to authenticated
  using (
    exists (
      select 1 from public.workout_programs p
      where p.id = program_days.workout_program_id and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.workout_programs p
      where p.id = program_days.workout_program_id and p.user_id = auth.uid()
    )
  );

create policy "program_days_delete_own_program" on public.program_days
  for delete to authenticated
  using (
    exists (
      select 1 from public.workout_programs p
      where p.id = program_days.workout_program_id and p.user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- program_exercises (prescription slots within a program day)
-- ---------------------------------------------------------------------------
create table public.program_exercises (
  id uuid primary key default gen_random_uuid(),
  program_day_id uuid not null references public.program_days (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete restrict,
  sets_target integer check (sets_target is null or sets_target > 0),
  reps_target integer check (reps_target is null or reps_target >= 0),
  target_weight_kg numeric(7, 2) check (target_weight_kg is null or target_weight_kg >= 0),
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  rest_seconds integer check (rest_seconds is null or rest_seconds >= 0),
  notes text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (program_day_id, sort_order)
);

create trigger trg_program_exercises_updated_at
  before update on public.program_exercises
  for each row execute function public.set_updated_at();

create index program_exercises_day_idx on public.program_exercises (program_day_id);
create index program_exercises_exercise_idx on public.program_exercises (exercise_id);

alter table public.program_exercises enable row level security;

grant select, insert, update, delete on public.program_exercises to authenticated;

-- Ownership via day -> program; the referenced exercise must also be visible
-- to the user (global or their own) on writes.
create policy "program_exercises_select_own_program" on public.program_exercises
  for select to authenticated
  using (
    exists (
      select 1
      from public.program_days d
      join public.workout_programs p on p.id = d.workout_program_id
      where d.id = program_exercises.program_day_id and p.user_id = auth.uid()
    )
  );

create policy "program_exercises_insert_own_program" on public.program_exercises
  for insert to authenticated
  with check (
    exists (
      select 1
      from public.program_days d
      join public.workout_programs p on p.id = d.workout_program_id
      where d.id = program_exercises.program_day_id and p.user_id = auth.uid()
    )
    and exists (
      select 1 from public.exercises e
      where e.id = program_exercises.exercise_id
        and (e.user_id is null or e.user_id = auth.uid())
    )
  );

create policy "program_exercises_update_own_program" on public.program_exercises
  for update to authenticated
  using (
    exists (
      select 1
      from public.program_days d
      join public.workout_programs p on p.id = d.workout_program_id
      where d.id = program_exercises.program_day_id and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.program_days d
      join public.workout_programs p on p.id = d.workout_program_id
      where d.id = program_exercises.program_day_id and p.user_id = auth.uid()
    )
    and exists (
      select 1 from public.exercises e
      where e.id = program_exercises.exercise_id
        and (e.user_id is null or e.user_id = auth.uid())
    )
  );

create policy "program_exercises_delete_own_program" on public.program_exercises
  for delete to authenticated
  using (
    exists (
      select 1
      from public.program_days d
      join public.workout_programs p on p.id = d.workout_program_id
      where d.id = program_exercises.program_day_id and p.user_id = auth.uid()
    )
  );
