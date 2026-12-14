-- Daily Ledger v1: tasks, completions, visits, rest days, settings.
-- Every table holds a user_id; Row Level Security returns only the signed-in user's rows.

-- ---------- settings ----------
create table public.settings (
  user_id uuid primary key references auth.users (id) on delete cascade default auth.uid(),
  timezone text not null default 'Europe/Vienna',
  day_start_hour smallint not null default 4 check (day_start_hour between 0 and 23),
  rest_days_per_week smallint not null default 1 check (rest_days_per_week between 0 and 3),
  layout jsonb not null default '{}'::jsonb,           -- which Today blocks are shown, their order
  created_at timestamptz not null default now()
);

-- ---------- tasks ----------
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  name text not null check (char_length(name) between 1 and 80),
  url text check (url is null or url ~ '^https?://'),
  tier text not null check (tier in ('core', 'rotation', 'optional')),
  weekdays smallint[] not null default '{1,2,3,4,5,6,7}'   -- ISO weekdays, 1 = Monday
    check (weekdays <@ '{1,2,3,4,5,6,7}'::smallint[] and cardinality(weekdays) > 0),
  minimum text check (minimum is null or char_length(minimum) <= 200),
  position integer not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, user_id)                                      -- lets child tables prove ownership
);
create index tasks_user_idx on public.tasks (user_id, archived, position);

-- ---------- completions: one row per task per day ----------
create table public.completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  task_id uuid not null,
  day date not null,                                        -- ledger day (starts at day_start_hour)
  minimum boolean not null default false,                   -- done in its minimum version
  created_at timestamptz not null default now(),
  unique (task_id, day),
  foreign key (task_id, user_id) references public.tasks (id, user_id) on delete cascade
);
create index completions_user_day_idx on public.completions (user_id, day);

-- ---------- visits: links opened from the ledger ----------
create table public.visits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  task_id uuid,
  day date not null,
  opened_at timestamptz not null default now(),
  foreign key (task_id, user_id) references public.tasks (id, user_id) on delete cascade
);
create index visits_user_day_idx on public.visits (user_id, day);

-- ---------- rest days: streaks pause instead of breaking ----------
create table public.rest_days (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  day date not null,
  primary key (user_id, day)
);

-- ---------- Row Level Security ----------
alter table public.settings    enable row level security;
alter table public.tasks       enable row level security;
alter table public.completions enable row level security;
alter table public.visits      enable row level security;
alter table public.rest_days   enable row level security;

create policy "own settings"    on public.settings    for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own tasks"       on public.tasks       for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own completions" on public.completions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own visits"      on public.visits      for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rest days"   on public.rest_days   for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Only signed-in users may touch these tables; anonymous visitors get nothing.
revoke all on public.settings, public.tasks, public.completions, public.visits, public.rest_days from anon;
grant select, insert, update, delete on public.settings, public.tasks, public.completions, public.visits, public.rest_days to authenticated;

-- ---------- starter data for every new account ----------
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.settings (user_id) values (new.id);
  insert into public.tasks (user_id, name, url, tier, weekdays, minimum, position) values
    (new.id, 'USACO Guide', 'https://usaco.guide', 'core', '{1,2,3,4,5,6,7}', 'Read the module section, no problem', 1),
    (new.id, 'Morning briefing', 'https://www.derstandard.at', 'core', '{1,2,3,4,5,6,7}', 'One briefing instead of two', 2),
    (new.id, 'Piano', null, 'core', '{1,2,3,4,5,6,7}', '10 minutes: due reviews only', 3),
    (new.id, 'Sport', null, 'core', '{1,2,3,4,5,6}', '15 minutes minimum day', 4),
    (new.id, 'LeetCode', 'https://leetcode.com/problemset/', 'rotation', '{1,3,5}', null, 5),
    (new.id, 'Quant puzzle', null, 'rotation', '{2,4}', null, 6),
    (new.id, 'Codeforces virtual contest', 'https://codeforces.com/contests', 'rotation', '{6}', null, 7),
    (new.id, 'AI course + weekly review', null, 'rotation', '{7}', null, 8),
    (new.id, 'Britannica article', 'https://www.britannica.com', 'optional', '{1,2,3,4,5,6,7}', null, 9),
    (new.id, 'Morning Brew', 'https://www.morningbrew.com', 'optional', '{1,2,3,4,5,6,7}', null, 10);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
