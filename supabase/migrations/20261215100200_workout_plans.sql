-- Forma migration 3: workout plans, plan days, and exercises in a day.
-- Ownership is inherited: days belong to plans, plan-exercises belong to
-- days. Their RLS policies check ownership through the parent chain.

-- ---------------------------------------------------------------------------
-- workout_plans
-- ---------------------------------------------------------------------------
create table public.workout_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  description text,
  status text not null default 'draft' check (status in ('draft', 'active', 'archived')),
  start_date date,
  end_date date check (end_date is null or start_date is null or end_date >= start_date),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_workout_plans_updated_at
  before update on public.workout_plans
  for each row execute function public.set_updated_at();

create index workout_plans_user_id_idx on public.workout_plans (user_id);
create index workout_plans_user_status_idx on public.workout_plans (user_id, status);

alter table public.workout_plans enable row level security;

grant select, insert, update, delete on public.workout_plans to authenticated;

create policy "workout_plans_select_own" on public.workout_plans
  for select to authenticated
  using (auth.uid() = user_id);

create policy "workout_plans_insert_own" on public.workout_plans
  for insert to authenticated
  with check (auth.uid() = user_id);

create policy "workout_plans_update_own" on public.workout_plans
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "workout_plans_delete_own" on public.workout_plans
  for delete to authenticated
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- workout_days (one plan day per weekday; day_of_week uses ISO: 1=Mon..7=Sun)
-- ---------------------------------------------------------------------------
create table public.workout_days (
  id uuid primary key default gen_random_uuid(),
  workout_plan_id uuid not null references public.workout_plans (id) on delete cascade,
  day_of_week integer not null check (day_of_week between 1 and 7),
  title text,
  notes text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workout_plan_id, day_of_week, sort_order)
);

create trigger trg_workout_days_updated_at
  before update on public.workout_days
  for each row execute function public.set_updated_at();

create index workout_days_plan_idx on public.workout_days (workout_plan_id);

alter table public.workout_days enable row level security;

grant select, insert, update, delete on public.workout_days to authenticated;

create policy "workout_days_select_own_plan" on public.workout_days
  for select to authenticated
  using (
    exists (
      select 1 from public.workout_plans p
      where p.id = workout_days.workout_plan_id and p.user_id = auth.uid()
    )
  );

create policy "workout_days_insert_own_plan" on public.workout_days
  for insert to authenticated
  with check (
    exists (
      select 1 from public.workout_plans p
      where p.id = workout_days.workout_plan_id and p.user_id = auth.uid()
    )
  );

create policy "workout_days_update_own_plan" on public.workout_days
  for update to authenticated
  using (
    exists (
      select 1 from public.workout_plans p
      where p.id = workout_days.workout_plan_id and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.workout_plans p
      where p.id = workout_days.workout_plan_id and p.user_id = auth.uid()
    )
  );

create policy "workout_days_delete_own_plan" on public.workout_days
  for delete to authenticated
  using (
    exists (
      select 1 from public.workout_plans p
      where p.id = workout_days.workout_plan_id and p.user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- workout_day_exercises (prescription slots within a plan day)
-- ---------------------------------------------------------------------------
create table public.workout_day_exercises (
  id uuid primary key default gen_random_uuid(),
  workout_day_id uuid not null references public.workout_days (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete restrict,
  sets_target integer check (sets_target is null or sets_target > 0),
  reps_target integer check (reps_target is null or reps_target >= 0),
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  rest_seconds integer check (rest_seconds is null or rest_seconds >= 0),
  notes text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workout_day_id, sort_order)
);

create trigger trg_workout_day_exercises_updated_at
  before update on public.workout_day_exercises
  for each row execute function public.set_updated_at();

create index workout_day_exercises_day_idx on public.workout_day_exercises (workout_day_id);
create index workout_day_exercises_exercise_idx on public.workout_day_exercises (exercise_id);

alter table public.workout_day_exercises enable row level security;

grant select, insert, update, delete on public.workout_day_exercises to authenticated;

-- Ownership via day -> plan; the referenced exercise must also be visible
-- to the user (global or their own) on writes.
create policy "workout_day_exercises_select_own_plan" on public.workout_day_exercises
  for select to authenticated
  using (
    exists (
      select 1
      from public.workout_days d
      join public.workout_plans p on p.id = d.workout_plan_id
      where d.id = workout_day_exercises.workout_day_id and p.user_id = auth.uid()
    )
  );

create policy "workout_day_exercises_insert_own_plan" on public.workout_day_exercises
  for insert to authenticated
  with check (
    exists (
      select 1
      from public.workout_days d
      join public.workout_plans p on p.id = d.workout_plan_id
      where d.id = workout_day_exercises.workout_day_id and p.user_id = auth.uid()
    )
    and exists (
      select 1 from public.exercises e
      where e.id = workout_day_exercises.exercise_id
        and (e.user_id is null or e.user_id = auth.uid())
    )
  );

create policy "workout_day_exercises_update_own_plan" on public.workout_day_exercises
  for update to authenticated
  using (
    exists (
      select 1
      from public.workout_days d
      join public.workout_plans p on p.id = d.workout_plan_id
      where d.id = workout_day_exercises.workout_day_id and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.workout_days d
      join public.workout_plans p on p.id = d.workout_plan_id
      where d.id = workout_day_exercises.workout_day_id and p.user_id = auth.uid()
    )
    and exists (
      select 1 from public.exercises e
      where e.id = workout_day_exercises.exercise_id
        and (e.user_id is null or e.user_id = auth.uid())
    )
  );

create policy "workout_day_exercises_delete_own_plan" on public.workout_day_exercises
  for delete to authenticated
  using (
    exists (
      select 1
      from public.workout_days d
      join public.workout_plans p on p.id = d.workout_plan_id
      where d.id = workout_day_exercises.workout_day_id and p.user_id = auth.uid()
    )
  );
