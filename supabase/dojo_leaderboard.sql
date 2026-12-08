-- The Battle Dogs: globale Dojo-Bestenliste
-- Im Supabase-Dashboard unter "SQL Editor" einmal komplett ausführen (nach setup.sql).
-- Das Skript ist wiederholbar.

-- Ein Eintrag pro Spieler: sein bester Dojo-Durchgang.
create table if not exists public.dojo_leaderboard (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  trainer_name  text not null,
  score         integer not null,
  wave_reached  integer not null default 0,
  -- Das 5er-Deck des Rekord-Durchgangs als JSON-Array von Hunde-IDs, z. B. ["dackel","pudel"].
  deck_snapshot jsonb not null default '[]'::jsonb,
  updated_at    timestamptz not null default now(),

  -- Basis-Schutz gegen manipulierte Werte
  constraint dojo_leaderboard_score_range check (score >= 0 and score <= 10000000),
  constraint dojo_leaderboard_wave_range check (wave_reached >= 0 and wave_reached <= 1000),
  -- Zwinger-Name: 3 bis 16 Zeichen, Buchstaben (auch Umlaute), Ziffern, Leerzeichen, _ und -
  constraint dojo_leaderboard_name_length check (char_length(trainer_name) between 3 and 16),
  constraint dojo_leaderboard_name_chars check (trainer_name ~ '^[A-Za-z0-9ÄÖÜäöüß _-]+$'),
  constraint dojo_leaderboard_name_trimmed check (trainer_name = btrim(trainer_name)),
  constraint dojo_leaderboard_deck_shape check (
    jsonb_typeof(deck_snapshot) = 'array' and jsonb_array_length(deck_snapshot) <= 5
  )
);

comment on table public.dojo_leaderboard is 'Globale Top-Liste des Hundeschul-Dojos, ein Eintrag pro Spieler.';

-- Schnelles Sortieren nach Punkten (Top 50 und Rangberechnung)
create index if not exists dojo_leaderboard_score_idx on public.dojo_leaderboard (score desc, updated_at asc);

-- Serverseitige Regeln bei jedem Schreiben:
-- * updated_at kommt vom Server,
-- * ein Update kann den Punktestand nie senken: Ist der neue Wert schlechter, bleiben Punkte,
--   Welle und Deck des alten Rekords erhalten (der Zwinger-Name darf sich trotzdem ändern).
create or replace function public.dojo_leaderboard_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.user_id := old.user_id;
    if new.score < old.score then
      new.score := old.score;
      new.wave_reached := old.wave_reached;
      new.deck_snapshot := old.deck_snapshot;
    end if;
    -- Nur die Namensänderung: Zeitstempel des Rekords bleibt, damit gleichstarke Spieler fair sortiert werden.
    if new.score = old.score and new.wave_reached = old.wave_reached and new.deck_snapshot = old.deck_snapshot then
      new.updated_at := old.updated_at;
      return new;
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists dojo_leaderboard_guard on public.dojo_leaderboard;
create trigger dojo_leaderboard_guard
  before insert or update on public.dojo_leaderboard
  for each row execute function public.dojo_leaderboard_guard();

-- Row Level Security
alter table public.dojo_leaderboard enable row level security;

-- Lesen: alle, auch Gäste ohne Konto.
drop policy if exists "Bestenliste lesen" on public.dojo_leaderboard;
create policy "Bestenliste lesen"
  on public.dojo_leaderboard for select
  to anon, authenticated
  using (true);

-- Anlegen: nur den eigenen Eintrag.
drop policy if exists "Eigenen Eintrag anlegen" on public.dojo_leaderboard;
create policy "Eigenen Eintrag anlegen"
  on public.dojo_leaderboard for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

-- Aktualisieren: nur den eigenen Eintrag.
drop policy if exists "Eigenen Eintrag aktualisieren" on public.dojo_leaderboard;
create policy "Eigenen Eintrag aktualisieren"
  on public.dojo_leaderboard for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Keine Delete-Policy: Einträge verschwinden nur zusammen mit dem Benutzerkonto.

revoke all on public.dojo_leaderboard from anon, authenticated;
grant select on public.dojo_leaderboard to anon, authenticated;
grant insert, update on public.dojo_leaderboard to authenticated;

-- Eigener globaler Rang: 1 + Anzahl der Spieler mit mehr Punkten
-- (bei Gleichstand zählt, wer den Wert früher erreicht hat). NULL, wenn der Spieler keinen Eintrag hat.
create or replace function public.dojo_rank(p_user uuid)
returns integer
language sql
stable
set search_path = ''
as $$
  select (
    select 1 + count(*)::integer
    from public.dojo_leaderboard other
    where other.score > me.score
       or (other.score = me.score and other.updated_at < me.updated_at)
  )
  from public.dojo_leaderboard me
  where me.user_id = p_user;
$$;

grant execute on function public.dojo_rank(uuid) to anon, authenticated;
