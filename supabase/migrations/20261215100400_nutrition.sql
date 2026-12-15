-- Forma migration 5: nutrition — food library, meal plans, planned meals,
-- meal logs. food_items follows the exercises model: user_id IS NULL =
-- global library row (read-only for authenticated), otherwise user-owned.

-- ---------------------------------------------------------------------------
-- food_items
-- ---------------------------------------------------------------------------
create table public.food_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete cascade,
  name text not null,
  brand text,
  serving_size numeric(8, 2) not null check (serving_size > 0),
  serving_unit text not null default 'g',
  calories_kcal numeric(8, 1) check (calories_kcal is null or calories_kcal >= 0),
  protein_g numeric(7, 2) check (protein_g is null or protein_g >= 0),
  carbs_g numeric(7, 2) check (carbs_g is null or carbs_g >= 0),
  fat_g numeric(7, 2) check (fat_g is null or fat_g >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_food_items_updated_at
  before update on public.food_items
  for each row execute function public.set_updated_at();

create unique index food_items_global_name_key
  on public.food_items (lower(name)) where user_id is null;
create unique index food_items_user_name_key
  on public.food_items (user_id, lower(name)) where user_id is not null;
create index food_items_user_id_idx on public.food_items (user_id);

alter table public.food_items enable row level security;

grant select, insert, update, delete on public.food_items to authenticated;

create policy "food_items_select_visible" on public.food_items
  for select to authenticated
  using (user_id is null or auth.uid() = user_id);

create policy "food_items_insert_own" on public.food_items
  for insert to authenticated
  with check (auth.uid() = user_id);

create policy "food_items_update_own" on public.food_items
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "food_items_delete_own" on public.food_items
  for delete to authenticated
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- meal_plans
-- ---------------------------------------------------------------------------
create table public.meal_plans (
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

create trigger trg_meal_plans_updated_at
  before update on public.meal_plans
  for each row execute function public.set_updated_at();

create index meal_plans_user_id_idx on public.meal_plans (user_id);
create index meal_plans_user_status_idx on public.meal_plans (user_id, status);

alter table public.meal_plans enable row level security;

grant select, insert, update, delete on public.meal_plans to authenticated;

create policy "meal_plans_select_own" on public.meal_plans
  for select to authenticated
  using (auth.uid() = user_id);

create policy "meal_plans_insert_own" on public.meal_plans
  for insert to authenticated
  with check (auth.uid() = user_id);

create policy "meal_plans_update_own" on public.meal_plans
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "meal_plans_delete_own" on public.meal_plans
  for delete to authenticated
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- planned_meals (a meal slot on a specific date within a meal plan)
-- ---------------------------------------------------------------------------
create table public.planned_meals (
  id uuid primary key default gen_random_uuid(),
  meal_plan_id uuid not null references public.meal_plans (id) on delete cascade,
  meal_type text not null check (
    meal_type in ('breakfast', 'lunch', 'dinner', 'snack', 'other')
  ),
  planned_date date not null,
  title text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (meal_plan_id, planned_date, sort_order)
);

create trigger trg_planned_meals_updated_at
  before update on public.planned_meals
  for each row execute function public.set_updated_at();

create index planned_meals_plan_idx on public.planned_meals (meal_plan_id);
create index planned_meals_date_idx on public.planned_meals (planned_date);

alter table public.planned_meals enable row level security;

grant select, insert, update, delete on public.planned_meals to authenticated;

create policy "planned_meals_select_own_plan" on public.planned_meals
  for select to authenticated
  using (
    exists (
      select 1 from public.meal_plans p
      where p.id = planned_meals.meal_plan_id and p.user_id = auth.uid()
    )
  );

create policy "planned_meals_insert_own_plan" on public.planned_meals
  for insert to authenticated
  with check (
    exists (
      select 1 from public.meal_plans p
      where p.id = planned_meals.meal_plan_id and p.user_id = auth.uid()
    )
  );

create policy "planned_meals_update_own_plan" on public.planned_meals
  for update to authenticated
  using (
    exists (
      select 1 from public.meal_plans p
      where p.id = planned_meals.meal_plan_id and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.meal_plans p
      where p.id = planned_meals.meal_plan_id and p.user_id = auth.uid()
    )
  );

create policy "planned_meals_delete_own_plan" on public.planned_meals
  for delete to authenticated
  using (
    exists (
      select 1 from public.meal_plans p
      where p.id = planned_meals.meal_plan_id and p.user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- planned_meal_items
-- ---------------------------------------------------------------------------
create table public.planned_meal_items (
  id uuid primary key default gen_random_uuid(),
  planned_meal_id uuid not null references public.planned_meals (id) on delete cascade,
  food_item_id uuid not null references public.food_items (id) on delete restrict,
  quantity numeric(8, 2) not null default 1 check (quantity > 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_planned_meal_items_updated_at
  before update on public.planned_meal_items
  for each row execute function public.set_updated_at();

create index planned_meal_items_meal_idx on public.planned_meal_items (planned_meal_id);
create index planned_meal_items_food_idx on public.planned_meal_items (food_item_id);

alter table public.planned_meal_items enable row level security;

grant select, insert, update, delete on public.planned_meal_items to authenticated;

create policy "planned_meal_items_select_own_plan" on public.planned_meal_items
  for select to authenticated
  using (
    exists (
      select 1
      from public.planned_meals pm
      join public.meal_plans p on p.id = pm.meal_plan_id
      where pm.id = planned_meal_items.planned_meal_id and p.user_id = auth.uid()
    )
  );

create policy "planned_meal_items_insert_own_plan" on public.planned_meal_items
  for insert to authenticated
  with check (
    exists (
      select 1
      from public.planned_meals pm
      join public.meal_plans p on p.id = pm.meal_plan_id
      where pm.id = planned_meal_items.planned_meal_id and p.user_id = auth.uid()
    )
    and exists (
      select 1 from public.food_items f
      where f.id = planned_meal_items.food_item_id
        and (f.user_id is null or f.user_id = auth.uid())
    )
  );

create policy "planned_meal_items_update_own_plan" on public.planned_meal_items
  for update to authenticated
  using (
    exists (
      select 1
      from public.planned_meals pm
      join public.meal_plans p on p.id = pm.meal_plan_id
      where pm.id = planned_meal_items.planned_meal_id and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.planned_meals pm
      join public.meal_plans p on p.id = pm.meal_plan_id
      where pm.id = planned_meal_items.planned_meal_id and p.user_id = auth.uid()
    )
    and exists (
      select 1 from public.food_items f
      where f.id = planned_meal_items.food_item_id
        and (f.user_id is null or f.user_id = auth.uid())
    )
  );

create policy "planned_meal_items_delete_own_plan" on public.planned_meal_items
  for delete to authenticated
  using (
    exists (
      select 1
      from public.planned_meals pm
      join public.meal_plans p on p.id = pm.meal_plan_id
      where pm.id = planned_meal_items.planned_meal_id and p.user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- meal_logs (what was actually eaten, independent of any plan)
-- ---------------------------------------------------------------------------
create table public.meal_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  logged_at timestamptz not null default now(),
  meal_type text not null check (
    meal_type in ('breakfast', 'lunch', 'dinner', 'snack', 'other')
  ),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_meal_logs_updated_at
  before update on public.meal_logs
  for each row execute function public.set_updated_at();

create index meal_logs_user_logged_idx on public.meal_logs (user_id, logged_at desc);

alter table public.meal_logs enable row level security;

grant select, insert, update, delete on public.meal_logs to authenticated;

create policy "meal_logs_select_own" on public.meal_logs
  for select to authenticated
  using (auth.uid() = user_id);

create policy "meal_logs_insert_own" on public.meal_logs
  for insert to authenticated
  with check (auth.uid() = user_id);

create policy "meal_logs_update_own" on public.meal_logs
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "meal_logs_delete_own" on public.meal_logs
  for delete to authenticated
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- meal_log_items
-- ---------------------------------------------------------------------------
create table public.meal_log_items (
  id uuid primary key default gen_random_uuid(),
  meal_log_id uuid not null references public.meal_logs (id) on delete cascade,
  food_item_id uuid not null references public.food_items (id) on delete restrict,
  quantity numeric(8, 2) not null default 1 check (quantity > 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_meal_log_items_updated_at
  before update on public.meal_log_items
  for each row execute function public.set_updated_at();

create index meal_log_items_log_idx on public.meal_log_items (meal_log_id);
create index meal_log_items_food_idx on public.meal_log_items (food_item_id);

alter table public.meal_log_items enable row level security;

grant select, insert, update, delete on public.meal_log_items to authenticated;

create policy "meal_log_items_select_own_log" on public.meal_log_items
  for select to authenticated
  using (
    exists (
      select 1 from public.meal_logs l
      where l.id = meal_log_items.meal_log_id and l.user_id = auth.uid()
    )
  );

create policy "meal_log_items_insert_own_log" on public.meal_log_items
  for insert to authenticated
  with check (
    exists (
      select 1 from public.meal_logs l
      where l.id = meal_log_items.meal_log_id and l.user_id = auth.uid()
    )
    and exists (
      select 1 from public.food_items f
      where f.id = meal_log_items.food_item_id
        and (f.user_id is null or f.user_id = auth.uid())
    )
  );

create policy "meal_log_items_update_own_log" on public.meal_log_items
  for update to authenticated
  using (
    exists (
      select 1 from public.meal_logs l
      where l.id = meal_log_items.meal_log_id and l.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.meal_logs l
      where l.id = meal_log_items.meal_log_id and l.user_id = auth.uid()
    )
    and exists (
      select 1 from public.food_items f
      where f.id = meal_log_items.food_item_id
        and (f.user_id is null or f.user_id = auth.uid())
    )
  );

create policy "meal_log_items_delete_own_log" on public.meal_log_items
  for delete to authenticated
  using (
    exists (
      select 1 from public.meal_logs l
      where l.id = meal_log_items.meal_log_id and l.user_id = auth.uid()
    )
  );
