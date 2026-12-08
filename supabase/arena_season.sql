-- The Battle Dogs v5: Zwinger-Arena (asynchrones PvP) und wöchentliche Dojo-Saisons
-- Im Supabase-Dashboard unter "SQL Editor" einmal komplett ausführen (nach setup.sql und dojo_leaderboard.sql).
-- Das Skript ist wiederholbar.

-- =====================================================================
-- 1. Zwinger-Arena: ein Verteidigungs-Team pro Spieler
-- =====================================================================

create table if not exists public.arena_defenses (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  trainer_name   text not null,
  arena_rating   integer not null default 1000,
  -- Spawn-Reihenfolge der Verteidiger als JSON-Array, z. B.
  -- [{"dog":"mops","form":"evolved","level":12}, {"dog":"pudel","form":"normal","level":8}]
  defense_deck   jsonb not null,
  -- Zeitpunkt des letzten gewerteten Arena-Kampfs (Schutz gegen Dauer-Meldungen)
  last_battle_at timestamptz,
  updated_at     timestamptz not null default now(),

  constraint arena_defenses_rating_range check (arena_rating between 0 and 100000),
  constraint arena_defenses_name_length check (char_length(trainer_name) between 3 and 16),
  constraint arena_defenses_name_chars check (trainer_name ~ '^[A-Za-z0-9ÄÖÜäöüß _-]+$'),
  constraint arena_defenses_name_trimmed check (trainer_name = btrim(trainer_name)),
  constraint arena_defenses_deck_shape check (
    jsonb_typeof(defense_deck) = 'array'
    and jsonb_array_length(defense_deck) between 1 and 5
    and pg_column_size(defense_deck) < 4096
  )
);

comment on table public.arena_defenses is 'Verteidigungs-Teams der Zwinger-Arena, eins pro Spieler.';

-- Gegnersuche nach ähnlicher Wertung
create index if not exists arena_defenses_rating_idx on public.arena_defenses (arena_rating);

-- Serverseitige Regeln bei jedem Schreiben:
-- * Ein neues Team startet immer mit 1000 Punkten.
-- * Wertung und letzter Kampf lassen sich nicht direkt ändern, nur über arena_record_battle().
-- * updated_at kommt vom Server.
create or replace function public.arena_defenses_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(current_setting('battle_dogs.arena_trusted', true), '') <> 'on' then
    if tg_op = 'INSERT' then
      new.arena_rating := 1000;
      new.last_battle_at := null;
    else
      new.arena_rating := old.arena_rating;
      new.last_battle_at := old.last_battle_at;
    end if;
  end if;
  if tg_op = 'UPDATE' then
    new.user_id := old.user_id;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists arena_defenses_guard on public.arena_defenses;
create trigger arena_defenses_guard
  before insert or update on public.arena_defenses
  for each row execute function public.arena_defenses_guard();

alter table public.arena_defenses enable row level security;

-- Lesen: alle, damit die Gegnersuche auch fremde Teams findet.
drop policy if exists "Arena-Teams lesen" on public.arena_defenses;
create policy "Arena-Teams lesen"
  on public.arena_defenses for select
  to anon, authenticated
  using (true);

-- Anlegen und Ändern: nur das eigene Team.
drop policy if exists "Eigenes Arena-Team anlegen" on public.arena_defenses;
create policy "Eigenes Arena-Team anlegen"
  on public.arena_defenses for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Eigenes Arena-Team ändern" on public.arena_defenses;
create policy "Eigenes Arena-Team ändern"
  on public.arena_defenses for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Löschen: das eigene Team zurückziehen.
drop policy if exists "Eigenes Arena-Team löschen" on public.arena_defenses;
create policy "Eigenes Arena-Team löschen"
  on public.arena_defenses for delete
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.arena_defenses from anon, authenticated;
grant select on public.arena_defenses to anon, authenticated;
grant insert, update, delete on public.arena_defenses to authenticated;

-- Wertet einen eigenen Arena-Kampf: Sieg +25, Niederlage -15 (nie unter 0).
-- Zwischen zwei gewerteten Kämpfen müssen mindestens 20 Sekunden liegen.
-- Liefert die neue Wertung, oder NULL, wenn der Spieler kein Team hat oder zu schnell meldet.
create or replace function public.arena_record_battle(p_won boolean)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_rating integer;
begin
  if v_user is null then
    return null;
  end if;
  perform set_config('battle_dogs.arena_trusted', 'on', true);
  update public.arena_defenses
     set arena_rating = greatest(0, arena_rating + case when p_won then 25 else -15 end),
         last_battle_at = now()
   where user_id = v_user
     and (last_battle_at is null or last_battle_at < now() - interval '20 seconds')
  returning arena_rating into v_rating;
  perform set_config('battle_dogs.arena_trusted', 'off', true);
  return v_rating;
end;
$$;

revoke all on function public.arena_record_battle(boolean) from public, anon;
grant execute on function public.arena_record_battle(boolean) to authenticated;

-- =====================================================================
-- 2. Wöchentliche Dojo-Saisons: bester Durchgang pro Spieler und Kalenderwoche
-- =====================================================================

create table if not exists public.dojo_weekly_leaderboard (
  id            bigint generated always as identity primary key,
  user_id       uuid not null references auth.users (id) on delete cascade,
  -- ISO-Kalenderwoche, z. B. '2026-W50'
  season_id     text not null,
  trainer_name  text not null,
  score         integer not null,
  wave_reached  integer not null default 0,
  deck_snapshot jsonb not null default '[]'::jsonb,
  created_at    timestamptz not null default now(),

  constraint dojo_weekly_one_per_season unique (season_id, user_id),
  constraint dojo_weekly_season_format check (season_id ~ '^[0-9]{4}-W[0-9]{2}$'),
  constraint dojo_weekly_score_range check (score >= 0 and score <= 10000000),
  constraint dojo_weekly_wave_range check (wave_reached >= 0 and wave_reached <= 1000),
  constraint dojo_weekly_name_length check (char_length(trainer_name) between 3 and 16),
  constraint dojo_weekly_name_chars check (trainer_name ~ '^[A-Za-z0-9ÄÖÜäöüß _-]+$'),
  constraint dojo_weekly_name_trimmed check (trainer_name = btrim(trainer_name)),
  constraint dojo_weekly_deck_shape check (
    jsonb_typeof(deck_snapshot) = 'array' and jsonb_array_length(deck_snapshot) <= 5
  )
);

comment on table public.dojo_weekly_leaderboard is 'Saison-Rangliste des Dojos: ein Eintrag pro Spieler und Kalenderwoche.';

create index if not exists dojo_weekly_season_score_idx
  on public.dojo_weekly_leaderboard (season_id, score desc, created_at asc);

-- Serverseitige Regeln bei jedem Schreiben:
-- * Geschrieben wird nur in die laufende Kalenderwoche (Serverzeit, ISO-Woche).
-- * Ein Update senkt den Punktestand nie; created_at markiert, wann der Bestwert erreicht wurde.
create or replace function public.dojo_weekly_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.season_id <> to_char(now(), 'IYYY-"W"IW') then
    raise exception 'Die Saison % ist nicht die laufende Woche.', new.season_id
      using errcode = 'check_violation';
  end if;
  if tg_op = 'UPDATE' then
    new.id := old.id;
    new.user_id := old.user_id;
    new.season_id := old.season_id;
    if new.score <= old.score then
      new.score := old.score;
      new.wave_reached := old.wave_reached;
      new.deck_snapshot := old.deck_snapshot;
      new.created_at := old.created_at;
      return new;
    end if;
  end if;
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists dojo_weekly_guard on public.dojo_weekly_leaderboard;
create trigger dojo_weekly_guard
  before insert or update on public.dojo_weekly_leaderboard
  for each row execute function public.dojo_weekly_guard();

alter table public.dojo_weekly_leaderboard enable row level security;

drop policy if exists "Saison-Rangliste lesen" on public.dojo_weekly_leaderboard;
create policy "Saison-Rangliste lesen"
  on public.dojo_weekly_leaderboard for select
  to anon, authenticated
  using (true);

drop policy if exists "Eigenen Saison-Eintrag anlegen" on public.dojo_weekly_leaderboard;
create policy "Eigenen Saison-Eintrag anlegen"
  on public.dojo_weekly_leaderboard for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Eigenen Saison-Eintrag aktualisieren" on public.dojo_weekly_leaderboard;
create policy "Eigenen Saison-Eintrag aktualisieren"
  on public.dojo_weekly_leaderboard for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Keine Delete-Policy: Saison-Einträge bleiben als Historie für die Wochen-Belohnung erhalten.

revoke all on public.dojo_weekly_leaderboard from anon, authenticated;
grant select on public.dojo_weekly_leaderboard to anon, authenticated;
grant insert, update on public.dojo_weekly_leaderboard to authenticated;

-- Platz eines Spielers in einer Saison (1-basiert), NULL ohne Eintrag.
-- Wird beim Wochenwechsel für die Top-10-/Top-50-Belohnung der Vorwoche abgefragt.
create or replace function public.dojo_weekly_rank(p_user uuid, p_season text)
returns integer
language sql
stable
set search_path = ''
as $$
  select (
    select 1 + count(*)::integer
    from public.dojo_weekly_leaderboard other
    where other.season_id = me.season_id
      and (other.score > me.score
           or (other.score = me.score and other.created_at < me.created_at))
  )
  from public.dojo_weekly_leaderboard me
  where me.user_id = p_user
    and me.season_id = p_season;
$$;

grant execute on function public.dojo_weekly_rank(uuid, text) to anon, authenticated;
