-- Vocabulary for more than one language (Italian and English for now).
alter table public.vocab add column lang text not null default 'it' check (lang in ('it', 'en'));
alter table public.vocab drop constraint if exists vocab_user_id_word_key;
alter table public.vocab add constraint vocab_user_lang_word_key unique (user_id, lang, word);
-- How reviews are ordered: one mixed (interleaved) queue or one language at a time.
alter table public.settings add column vocab_mode text not null default 'mixed' check (vocab_mode in ('mixed', 'separate'));
