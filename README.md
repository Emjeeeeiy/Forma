# FORMA

**Workouts. Programs. Progress. Reminders.**

> Build consistency. Track progress. Shape your potential.

FORMA is a personal fitness and gym-planning application for organizing
workouts, managing training programs, tracking physical and strength progress,
and staying consistent through reminders. It focuses **exclusively on workout
planning and fitness management** — there is no meal planning or nutrition
feature in FORMA (see [Scope change](#7-scope-change--removed-meal-planner-features)).

Status legend used below: **[Exists]** = working in the codebase today ·
**[Planned]** = specified here, built in the phase shown in the
[roadmap](#6-development-roadmap). Nothing planned is claimed as done.

---

## 1. Project overview

FORMA helps one user answer four questions:

1. _What am I training today?_ — the workout calendar.
2. _What program am I following?_ — structured programs (or a freeform week).
3. _Am I getting stronger?_ — session tracking, personal records, charts.
4. _Will I actually show up?_ — reminders for planned, rest and missed days.

Multiple users are supported; every user's data is private and isolated by
Supabase Row Level Security. The interface is responsive (desktop, tablet,
mobile), dark, minimal, and green-accented.

**Out of scope:** meal planning, food library, nutrition tracking, meal logs,
nutrition AI, social features, and coaching/marketplace features.

---

## 2. Functional requirements

### A. Dashboard

Overview of the user's fitness activity:

- Today's scheduled workout **[Exists]** (from the `/workouts` week calendar)
- Upcoming workouts **[Exists]** (next 14 days from the same expansion)
- Weekly workout completion and total completed workouts **[Exists]** (KPI strip + consistency chart)
- Active workout program **[Exists]** (read-only summary; managing programs arrives Phase 3)
- Recent workout activity **[Exists — Phase 2]**
- Progress overview (latest weight/volume highlights) **[Exists]** (12-week volume chart, body-weight trend vs goal; full Progress page is Phase 4)
- Quick action to start a workout **[Exists — Phase 2]** (dashboard button → `/workouts/new`)

The dashboard is the summary surface for all sections: KPI strip, today/upcoming schedule,
active program, volume/consistency/weight charts (Recharts), recent activity and next
reminders — each fed only by the user's actual recorded data, with an honest empty state
until the underlying feature ships. Navigation happens via the sidebar/bottom bar; there
are no shortcut cards (removed in the dashboard redesign).

### B. Workout calendar & gym planner

The primary planning surface. Users assign **muscle groups, workout routines,
program days, or rest days** to specific days — e.g. Monday Chest, Tuesday
Arms, Wednesday Back, Thursday Shoulders, Friday Legs, Saturday/Sunday Rest.
That example is illustrative only; schedules are fully customizable.

- Weekly calendar view **[Exists]** (Sun–Sat header + workout cards at the top of `/workouts`, with
  previous/next week navigation; `/calendar` redirects there)
- Monthly calendar view **[Planned — Phase 3]**
- Create schedules; assign muscle groups or specific routines **[Exists]** for
  one-off planned entries (title/muscle/time/rest); recurring-template management
  and program-day assignment arrive Phase 3 **[Planned]**
- Recurring weekly schedules with start/end bounds, plus one-off dated entries **[Exists]** (expanded in-app; a weekly occurrence dragged to another day becomes a one-off copy, template unchanged)
- Rest days **[Exists]**
- Reschedule workouts **[Exists]** (drag-and-drop between days, plus a "Move to…" menu for touch)
- Completed vs missed tracking **[Exists]** (checkbox per planned workout — completing creates/links a session; dashboard consistency chart uses the same matching)
- Upcoming-workouts list **[Exists]** (dashboard, from the same expansion)

### C. Workout tracking

Recording actual gym sessions:

- Exercise selection from the library **[Exists — Phase 2]** (global + own exercises, search/filter, create/delete own)
- Sets & reps, weight lifted (kg), rest time between sets **[Exists — Phase 2]**
- Workout duration (started/completed timestamps) and completion status **[Exists — Phase 2]**
- Personal records derived from recorded sets **[Planned — Phase 4]**
- Full workout history **[Exists — Phase 2]** (session list + per-session detail)

Example record: _Bench Press — 3 sets × 10 reps — 40 kg;
Incline Dumbbell Press — 3 × 12 — 15 kg; Chest Fly — 3 × 12 — 10 kg;
Push-ups — 3 × 15 — bodyweight._ Sessions store per-set reps/weight/rest, so
performance is comparable over time.

### D. Workout programs

Structured, reusable training plans:

- Create custom programs by goal and experience level **[Schema ready — Phase 3]**
- Assign exercises to program days with sets/reps/target weights **[Schema ready — Phase 3]**
- Program duration (weeks), start/end dates **[Schema ready — Phase 3]**
- Activate / pause / complete / archive; track completion **[Planned — Phase 3]**
- Built-in starting structures: Push/Pull/Legs, Upper/Lower Split, Full Body,
  Beginner Gym Program — plus fully custom programs **[Planned — Phase 3]**
  (programs record the template they came from via `template_slug`)

### E. Progress tracking & visualization

A dedicated Progress page fed **only by the user's actual recorded data**
(no placeholder statistics):

- Body: current weight, height (profile), measurements, weight history,
  target weight (goals), progress toward goals **[Planned — Phase 4]**
- Performance: strength progression, weight lifted over time, personal
  records, per-exercise history, total training volume **[Planned — Phase 4]**
- Charts: body-weight progression, strength per exercise, weekly consistency,
  monthly completion, training volume, PR improvements **[Planned — Phase 4]**
  (Recharts, already installed)

### F. Reminders & notifications

- Upcoming-workout reminders, scheduled-workout notifications **[Planned — Phase 5]**
- Rest-day reminders, missed-workout notifications **[Planned — Phase 5]**
- Custom reminder times (one-off or weekly), lead time before a workout **[Schema ready]**
- Enable/disable globally (profile preference) and per reminder **[Schema ready]**
- Notification preferences in Settings **[Planned — Phase 5]**

Delivery design (Phase 5): in-app reminders first, then browser notifications
with PWA support. _Reliable_ delivery while the app is closed needs Web Push
(service worker + VAPID + a scheduled sender) — see [risks](#10-technical-risks-dependencies-and-recommendations).

### G. AI integration (later phase, not MVP)

AI acts as an assistant for workout planning and progress — never an
autonomous editor:

- AI Workout Generator, Exercise Recommendations, Workout Assistant,
  Progress Summary, Schedule Assistant **[Planned — Phase 6]**
- **AI must not modify schedules or records without explicit user approval:**
  generated workouts/programs are saved as drafts for review first.
- Provider direction: **Gemini API** (server-side only, key never in client
  code). No AI dependency exists in the project yet — by design (§10).

---

## 3. Navigation & page structure

Primary navigation (sidebar on desktop; scrollable bottom bar on mobile):

| #   | Page      | Route        | Purpose                                                               | Status                                         |
| --- | --------- | ------------ | --------------------------------------------------------------------- | ---------------------------------------------- |
| 1   | Dashboard | `/dashboard` | KPIs, today/upcoming, active program, volume/consistency/weight charts, recent activity, reminders | **Summary surface [Exists]** (widgets populate as Phases 3–5 ship) |
| 2   | Workouts  | `/workouts`  | Week calendar (plan by day, drag to reschedule, check complete) + exercise library + session log | **Implemented**; detail at `/workouts/[id]`, new session at `/workouts/new`; `/calendar` redirects here |
| 3   | Programs  | `/programs`  | Create/manage structured training programs                            | Placeholder **[Exists]**, feature Phase 3      |
| 4   | Progress  | `/progress`  | Body & strength charts, PRs, consistency                              | Placeholder **[Exists]**, feature Phase 4      |
| 5   | Reminders | `/reminders` | Workout/rest/missed reminders & preferences                           | Placeholder **[Exists]**, feature Phase 5      |
| 6   | Settings  | `/settings`  | Body profile, goals, measurements, reminder prefs, account            | Shell **[Exists]**, forms Phase 2/4/5          |

Public routes: `/` landing, `/login`, `/register`, `/forgot-password`,
`/auth/confirm` (email callback), `/auth/update-password` (reset landing).

---

## 4. Technical architecture

The existing stack already matches the intended direction — **no technology
migration is necessary or recommended.**

| Layer            | Technology                                         | Notes                                                                                                           |
| ---------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Frontend         | Next.js 16 (App Router), React 19, TypeScript      | Server Components + Server Actions; client components for interactive/forms/charts                              |
| Styling          | Tailwind CSS v4 (`@theme` tokens)                  | Brand: `#22C55E` / `#16A34A` / `#86EFAC` / background `#090909`                                                 |
| Backend/DB       | Supabase PostgreSQL + Auth + Storage (when needed) | No separate API server, no ORM — typed Data API + SQL migrations                                                |
| Auth             | Supabase Auth via `@supabase/ssr` cookies          | `src/proxy.ts` refreshes sessions; server verifies with `getClaims()`; RLS is the boundary                      |
| Charts           | Recharts                                           | Client Components only (Phase 4)                                                                                |
| Forms/validation | React Hook Form + Zod                              | Schemas shared client/server                                                                                    |
| AI (Phase 6)     | Gemini API                                         | **Not installed yet.** Later: server-only Route Handler/Edge Function, Zod-validated output, draft-first writes |
| Hosting          | Vercel (app) + Supabase Cloud (backend)            | Not connected yet; migrations deploy independently of app deploys                                               |

Key architectural decisions:

- **Supabase-first data layer:** all reads/writes go through the typed
  Supabase client; authorization lives in Postgres RLS, not the UI.
- **Programs vs calendar are separate concepts:** a _program_ is the reusable
  structure (days + exercises); a _schedule entry_ places a muscle group,
  program day, routine or rest day on concrete/recurring calendar days.
  Sessions can link to both, which is what makes completed/missed derivable.
- **Schedules store rules, calendars expand them:** recurring weekly entries
  are expanded into dates by the app for weekly/monthly views — no duplicated
  occurrence rows to keep in sync.
- **AI is an advisor, not an editor:** generated content lands as drafts
  requiring approval (same rule as §2G).

---

## 5. Database schema & relationships

Implemented as five ordered SQL migrations in `supabase/migrations/`
(**applied to the linked Supabase project and verified 2026-12-17** — all 14
tables answer on the REST API; `database.types.ts` is generated from that
schema. The `seed.sql` rows could not be confirmed anonymously because the
library tables are readable only by `authenticated` users — see Setup).
Conventions: `uuid` PKs,
`timestamptz` audit fields (`created_at`/`updated_at` with trigger), FK
indexes, `gen_random_uuid()` defaults, RLS enabled on every table with
owner-scoped policies, explicit `authenticated` grants.

| Table                        | Purpose                                                                                  | Key relationships                                                      |
| ---------------------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `profiles`                   | 1:1 with `auth.users`; body basics (height, DOB, timezone) + reminder preferences        | Auto-created by trigger on signup                                      |
| `fitness_goals`              | Lose/maintain/gain/strength/… targets (incl. target weight)                              | → profile (cascade)                                                    |
| `body_measurements`          | Weight, body-fat %, waist/chest/arm/thigh over time                                      | → profile (cascade)                                                    |
| `muscle_groups`              | Reference library (shared, seeded)                                                       | —                                                                      |
| `exercises`                  | Global (`user_id null`) or user-created exercises                                        | → profile (optional), → primary muscle group                           |
| `exercise_secondary_muscles` | Additional muscles worked                                                                | exercise ↔ muscle group                                                |
| `workout_programs`           | Structured programs: goal, level, duration, template, status                             | → profile (cascade)                                                    |
| `program_days`               | Weekday slots in a program (ISO day 1–7)                                                 | → program (cascade)                                                    |
| `program_exercises`          | Prescription per slot: sets/reps/target kg/rest                                          | → program day (cascade), → exercise (restrict)                         |
| `workout_schedules`          | **Calendar entries:** weekly-recurring or one-off; muscle group / program day / rest day | → profile, → program/program day (optional), → muscle group (optional) |
| `workout_sessions`           | Performed/planned sessions with status & duration                                        | → profile; → program, program day, schedule (all optional, set-null)   |
| `workout_session_exercises`  | Exercises within a performed session                                                     | → session (cascade), → exercise (restrict)                             |
| `workout_sets`               | Actual sets: number, reps, weight kg, rest, completed                                    | → session exercise (cascade)                                           |
| `reminders`                  | One-off or weekly reminders tied optionally to a schedule entry                          | → profile (cascade), → schedule (optional)                             |

Relationships that power the features: **completed/missed** = schedule dates
with/without a linked completed session; **PRs & volume** = aggregates over
`workout_sets`; **consistency** = schedule vs session dates per week/month;
**progress charts** = `body_measurements` + set weights over time.

Migration order: `…100000 profiles/goals/measurements` → `…100100 workout
library` → `…100200 workout programs` → `…100300 schedules & reminders` →
`…100400 workout sessions`. Seed (`supabase/seed.sql`): muscle groups, 10
global exercises with primary/secondary muscles, no foods.

---

## 6. Development roadmap

| Phase                        | Scope                                                                                                   | Status                                                                                                                                                                             |
| ---------------------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1 — Foundation**           | Setup, Supabase integration, Auth, DB schema, responsive layout                                         | **Done** — app/auth/layout/design system built; Supabase project connected; all 5 migrations applied & verified 2026-12-17 (seed rows pending an authenticated check, see Setup) |
| **2 — Workout Management**   | Exercise library UI, workout creation/logging, sets/reps/kg records, history                            | **Done** — library (search/filter/create/delete own), session logging with sets/reps/kg/rest, history; personal records remain Phase 4                                                  |
| **3 — Calendar & Programs**  | Weekly/monthly calendar, custom schedules, rest days, programs + templates, reschedule, missed tracking | —                                                                                                                                                                                  |
| **4 — Progress Tracking**    | Measurements UI, history, strength charts, PRs, consistency/volume visuals                              | —                                                                                                                                                                                  |
| **5 — Reminders**            | In-app + browser notifications, preferences, missed-workout alerts                                      | —                                                                                                                                                                                  |
| **6 — AI Integration**       | Gemini-powered generator/recommendations/summaries/schedule assistant (draft-first, approval required)  | —                                                                                                                                                                                  |
| **7 — Testing & Deployment** | QA, responsive hardening, RLS audit, performance, Vercel production deploy                              | —                                                                                                                                                                                  |

Priority order is deliberate: a functional MVP (Phases 1–4) ships before
reminders polish and well before AI.

---

## 7. Scope change — removed meal-planner features

Removed from project scope, documentation, navigation, and database design:

- Meal planning and meal plans; meal schedules and planned meals
- Food library (`food_items`, seeded foods)
- Nutrition tracking and macros/calories; meal logs (`meal_logs`, items)
- The `/nutrition` page and navigation entry; “Meals & nutrition” landing/dashboard copy
- Meal/nutrition AI features (never built; removed from the AI list — AI is now workout-only)

Historical note: these existed only as a placeholder page, copy, seed rows and
one _unapplied_ migration (`…100400_nutrition.sql`). Because no migration had
been pushed, removal required **no database rollback** — the migration was
replaced by schedules/reminders (§5) and the seed's food rows were deleted.
Nothing user-facing ever stored meal data.

## 8. Existing components & functionality retained

Everything working today stays; the FORMA update reuses it rather than
rebuilding:

- **Stack & config:** Next.js 16/React 19/TypeScript/Tailwind v4, ESLint, Prettier, Vitest, npm scripts, `next.config.ts` (Cache Components intentionally off for cookie-auth routes)
- **Auth:** login/register/forgot/update/confirm flows, `src/proxy.ts` session refresh with `getClaims()`, protected-route redirects, sign-out action, redirect sanitising
- **App shell & design system:** sidebar/mobile nav, Button/Input/Card, EmptyState/Skeleton, Sonner toasts, brand tokens, Inter, dark UI
- **Landing page:** kept, copy updated to the workout-only identity
- **Supabase layer:** browser/server/proxy clients, Zod env validation, `.env.local` (project already connected and verified — Auth health + login probe answered correctly)
- **Database foundations:** profiles/goals/measurements, muscle groups, exercises (now with primary muscle), secondary-muscle join, session/set tracking tables (`workout_sets` already had reps/weight/rest/duration — exactly what tracking needs)

## 9. Required modifications

Applied in this update:

- **Docs:** this README rewritten as the FORMA blueprint (overview, requirements, architecture, schema, IA, roadmap, risks); landing/metadata/register copy de-nutritioned.
- **Navigation:** Nutrition removed; Calendar, Programs, Reminders added as placeholder pages; Profile renamed to **Settings** (`/settings`) since it now also owns reminder preferences; `PROTECTED_PREFIXES` updated.
- **Schema (in migrations, applied — see §5):** `workout_plans/workout_days/workout_day_exercises` → `workout_programs/program_days/program_exercises` (+ goal, experience level, duration, template slug, paused/completed statuses, target weight); new `workout_schedules` + `reminders`; `exercises.primary_muscle_group_id`; reminder preferences on `profiles`; sessions repointed to program/program-day/schedule; seed foods removed, exercise primary muscles seeded.

Since applied: migrations were pushed to the linked project and verified
2026-12-17 (all 14 tables respond on the REST API; types regenerated).
Phase 2 is implemented (§2C): exercise library and workout session logging
live under `/workouts`. Next in roadmap order is Phase 3 (calendar &
programs). One confirmation remains open: whether `seed.sql` was run in the
hosted project — it is invisible to anonymous probes (RLS is
`authenticated`-only), so check the library UI after signing in, or run the
seed once in Dashboard → SQL Editor.

## 10. Technical risks, dependencies & recommendations

- **Reminders are the hardest new feature.** Browser `Notification`s only fire
  while the app/PWA runs; dependable closed-app delivery needs a service
  worker, Web Push (VAPID) and a scheduled sender (e.g. a cron-invoked Route
  Handler or Supabase Edge Function). iOS requires installed-PWA + permission
  constraints. Recommendation: Phase 5 ships in-app reminders + local browser
  notifications first; treat Web Push as its own hardening step, and keep
  `next_trigger_at` materialised so any sender stays simple.
- **Timezone correctness:** schedules/reminders are wall-clock concepts.
  Store `timezone` per user/reminder and compute occurrences in that zone;
  sessions use `timestamptz`, scheduled days use ISO weekday integers.
- **Monthly calendar = expansion logic:** derive occurrences from weekly
  rules between `effective_from`/`recurrence_end_date`; missed = occurrence
  date passed with no completed linked session. Keep expansion in one tested
  utility (Phase 3) — it's the feature most likely to harbor date bugs.
- **Mobile IA with 7 sections:** the bottom bar scrolls horizontally for
  now; revisit a 5-primary + “More” pattern during Phase 4 responsive polish.
- **AI safety & cost (Phase 6):** Gemini calls server-side only; outputs
  Zod-validated and saved as drafts; never auto-edit schedules/records;
  add rate limiting + generation logging when the phase starts. Install no AI
  SDK until then.
- **DB migrations are applied — treat them as immutable:** all five run
  against the linked Postgres (verified 2026-12-17 via REST probes). Never
  edit an applied migration; fix forward with new migrations. The one
  unverified piece is `seed.sql` (anonymous probes can't see authenticated-
  only rows): confirm the global library is populated after sign-in, and run
  the seed once in the SQL Editor if it is empty.
- **RLS performance:** nested ownership checks (sets → session → user) need
  the FK indexes already present; re-check with real data volumes in Phase 7.
- **Dependency posture:** current deps are sufficient through Phase 5
  (Recharts, date-fns, Zod, RHF already in). Phase 6 adds one AI SDK;
  Phase 5 may add nothing if Web Push uses platform APIs + a small VAPID lib.

---

## Setup & development

Prerequisites: Node ≥ 20.9 (`.nvmrc` pins 24), npm. Docker only for the local Supabase stack (optional).

```bash
npm install
cp .env.example .env.local   # fill NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
npm run dev                  # http://localhost:3000
```

The Supabase project is already configured in `.env.local`. Verified
2026-12-17: Auth health 200, and all 14 tables from the five migrations exist
on the linked project (REST probes returned 200) — **the migrations are
applied** and `src/lib/supabase/database.types.ts` matches that schema.

One confirmation remains: whether `seed.sql` (14 muscle groups + 10 global
exercises) has been run in the hosted project. It cannot be checked
anonymously because the library tables are readable only by `authenticated`
users (RLS). Sign in and open `/workouts`: if the global library is empty,
run `supabase/seed.sql` once in Dashboard → SQL Editor (it is idempotent).
Users can always create their own exercises in the UI meanwhile.

For a fresh project, the one-time database steps are:

```bash
npx supabase link --project-ref <project-ref>
npx supabase db push                       # applies supabase/migrations/
# run supabase/seed.sql once in Dashboard → SQL Editor (or via local reset)
npm run db:types:remote                    # regenerate src/lib/supabase/database.types.ts
```

Also add `http://localhost:3000/**` under Dashboard → Authentication → URL
Configuration. The app degrades gracefully when env vars are missing (auth
pages show a notice instead of crashing).

## Scripts

| Command                                | Purpose                                      |
| -------------------------------------- | -------------------------------------------- |
| `npm run dev` / `build` / `start`      | Develop / production build / run             |
| `npm run lint` · `lint:fix`            | ESLint                                       |
| `npm run typecheck`                    | Route types + `tsc --noEmit`                 |
| `npm run format` · `format:check`      | Prettier (+ Tailwind sorting)                |
| `npm test`                             | Vitest unit tests                            |
| `npm run db:types` / `db:types:remote` | Regenerate DB types (local / linked project) |

## Project structure

```
src/
  app/
    page.tsx                 landing
    (auth)/                  login · register · forgot-password
    auth/confirm/route.ts    email/OAuth callback
    auth/update-password/    password-reset landing
    (app)/                   protected (layout verifies claims)
      dashboard · calendar · workouts (+ /new, /[id]) · programs · progress · reminders · settings
  proxy.ts                   session refresh + route protection (Next 16)
  lib/                       supabase clients · env · auth · workouts · validations · utils
  components/                ui/ · layout/ · feedback/ · auth/
supabase/
  migrations/                5 migrations (see §5)
  seed.sql                   muscle groups + global exercises
  config.jsonc               local stack config
```
