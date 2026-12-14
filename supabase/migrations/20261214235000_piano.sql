-- Piano: repertoire with sourced levels, FSRS review state, practice log, skill ratings.
create table public.pieces (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  title text not null check (char_length(title) between 1 and 200),
  composer text not null check (char_length(composer) between 1 and 120),
  catalogue text check (catalogue is null or char_length(catalogue) <= 60),      -- e.g. Op. 28 No. 4, BWV 846
  status text not null default 'learning' check (status in ('wishlist', 'learning', 'polishing', 'repertoire')),
  -- Difficulty levels are stored only with the page they come from; no source = "not checked".
  henle_level smallint check (henle_level between 1 and 9),
  henle_source text check (henle_source is null or henle_source ~ '^https?://'),
  abrsm_grade smallint check (abrsm_grade between 1 and 8),
  abrsm_source text check (abrsm_source is null or abrsm_source ~ '^https?://'),
  rcm_level text check (rcm_level is null or char_length(rcm_level) <= 20),
  rcm_source text check (rcm_source is null or rcm_source ~ '^https?://'),
  imslp_url text check (imslp_url is null or imslp_url ~ '^https://imslp\.org/'),
  note text check (note is null or char_length(note) <= 500),
  fsrs jsonb,                                 -- review state (ts-fsrs card) for pieces in the repertoire
  due timestamptz,                            -- copied out of fsrs for sorting
  created_at timestamptz not null default now(),
  check ((henle_level is null) = (henle_source is null)),
  check ((abrsm_grade is null) = (abrsm_source is null)),
  check ((rcm_level is null) = (rcm_source is null))
);
create index pieces_user_due_idx on public.pieces (user_id, due);

create table public.piano_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  day date not null,
  minutes smallint not null check (minutes between 1 and 600),
  focus text[] not null default '{}',          -- technique, pieces, sight-reading, scales, theory
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now()
);
create index piano_sessions_user_idx on public.piano_sessions (user_id, day);

create table public.piano_ratings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  day date not null,
  skill text not null check (skill in ('notes', 'rhythm', 'tone', 'shape', 'performance', 'technique', 'scales', 'sight-reading', 'aural')),
  rating smallint not null check (rating between 1 and 5),
  unique (user_id, day, skill)
);

alter table public.pieces enable row level security;
alter table public.piano_sessions enable row level security;
alter table public.piano_ratings enable row level security;
create policy "own pieces" on public.pieces for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own piano sessions" on public.piano_sessions for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own piano ratings" on public.piano_ratings for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.pieces, public.piano_sessions, public.piano_ratings from anon;
grant select, insert, update, delete on public.pieces, public.piano_sessions, public.piano_ratings to authenticated;
