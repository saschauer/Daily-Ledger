-- Widgets (iPhone, Scriptable) and Codeforces sync.

-- A widget link holds a random token; only its SHA-256 is stored. Anyone with the
-- link can read today's status and streak (nothing else), so it can be revoked.
create table public.widget_tokens (
  user_id uuid primary key references auth.users (id) on delete cascade default auth.uid(),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);
alter table public.widget_tokens enable row level security;
create policy "own widget token" on public.widget_tokens for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.widget_tokens from anon;
grant select, insert, update, delete on public.widget_tokens to authenticated;

-- Codeforces handle and solved problems (official public API).
alter table public.settings add column codeforces_handle text check (codeforces_handle is null or codeforces_handle ~ '^[A-Za-z0-9_.-]{3,24}$');
alter table public.settings add column codeforces_synced_at timestamptz;
create table public.cf_solved (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  problem text not null check (char_length(problem) between 2 and 20),   -- contestId + index, e.g. 1900A
  name text check (name is null or char_length(name) <= 200),
  rating smallint check (rating is null or rating between 0 and 5000),
  solved_at timestamptz not null,
  primary key (user_id, problem)
);
alter table public.cf_solved enable row level security;
create policy "own cf" on public.cf_solved for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.cf_solved from anon;
grant select on public.cf_solved to authenticated;   -- written only by the Edge Function

alter table public.tasks drop constraint if exists tasks_area_check;
alter table public.tasks add constraint tasks_area_check check (area is null or area in ('sport', 'piano', 'math', 'maps', 'italian', 'codeforces'));
alter table public.starter_tasks drop constraint if exists starter_tasks_area_check;
alter table public.starter_tasks add constraint starter_tasks_area_check check (area is null or area in ('sport', 'piano', 'math', 'maps', 'italian', 'codeforces'));
