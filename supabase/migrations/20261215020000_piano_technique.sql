-- Piano v2: technique tracker (key × variant milestones with tempo), user-entered targets,
-- weekly practice goal, and work metadata (key, year) for pieces with its source.

-- One row = one variant of one technique in one key that Stefan can play.
-- technique/key/variant ids come from src/components/piano/technique.ts.
create table public.piano_technique (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  technique text not null check (technique in ('major', 'harmonic-minor', 'melodic-minor', 'chromatic', 'thirds', 'sixths',
    'contrary', 'arp-major', 'arp-minor', 'dom7', 'dim7', 'broken-chords', 'octaves')),
  key text not null check (key ~ '^[A-Ga-g](#|b)?$'),
  variant text not null check (variant ~ '^[a-z0-9]+(-[a-z0-9]+){0,5}$' and char_length(variant) <= 40),
  bpm smallint check (bpm is null or bpm between 20 and 400),     -- tempo reached (own measurement)
  reached_on date not null default current_date,
  created_at timestamptz not null default now(),
  unique (user_id, technique, key, variant)
);
create index piano_technique_user_idx on public.piano_technique (user_id, reached_on);

-- Goals Stefan writes himself, e.g. from an exam syllabus. Always with the page they come from.
create table public.piano_targets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  title text not null check (char_length(title) between 1 and 160),
  source_url text not null check (source_url ~ '^https?://' and char_length(source_url) <= 500),
  technique text check (technique is null or technique in ('major', 'harmonic-minor', 'melodic-minor', 'chromatic', 'thirds', 'sixths',
    'contrary', 'arp-major', 'arp-minor', 'dom7', 'dim7', 'broken-chords', 'octaves')),
  hands text check (hands is null or hands in ('hs', 'ht')),
  octaves smallint check (octaves is null or octaves between 1 and 4),
  bpm smallint check (bpm is null or bpm between 20 and 400),
  due date,
  created_at timestamptz not null default now()
);

-- Per-user piano preferences.
create table public.piano_prefs (
  user_id uuid primary key references auth.users (id) on delete cascade default auth.uid(),
  weekly_goal_minutes smallint check (weekly_goal_minutes is null or weekly_goal_minutes between 10 and 3000),
  updated_at timestamptz not null default now()
);

-- Work metadata on pieces. Key and composition date are stored only with the page they come from
-- (usually the IMSLP work page); without it they stay empty ("not checked").
alter table public.pieces
  add column key text check (key is null or char_length(key) <= 40),
  add column composed text check (composed is null or char_length(composed) <= 60),
  add column meta_source text check (meta_source is null or meta_source ~ '^https?://'),
  add constraint pieces_meta_needs_source check ((key is null and composed is null) or meta_source is not null);

alter table public.piano_technique enable row level security;
alter table public.piano_targets enable row level security;
alter table public.piano_prefs enable row level security;
create policy "own piano technique" on public.piano_technique for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own piano targets" on public.piano_targets for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own piano prefs" on public.piano_prefs for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.piano_technique, public.piano_targets, public.piano_prefs from anon;
grant select, insert, update, delete on public.piano_technique, public.piano_targets, public.piano_prefs to authenticated;
