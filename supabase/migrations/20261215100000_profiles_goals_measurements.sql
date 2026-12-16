-- Forma migration 1: user profiles, fitness goals, body measurements.
-- Ownership model: every user-owned row carries user_id -> profiles(id),
-- profiles.id = auth.users.id (1:1). RLS restricts all access to the owner.

-- Keep updated_at current on every table that has it.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  avatar_url text,
  height_cm numeric(5, 1) check (height_cm is null or height_cm > 0),
  date_of_birth date,
  timezone text not null default 'UTC',
  -- Reminder preferences (Settings). Per-reminder overrides live in reminders.
  reminders_enabled boolean not null default true,
  reminder_lead_minutes integer not null default 15 check (reminder_lead_minutes >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;

grant select, insert, update, delete on public.profiles to authenticated;

create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using (auth.uid() = id);

create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check (auth.uid() = id);

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "profiles_delete_own" on public.profiles
  for delete to authenticated
  using (auth.uid() = id);

-- Auto-create a profile row whenever a new auth user signs up, so no
-- account can exist without one even if the app flow is interrupted.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- fitness_goals
-- ---------------------------------------------------------------------------
create table public.fitness_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (
    type in ('lose_weight', 'maintain', 'gain_muscle', 'strength', 'endurance', 'habit')
  ),
  target_value numeric(10, 2) check (target_value is null or target_value > 0),
  target_unit text,
  target_date date,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_fitness_goals_updated_at
  before update on public.fitness_goals
  for each row execute function public.set_updated_at();

create index fitness_goals_user_id_idx on public.fitness_goals (user_id);
create index fitness_goals_user_active_idx on public.fitness_goals (user_id, is_active);

alter table public.fitness_goals enable row level security;

grant select, insert, update, delete on public.fitness_goals to authenticated;

create policy "fitness_goals_select_own" on public.fitness_goals
  for select to authenticated
  using (auth.uid() = user_id);

create policy "fitness_goals_insert_own" on public.fitness_goals
  for insert to authenticated
  with check (auth.uid() = user_id);

create policy "fitness_goals_update_own" on public.fitness_goals
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "fitness_goals_delete_own" on public.fitness_goals
  for delete to authenticated
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- body_measurements
-- ---------------------------------------------------------------------------
create table public.body_measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  measured_at timestamptz not null default now(),
  weight_kg numeric(6, 2) check (weight_kg is null or weight_kg > 0),
  body_fat_pct numeric(4, 1) check (body_fat_pct is null or (body_fat_pct >= 0 and body_fat_pct <= 100)),
  waist_cm numeric(5, 1) check (waist_cm is null or waist_cm >= 0),
  chest_cm numeric(5, 1) check (chest_cm is null or chest_cm >= 0),
  arm_cm numeric(5, 1) check (arm_cm is null or arm_cm >= 0),
  thigh_cm numeric(5, 1) check (thigh_cm is null or thigh_cm >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_body_measurements_updated_at
  before update on public.body_measurements
  for each row execute function public.set_updated_at();

create index body_measurements_user_measured_idx
  on public.body_measurements (user_id, measured_at desc);

alter table public.body_measurements enable row level security;

grant select, insert, update, delete on public.body_measurements to authenticated;

create policy "body_measurements_select_own" on public.body_measurements
  for select to authenticated
  using (auth.uid() = user_id);

create policy "body_measurements_insert_own" on public.body_measurements
  for insert to authenticated
  with check (auth.uid() = user_id);

create policy "body_measurements_update_own" on public.body_measurements
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "body_measurements_delete_own" on public.body_measurements
  for delete to authenticated
  using (auth.uid() = user_id);
