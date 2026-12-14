-- Italian: saved words (FSRS reviews) and reading progress.
create table public.vocab (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  word text not null check (char_length(word) between 1 and 80),
  meaning text check (meaning is null or char_length(meaning) <= 500),
  meaning_source text check (meaning_source is null or meaning_source ~ '^https?://'),  -- Wiktionary entry, or null if typed by the user
  context text check (context is null or char_length(context) <= 400),                -- the sentence it was found in
  work text check (work is null or char_length(work) <= 120),
  fsrs jsonb,
  due timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (user_id, word)
);
create index vocab_user_due_idx on public.vocab (user_id, due);

create table public.reading (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  work text not null,
  chapter smallint not null check (chapter between 1 and 999),
  finished_on date,
  updated_at timestamptz not null default now(),
  primary key (user_id, work, chapter)
);

alter table public.vocab enable row level security;
alter table public.reading enable row level security;
create policy "own vocab" on public.vocab for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own reading" on public.reading for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.vocab, public.reading from anon;
grant select, insert, update, delete on public.vocab, public.reading to authenticated;
