-- Forma seed data (development / `supabase db reset` only — also runnable
-- once in the hosted SQL editor as postgres to populate the shared library).
-- Global rows have user_id = null and are read-only for authenticated users.
-- Idempotent: safe to run repeatedly.

-- ---------------------------------------------------------------------------
-- Muscle groups (reference data)
-- ---------------------------------------------------------------------------
insert into public.muscle_groups (name, slug) values
  ('Chest', 'chest'),
  ('Back', 'back'),
  ('Shoulders', 'shoulders'),
  ('Biceps', 'biceps'),
  ('Triceps', 'triceps'),
  ('Forearms', 'forearms'),
  ('Quadriceps', 'quadriceps'),
  ('Hamstrings', 'hamstrings'),
  ('Glutes', 'glutes'),
  ('Calves', 'calves'),
  ('Core', 'core'),
  ('Upper traps', 'upper-traps'),
  ('Lats', 'lats'),
  ('Neck', 'neck')
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- Global exercise library (user_id = null)
-- ---------------------------------------------------------------------------
insert into public.exercises (user_id, name, description, equipment, difficulty) values
  (null, 'Barbell Bench Press', 'Main pressing movement for chest strength and mass.', 'Barbell', 'intermediate'),
  (null, 'Back Squat', 'Compound lower-body lift targeting quads, glutes and core.', 'Barbell', 'intermediate'),
  (null, 'Deadlift', 'Hip-hinge lift for posterior chain strength.', 'Barbell', 'advanced'),
  (null, 'Overhead Press', 'Standing barbell press for shoulders and triceps.', 'Barbell', 'intermediate'),
  (null, 'Bent-Over Row', 'Rowing movement for the upper back and lats.', 'Barbell', 'intermediate'),
  (null, 'Pull-Up', 'Bodyweight vertical pull for lats and biceps.', 'Pull-up bar', 'advanced'),
  (null, 'Romanian Deadlift', 'Hip-hinge accessory emphasizing hamstrings and glutes.', 'Barbell', 'intermediate'),
  (null, 'Plank', 'Isometric core stability hold.', 'Bodyweight', 'beginner'),
  (null, 'Biceps Curl', 'Isolation curl for the biceps brachii.', 'Dumbbell', 'beginner'),
  (null, 'Triceps Pushdown', 'Cable isolation movement for the triceps.', 'Cable machine', 'beginner')
on conflict do nothing;

-- Secondary muscles for the seeded exercises.
insert into public.exercise_secondary_muscles (exercise_id, muscle_group_id)
select e.id, m.id
from public.exercises e
join public.muscle_groups m on m.slug = any (array['shoulders', 'triceps'])
where e.user_id is null and e.name = 'Barbell Bench Press'
on conflict do nothing;

insert into public.exercise_secondary_muscles (exercise_id, muscle_group_id)
select e.id, m.id
from public.exercises e
join public.muscle_groups m on m.slug = any (array['glutes', 'hamstrings', 'core'])
where e.user_id is null and e.name = 'Back Squat'
on conflict do nothing;

insert into public.exercise_secondary_muscles (exercise_id, muscle_group_id)
select e.id, m.id
from public.exercises e
join public.muscle_groups m on m.slug = any (array['glutes', 'upper-traps', 'forearms'])
where e.user_id is null and e.name = 'Deadlift'
on conflict do nothing;

insert into public.exercise_secondary_muscles (exercise_id, muscle_group_id)
select e.id, m.id
from public.exercises e
join public.muscle_groups m on m.slug = any (array['triceps', 'upper-traps', 'core'])
where e.user_id is null and e.name = 'Overhead Press'
on conflict do nothing;

insert into public.exercise_secondary_muscles (exercise_id, muscle_group_id)
select e.id, m.id
from public.exercises e
join public.muscle_groups m on m.slug = any (array['biceps', 'lats', 'forearms'])
where e.user_id is null and e.name = 'Bent-Over Row'
on conflict do nothing;

insert into public.exercise_secondary_muscles (exercise_id, muscle_group_id)
select e.id, m.id
from public.exercises e
join public.muscle_groups m on m.slug = any (array['biceps', 'forearms'])
where e.user_id is null and e.name = 'Pull-Up'
on conflict do nothing;

insert into public.exercise_secondary_muscles (exercise_id, muscle_group_id)
select e.id, m.id
from public.exercises e
join public.muscle_groups m on m.slug = any (array['glutes', 'core'])
where e.user_id is null and e.name = 'Romanian Deadlift'
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Global food library (user_id = null). Macros are per serving_size/serving_unit.
-- ---------------------------------------------------------------------------
insert into public.food_items
  (user_id, name, brand, serving_size, serving_unit, calories_kcal, protein_g, carbs_g, fat_g)
values
  (null, 'Rolled oats', null, 80, 'g', 303, 10.4, 54.4, 5.2),
  (null, 'Chicken breast', null, 150, 'g', 248, 46.5, 0, 5.4),
  (null, 'Egg', null, 50, 'g', 78, 6.3, 0.6, 5.3),
  (null, 'White rice (cooked)', null, 150, 'g', 195, 3.6, 42.3, 0.5),
  (null, 'Banana', null, 120, 'g', 107, 1.3, 27.4, 0.4),
  (null, 'Greek yogurt (0%)', null, 170, 'g', 100, 17.3, 6.1, 0.7),
  (null, 'Olive oil', null, 10, 'ml', 88, 0, 0, 10),
  (null, 'Whey protein', null, 30, 'g', 120, 24, 3, 2)
on conflict do nothing;
