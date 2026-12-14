-- Sport: weekly plan, logged workouts and sets. Exercise ids are free-exercise-db ids
-- (bundled as public/data/exercises.json), so they are plain text here.

-- Tasks can be linked to a site area, so logging there ticks the task automatically.
alter table public.tasks add column area text check (area is null or area in ('sport', 'piano', 'math', 'maps', 'italian'));
alter table public.starter_tasks add column area text check (area is null or area in ('sport', 'piano', 'math', 'maps', 'italian'));
update public.tasks set area = 'sport' where name = 'Sport' and area is null;
update public.tasks set area = 'piano' where name = 'Piano' and area is null;
update public.starter_tasks set area = 'sport' where name = 'Sport';
update public.starter_tasks set area = 'piano' where name = 'Piano';

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.settings (user_id) values (new.id);
  insert into public.tasks (user_id, name, url, tier, weekdays, minimum, position, area)
    select new.id, s.name, s.url, s.tier, s.weekdays, s.minimum, s.position, s.area
    from public.starter_tasks s;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- One plan row per weekday: which exercises, how many sets, which rep range.
create table public.plan_days (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  weekday smallint not null check (weekday between 1 and 7),
  title text not null default '' check (char_length(title) <= 80),
  items jsonb not null default '[]'::jsonb,   -- [{ex, sets, min, max}]
  primary key (user_id, weekday),
  check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 30)
);

create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  day date not null,
  place_id uuid references public.places (id) on delete set null,
  note text check (note is null or char_length(note) <= 500),
  -- treadmill / cardio, all optional
  cardio_minutes numeric(5,1) check (cardio_minutes is null or cardio_minutes between 0 and 600),
  cardio_km numeric(5,2) check (cardio_km is null or cardio_km between 0 and 200),
  cardio_kmh numeric(4,1) check (cardio_kmh is null or cardio_kmh between 0 and 40),
  cardio_incline numeric(4,1) check (cardio_incline is null or cardio_incline between -10 and 40),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create index workouts_user_day_idx on public.workouts (user_id, day);

create table public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  workout_id uuid not null,
  exercise text not null check (char_length(exercise) between 1 and 120),
  set_no smallint not null check (set_no between 1 and 50),
  reps smallint not null check (reps between 0 and 500),
  kg numeric(6,2) check (kg is null or kg between 0 and 1000),
  created_at timestamptz not null default now(),
  foreign key (workout_id, user_id) references public.workouts (id, user_id) on delete cascade
);
create index workout_sets_user_ex_idx on public.workout_sets (user_id, exercise, created_at);

alter table public.plan_days enable row level security;
alter table public.workouts enable row level security;
alter table public.workout_sets enable row level security;
create policy "own plan" on public.plan_days for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own workouts" on public.workouts for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own sets" on public.workout_sets for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.plan_days, public.workouts, public.workout_sets from anon;
grant select, insert, update, delete on public.plan_days, public.workouts, public.workout_sets to authenticated;
