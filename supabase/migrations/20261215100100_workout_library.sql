-- Forma migration 2: workout library — muscle groups and exercises.
-- muscle_groups is a shared reference table (read-only for authenticated).
-- exercises: user_id IS NULL = global/shared library row (read-only for
-- authenticated users, managed via seed/service role); user_id = owner for
-- user-created exercises.

-- ---------------------------------------------------------------------------
-- muscle_groups (reference data)
-- ---------------------------------------------------------------------------
create table public.muscle_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_muscle_groups_updated_at
  before update on public.muscle_groups
  for each row execute function public.set_updated_at();

alter table public.muscle_groups enable row level security;

grant select on public.muscle_groups to authenticated;

create policy "muscle_groups_select_authenticated" on public.muscle_groups
  for select to authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- exercises
-- ---------------------------------------------------------------------------
create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete cascade,
  -- The main muscle worked. Additional muscles go in exercise_secondary_muscles.
  primary_muscle_group_id uuid references public.muscle_groups (id) on delete restrict,
  name text not null,
  description text,
  instructions text,
  equipment text,
  difficulty text check (
    difficulty is null or difficulty in ('beginner', 'intermediate', 'advanced')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_exercises_updated_at
  before update on public.exercises
  for each row execute function public.set_updated_at();

-- One global row per name; one row per name per user (case-insensitive).
create unique index exercises_global_name_key
  on public.exercises (lower(name)) where user_id is null;
create unique index exercises_user_name_key
  on public.exercises (user_id, lower(name)) where user_id is not null;
create index exercises_user_id_idx on public.exercises (user_id);
create index exercises_primary_muscle_idx on public.exercises (primary_muscle_group_id);

alter table public.exercises enable row level security;

grant select, insert, update, delete on public.exercises to authenticated;

create policy "exercises_select_visible" on public.exercises
  for select to authenticated
  using (user_id is null or auth.uid() = user_id);

create policy "exercises_insert_own" on public.exercises
  for insert to authenticated
  with check (auth.uid() = user_id);

create policy "exercises_update_own" on public.exercises
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "exercises_delete_own" on public.exercises
  for delete to authenticated
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- exercise_secondary_muscles (join: exercise -> secondary muscle groups)
-- The primary muscle is exercises.primary_muscle_group_id; this table
-- stores the additional muscles an exercise also works.
-- ---------------------------------------------------------------------------
create table public.exercise_secondary_muscles (
  exercise_id uuid not null references public.exercises (id) on delete cascade,
  muscle_group_id uuid not null references public.muscle_groups (id) on delete cascade,
  primary key (exercise_id, muscle_group_id)
);

create index exercise_secondary_muscles_muscle_idx
  on public.exercise_secondary_muscles (muscle_group_id);

alter table public.exercise_secondary_muscles enable row level security;

grant select, insert, delete on public.exercise_secondary_muscles to authenticated;

create policy "exercise_secondary_select_visible_exercise" on public.exercise_secondary_muscles
  for select to authenticated
  using (
    exists (
      select 1 from public.exercises e
      where e.id = exercise_secondary_muscles.exercise_id
        and (e.user_id is null or e.user_id = auth.uid())
    )
  );

create policy "exercise_secondary_insert_own_exercise" on public.exercise_secondary_muscles
  for insert to authenticated
  with check (
    exists (
      select 1 from public.exercises e
      where e.id = exercise_secondary_muscles.exercise_id
        and e.user_id = auth.uid()
    )
  );

create policy "exercise_secondary_delete_own_exercise" on public.exercise_secondary_muscles
  for delete to authenticated
  using (
    exists (
      select 1 from public.exercises e
      where e.id = exercise_secondary_muscles.exercise_id
        and e.user_id = auth.uid()
    )
  );
