-- Forma migration 4: the workout calendar (schedules) and reminders.
-- workout_schedules is the calendar's source of truth: recurring weekly
-- entries (day_of_week 1=Mon..7=Sun) and one-off dated entries. Both the
-- weekly and monthly calendar views expand these rows in the app layer;
-- a scheduled date with no completed workout_session linked to it counts
-- as missed (see workout_sessions.workout_schedule_id, migration 5).

-- ---------------------------------------------------------------------------
-- workout_schedules
-- ---------------------------------------------------------------------------
create table public.workout_schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- Optional structure this entry comes from. All three are nullable:
  -- a day can be a rest day, a muscle-group focus with no program, a
  -- specific program day, or a free-text titled entry.
  workout_program_id uuid references public.workout_programs (id) on delete cascade,
  program_day_id uuid references public.program_days (id) on delete cascade,
  muscle_group_id uuid references public.muscle_groups (id) on delete set null,
  title text,
  is_rest_day boolean not null default false,
  -- 'weekly' repeats every week on day_of_week (optionally bounded by
  -- effective_from / recurrence_end_date); 'once' happens on scheduled_date.
  recurrence_type text not null default 'weekly' check (recurrence_type in ('weekly', 'once')),
  day_of_week integer check (day_of_week is null or day_of_week between 1 and 7),
  scheduled_date date,
  scheduled_time time,
  effective_from date,
  recurrence_end_date date check (
    recurrence_end_date is null or effective_from is null or recurrence_end_date >= effective_from
  ),
  sort_order integer not null default 0,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (recurrence_type = 'weekly' and day_of_week is not null)
    or (recurrence_type = 'once' and scheduled_date is not null)
  )
);

create trigger trg_workout_schedules_updated_at
  before update on public.workout_schedules
  for each row execute function public.set_updated_at();

create index workout_schedules_user_day_idx
  on public.workout_schedules (user_id, day_of_week);
create index workout_schedules_user_date_idx
  on public.workout_schedules (user_id, scheduled_date);
create index workout_schedules_program_idx on public.workout_schedules (workout_program_id);
create index workout_schedules_program_day_idx on public.workout_schedules (program_day_id);

alter table public.workout_schedules enable row level security;

grant select, insert, update, delete on public.workout_schedules to authenticated;

create policy "workout_schedules_select_own" on public.workout_schedules
  for select to authenticated
  using (auth.uid() = user_id);

create policy "workout_schedules_insert_own" on public.workout_schedules
  for insert to authenticated
  with check (auth.uid() = user_id);

create policy "workout_schedules_update_own" on public.workout_schedules
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "workout_schedules_delete_own" on public.workout_schedules
  for delete to authenticated
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- reminders
-- One-off reminders carry remind_at; weekly ones carry day_of_week +
-- remind_time. next_trigger_at is the materialised next fire time in the
-- user's timezone (profiles.timezone), maintained by the app; delivery is
-- Phase 5 (in-app + browser notifications). last_triggered_at is stamped
-- when a reminder fires.
-- ---------------------------------------------------------------------------
create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  workout_schedule_id uuid references public.workout_schedules (id) on delete cascade,
  title text not null,
  body text,
  reminder_type text not null default 'custom' check (
    reminder_type in ('workout', 'rest_day', 'missed_workout', 'custom')
  ),
  is_enabled boolean not null default true,
  -- 'in_app' now; 'browser' (Notification API / Web Push) arrives in Phase 5.
  channel text not null default 'in_app' check (channel in ('in_app', 'browser')),
  remind_at timestamptz,
  day_of_week integer check (day_of_week is null or day_of_week between 1 and 7),
  remind_time time,
  -- Minutes before the scheduled workout to fire; null = use the profile
  -- default (profiles.reminder_lead_minutes).
  lead_minutes integer check (lead_minutes is null or lead_minutes >= 0),
  timezone text not null default 'UTC',
  next_trigger_at timestamptz,
  last_triggered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (remind_at is not null or remind_time is not null)
);

create trigger trg_reminders_updated_at
  before update on public.reminders
  for each row execute function public.set_updated_at();

create index reminders_user_next_idx
  on public.reminders (user_id, next_trigger_at) where is_enabled;
create index reminders_schedule_idx on public.reminders (workout_schedule_id);

alter table public.reminders enable row level security;

grant select, insert, update, delete on public.reminders to authenticated;

create policy "reminders_select_own" on public.reminders
  for select to authenticated
  using (auth.uid() = user_id);

create policy "reminders_insert_own" on public.reminders
  for insert to authenticated
  with check (auth.uid() = user_id);

create policy "reminders_update_own" on public.reminders
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "reminders_delete_own" on public.reminders
  for delete to authenticated
  using (auth.uid() = user_id);
