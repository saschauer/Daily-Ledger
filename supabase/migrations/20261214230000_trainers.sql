-- Trainers: mental math rounds and map quiz rounds.
create table public.math_rounds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  day date not null,
  topics text[] not null check (cardinality(topics) between 1 and 10),
  seconds smallint not null check (seconds between 10 and 3600),
  correct smallint not null check (correct between 0 and 1000),
  attempted smallint not null check (attempted between 0 and 1000),
  created_at timestamptz not null default now()
);
create index math_rounds_user_idx on public.math_rounds (user_id, day);

create table public.map_rounds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  day date not null,
  region text not null check (region in ('europe')),
  mode text not null check (mode in ('click', 'type', 'capitals')),
  total smallint not null check (total between 1 and 300),
  first_try smallint not null check (first_try between 0 and 300),   -- found on the first attempt
  seconds integer not null check (seconds between 1 and 36000),
  misses jsonb not null default '{}'::jsonb,                          -- {country code: wrong attempts}
  created_at timestamptz not null default now(),
  check (jsonb_typeof(misses) = 'object')
);
create index map_rounds_user_idx on public.map_rounds (user_id, day);

alter table public.math_rounds enable row level security;
alter table public.map_rounds enable row level security;
create policy "own math rounds" on public.math_rounds for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own map rounds" on public.map_rounds for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.math_rounds, public.map_rounds from anon;
grant select, insert, delete on public.math_rounds, public.map_rounds to authenticated;
