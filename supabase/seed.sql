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

-- Primary muscle for each seeded exercise.
update public.exercises e set primary_muscle_group_id = m.id
from public.muscle_groups m
where e.user_id is null and e.name = 'Barbell Bench Press' and m.slug = 'chest';

update public.exercises e set primary_muscle_group_id = m.id
from public.muscle_groups m
where e.user_id is null and e.name = 'Back Squat' and m.slug = 'quadriceps';

update public.exercises e set primary_muscle_group_id = m.id
from public.muscle_groups m
where e.user_id is null and e.name = 'Deadlift' and m.slug = 'glutes';

update public.exercises e set primary_muscle_group_id = m.id
from public.muscle_groups m
where e.user_id is null and e.name = 'Overhead Press' and m.slug = 'shoulders';

update public.exercises e set primary_muscle_group_id = m.id
from public.muscle_groups m
where e.user_id is null and e.name = 'Bent-Over Row' and m.slug = 'back';

update public.exercises e set primary_muscle_group_id = m.id
from public.muscle_groups m
where e.user_id is null and e.name = 'Pull-Up' and m.slug = 'lats';

update public.exercises e set primary_muscle_group_id = m.id
from public.muscle_groups m
where e.user_id is null and e.name = 'Romanian Deadlift' and m.slug = 'hamstrings';

update public.exercises e set primary_muscle_group_id = m.id
from public.muscle_groups m
where e.user_id is null and e.name = 'Plank' and m.slug = 'core';

update public.exercises e set primary_muscle_group_id = m.id
from public.muscle_groups m
where e.user_id is null and e.name = 'Biceps Curl' and m.slug = 'biceps';

update public.exercises e set primary_muscle_group_id = m.id
from public.muscle_groups m
where e.user_id is null and e.name = 'Triceps Pushdown' and m.slug = 'triceps';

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
