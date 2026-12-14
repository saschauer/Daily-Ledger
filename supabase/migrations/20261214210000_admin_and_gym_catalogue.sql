-- Admin role (scope a: site settings only, never other users' logs) and the
-- gym / machine catalogue.
--
-- Who is admin: auth.users.raw_app_meta_data->>'role' = 'admin'. Users cannot
-- change app_metadata themselves; it is set once with SQL. The role travels in
-- the login token, so is_admin() needs no table lookup.

create function public.is_admin() returns boolean
language sql stable set search_path = '' as $$
  select coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin'
$$;

-- ---------- starter tasks: what every new account gets ----------
create table public.starter_tasks (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  url text check (url is null or url ~ '^https?://'),
  tier text not null check (tier in ('core', 'rotation', 'optional')),
  weekdays smallint[] not null default '{1,2,3,4,5,6,7}'
    check (weekdays <@ '{1,2,3,4,5,6,7}'::smallint[] and cardinality(weekdays) > 0),
  minimum text check (minimum is null or char_length(minimum) <= 200),
  position integer not null default 0
);
alter table public.starter_tasks enable row level security;
create policy "admin manages starter tasks" on public.starter_tasks
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
revoke all on public.starter_tasks from anon;
grant select, insert, update, delete on public.starter_tasks to authenticated;

insert into public.starter_tasks (name, url, tier, weekdays, minimum, position) values
  ('USACO Guide', 'https://usaco.guide', 'core', '{1,2,3,4,5,6,7}', 'Read the module section, no problem', 1),
  ('Morning briefing', 'https://www.derstandard.at', 'core', '{1,2,3,4,5,6,7}', 'One briefing instead of two', 2),
  ('Piano', null, 'core', '{1,2,3,4,5,6,7}', '10 minutes: due reviews only', 3),
  ('Sport', null, 'core', '{1,2,3,4,5,6}', '15 minutes minimum day', 4),
  ('LeetCode', 'https://leetcode.com/problemset/', 'rotation', '{1,3,5}', null, 5),
  ('Quant puzzle', null, 'rotation', '{2,4}', null, 6),
  ('Codeforces virtual contest', 'https://codeforces.com/contests', 'rotation', '{6}', null, 7),
  ('AI course + weekly review', null, 'rotation', '{7}', null, 8),
  ('Britannica article', 'https://www.britannica.com', 'optional', '{1,2,3,4,5,6,7}', null, 9),
  ('Morning Brew', 'https://www.morningbrew.com', 'optional', '{1,2,3,4,5,6,7}', null, 10);

-- New accounts now copy the starter list instead of a fixed list in code.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.settings (user_id) values (new.id);
  insert into public.tasks (user_id, name, url, tier, weekdays, minimum, position)
    select new.id, s.name, s.url, s.tier, s.weekdays, s.minimum, s.position
    from public.starter_tasks s;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ---------- account overview for the admin page (no logs, no task names) ----------
create function public.admin_users()
returns table (id uuid, email text, provider text, created_at timestamptz,
               last_sign_in_at timestamptz, banned_until timestamptz, task_count bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;
  return query
    select u.id, u.email::text, (u.raw_app_meta_data ->> 'provider')::text, u.created_at,
           u.last_sign_in_at, u.banned_until,
           (select count(*) from public.tasks t where t.user_id = u.id and not t.archived)
    from auth.users u
    order by u.created_at;
end;
$$;
revoke execute on function public.admin_users() from public, anon;
grant execute on function public.admin_users() to authenticated;

-- ---------- equipment types (what exercises are matched against) ----------
-- Keys are free-exercise-db's "equipment" values, so exercises match directly.
create table public.equipment_types (
  key text primary key,
  name text not null,
  source text not null
);
insert into public.equipment_types (key, name, source) values
  ('body only', 'Bodyweight', 'free-exercise-db schema.json, equipment enum'),
  ('dumbbell', 'Dumbbells', 'free-exercise-db schema.json, equipment enum'),
  ('barbell', 'Barbell', 'free-exercise-db schema.json, equipment enum'),
  ('e-z curl bar', 'EZ curl bar', 'free-exercise-db schema.json, equipment enum'),
  ('kettlebells', 'Kettlebells', 'free-exercise-db schema.json, equipment enum'),
  ('cable', 'Cable station / pulleys', 'free-exercise-db schema.json, equipment enum'),
  ('machine', 'Weight machines', 'free-exercise-db schema.json, equipment enum'),
  ('bands', 'Resistance bands', 'free-exercise-db schema.json, equipment enum'),
  ('medicine ball', 'Medicine ball', 'free-exercise-db schema.json, equipment enum'),
  ('exercise ball', 'Exercise ball', 'free-exercise-db schema.json, equipment enum'),
  ('foam roll', 'Foam roller', 'free-exercise-db schema.json, equipment enum'),
  ('other', 'Other equipment', 'free-exercise-db schema.json, equipment enum'),
  ('treadmill', 'Treadmill', 'Daily Ledger category for manual cardio logging (docs/decisions.md)');

-- ---------- machines (home gyms, cardio machines, racks ...) ----------
-- "checked" requires two independent sources and a check date (data-integrity rule).
create table public.machines (
  id uuid primary key default gen_random_uuid(),
  brand text not null check (char_length(brand) between 1 and 80),
  model text not null check (char_length(model) between 1 and 120),
  article_no text check (article_no is null or char_length(article_no) <= 80),
  kind text not null check (kind in ('home gym', 'cardio', 'rack', 'bench', 'other')),
  equipment text[] not null default '{}',
  details text check (details is null or char_length(details) <= 1000),
  source_url text not null check (source_url ~ '^https?://'),
  second_source_url text check (second_source_url is null or second_source_url ~ '^https?://'),
  checked_on date,
  status text not null default 'not checked' check (status in ('checked', 'not checked')),
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now(),
  check (status = 'not checked' or (second_source_url is not null and checked_on is not null))
);

-- ---------- gyms (Austria first) ----------
create table public.gyms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  chain text check (chain is null or char_length(chain) <= 80),
  city text not null check (char_length(city) between 1 and 80),
  country text not null default 'AT' check (country ~ '^[A-Z]{2}$'),
  website text check (website is null or website ~ '^https?://'),
  equipment text[] not null default '{}',
  source_url text check (source_url is null or source_url ~ '^https?://'),
  checked_on date,
  status text not null default 'not checked' check (status in ('checked', 'not checked')),
  created_at timestamptz not null default now(),
  check (status = 'not checked' or (source_url is not null and checked_on is not null))
);

-- Catalogue: everyone signed in can read; only admins can change it.
alter table public.equipment_types enable row level security;
alter table public.machines enable row level security;
alter table public.gyms enable row level security;
create policy "read equipment types" on public.equipment_types for select to authenticated using (true);
create policy "admin writes equipment types" on public.equipment_types for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "read machines" on public.machines for select to authenticated using (true);
create policy "admin writes machines" on public.machines for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "read gyms" on public.gyms for select to authenticated using (true);
create policy "admin writes gyms" on public.gyms for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
revoke all on public.equipment_types, public.machines, public.gyms from anon;
grant select, insert, update, delete on public.equipment_types, public.machines, public.gyms to authenticated;

-- ---------- each user's training places ----------
create table public.places (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  kind text not null check (kind in ('home', 'gym', 'bodyweight')),
  name text not null check (char_length(name) between 1 and 80),
  machine_ids uuid[] not null default '{}',
  gym_id uuid references public.gyms (id) on delete set null,
  equipment text[] not null default '{}',          -- extra equipment the user ticks
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index places_user_idx on public.places (user_id, position);
alter table public.places enable row level security;
create policy "own places" on public.places for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.places from anon;
grant select, insert, update, delete on public.places to authenticated;

-- ---------- first catalogue row ----------
-- Bodycraft Elite: the manufacturer page was not found. Two retailer pages agree
-- on the press arm with Active Balance System and seated + standing leg curls;
-- the pulley/cable stations are listed on one of them only, so not "checked".
insert into public.machines (brand, model, kind, equipment, details, source_url, second_source_url, checked_on, status, note) values
  ('Bodycraft', 'Elite Strength Training System', 'home gym', '{machine,cable}',
   'Press arm with Active Balance System; adjustable cable arms; high, mid and low pulley stations; seated leg extension; seated and standing leg curl; 200 lb weight stack.',
   'https://www.treadmillfactory.ca/bodycraft-elite-strength-training-system-home-gyms',
   'https://www.360fitnesssuperstore.com/products/bodycraft-elite-home-gym-strength-system',
   null, 'not checked',
   'Press arm and leg curls confirmed by both pages; pulleys and cable arms by the first only. Manufacturer page not found yet.');
