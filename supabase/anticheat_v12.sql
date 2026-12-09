-- The Battle Dogs v12.0: Anti-Cheat für die Dojo-Bestenlisten
-- Im Supabase-Dashboard unter "SQL Editor" einmal komplett ausführen, nach setup.sql, dojo_leaderboard.sql,
-- arena_season.sql, social_v6.sql und prestige_v10.sql. Das Skript ist wiederholbar.
--
-- Ab jetzt schreibt kein Client mehr direkt in dojo_leaderboard oder dojo_weekly_leaderboard.
-- Jeder Dojo-Rekord läuft über die Funktion submit_dojo_score, die ihn vorher auf Plausibilität prüft.
-- Lesen bleibt für alle erlaubt, auch für Gäste ohne Konto.
--
-- WICHTIG: Ältere Spielversionen (vor v12) laden Rekorde noch per direktem Upsert hoch. Diese Uploads
-- schlagen nach dem Skript fehl; das Spiel läuft weiter, nur die Online-Bestenliste nimmt nichts mehr an,
-- bis die neue Version eingespielt ist.

-- =====================================================================
-- 1. Direkte Schreibrechte entziehen: nur noch SELECT für anon und authenticated
-- =====================================================================

revoke insert, update, delete on public.dojo_leaderboard from anon, authenticated;
revoke insert, update, delete on public.dojo_weekly_leaderboard from anon, authenticated;
grant select on public.dojo_leaderboard to anon, authenticated;
grant select on public.dojo_weekly_leaderboard to anon, authenticated;

-- Die Schreib-Policies werden nicht mehr gebraucht; ohne Policy kann RLS nichts mehr freigeben.
drop policy if exists "Eigenen Eintrag anlegen" on public.dojo_leaderboard;
drop policy if exists "Eigenen Eintrag aktualisieren" on public.dojo_leaderboard;
drop policy if exists "Eigenen Saison-Eintrag anlegen" on public.dojo_weekly_leaderboard;
drop policy if exists "Eigenen Saison-Eintrag aktualisieren" on public.dojo_weekly_leaderboard;

-- =====================================================================
-- 2. Protokoll für das Rate-Limit: wann hat ein Spieler zuletzt einen Rekord eingereicht?
-- =====================================================================

create table if not exists public.dojo_submissions (
  user_id           uuid primary key references auth.users (id) on delete cascade,
  last_submitted_at timestamptz not null default now(),
  submissions       integer not null default 0,
  constraint dojo_submissions_count check (submissions >= 0)
);

comment on table public.dojo_submissions is 'Letzte Dojo-Einreichung je Spieler (Rate-Limit für submit_dojo_score).';

-- RLS ohne Policy: Clients sehen und ändern die Tabelle nie, nur submit_dojo_score schreibt hinein.
alter table public.dojo_submissions enable row level security;
revoke all on public.dojo_submissions from anon, authenticated;

-- =====================================================================
-- 3. Deck-Stärke aus dem Cloud-Spielstand
-- =====================================================================

-- Summe der Gesamtlevel (Level + Bonus-Level aus Duplikaten) der Hunde im Deck eines Spielstands.
-- Fehlende oder kaputte Werte zählen als 0; jeder Hund zählt höchstens mit Level 1000.
create or replace function public.dojo_deck_level_sum(p_save jsonb)
returns integer
language sql
immutable
set search_path = ''
as $$
  select coalesce(sum(
    least(1000, greatest(0,
      case when jsonb_typeof(p_save -> 'upgrades' -> 'dogs' -> dog.id) = 'number'
        then floor((p_save -> 'upgrades' -> 'dogs' ->> dog.id)::numeric) else 0 end
      + case when jsonb_typeof(p_save -> 'plusLevels' -> dog.id) = 'number'
        then floor((p_save -> 'plusLevels' ->> dog.id)::numeric) else 0 end
    ))
  ), 0)::integer
  from (
    select distinct value as id
    from jsonb_array_elements_text(
      case when jsonb_typeof(p_save -> 'deck') = 'array' then p_save -> 'deck' else '[]'::jsonb end
    ) as deck(value)
    limit 5
  ) as dog;
$$;

revoke all on function public.dojo_deck_level_sum(jsonb) from public, anon, authenticated;

-- =====================================================================
-- 4. submit_dojo_score: geprüfter Rekord-Upload für Allzeit- und Saison-Bestenliste
-- =====================================================================

-- Parameter:
--   p_trainer_name    Zwinger-Name (3 bis 16 Zeichen, prüfen die Tabellen-Constraints)
--   p_score           Punkte des Durchgangs
--   p_wave_reached    erreichte Welle (1 bis 60)
--   p_deck_snapshot   Deck als JSON-Array von Hunde-IDs, höchstens 5
--   p_season_id       ISO-Kalenderwoche wie '2026-W50'; NULL = nur Allzeit-Liste
--   p_user_rank       Deck-Stärke: Summe der Gesamtlevel der Deck-Hunde
--   p_prestige_level  Alpha-Prestige-Stufe (0 bis 100)
--
-- Prüfungen, bei Verstoß wird mit Exception abgebrochen und nichts geschrieben:
--   1. Nur angemeldete Spieler.
--   2. Welle 1 bis 60, Punkte 0 bis Welle × 40.000 × (1 + Prestige × 0,1).
--   3. Stärke-Grenze: Punkte ≤ 60.000 + Deck-Stärke × 1.500 + Prestige × 120.000.
--      Deck-Stärke und Prestige stammen aus dem Cloud-Spielstand, sofern einer existiert;
--      höhere Angaben des Clients zählen dann nicht.
--   4. Rate-Limit: höchstens eine Einreichung alle 45 Sekunden.
-- Danach: Allzeit-Eintrag nur bei höherem Punktestand (der Zwinger-Name wird immer übernommen),
-- Saison-Eintrag ebenso pro Woche. Rückgabe: was sich verbessert hat und die aktuellen Bestwerte.
create or replace function public.submit_dojo_score(
  p_trainer_name   text,
  p_score          integer,
  p_wave_reached   integer,
  p_deck_snapshot  jsonb,
  p_season_id      text,
  p_user_rank      integer,
  p_prestige_level integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user        uuid := auth.uid();
  v_save        jsonb;
  v_rank        integer;
  v_prestige    integer;
  v_cap         bigint;
  v_wave_cap    bigint;
  v_last        timestamptz;
  v_old_best    integer;
  v_old_season  integer;
  v_best        integer;
  v_season_best integer;
begin
  -- 1. Nur angemeldete Spieler
  if v_user is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  if p_score is null or p_wave_reached is null or p_trainer_name is null then
    raise exception 'Score failed plausibility check' using errcode = 'check_violation',
      detail = 'Punkte, Welle und Zwinger-Name sind Pflicht.';
  end if;

  -- Deck-Stärke und Prestige: Werte aus dem Cloud-Spielstand haben Vorrang, der Client darf nur weniger angeben.
  v_rank := least(5000, greatest(0, coalesce(p_user_rank, 0)));
  v_prestige := least(100, greatest(0, coalesce(p_prestige_level, 0)));
  select s.save_data into v_save from public.player_saves s where s.user_id = v_user;
  if v_save is not null then
    v_rank := least(v_rank, public.dojo_deck_level_sum(v_save));
    v_prestige := least(v_prestige, (select s.prestige_level from public.player_saves s where s.user_id = v_user));
  end if;

  -- 2. Wellen-Rahmen und Punkte pro Welle
  v_wave_cap := p_wave_reached::bigint * 40000 * (10 + v_prestige) / 10;
  if p_wave_reached < 1 or p_wave_reached > 60 or p_score < 0 or p_score > v_wave_cap then
    raise exception 'Score failed plausibility check' using errcode = 'check_violation',
      detail = format('Welle %s erlaubt höchstens %s Punkte.', p_wave_reached, v_wave_cap);
  end if;

  -- 3. Stärke-Obergrenze passend zum Fortschritt
  v_cap := 60000 + v_rank::bigint * 1500 + v_prestige::bigint * 120000;
  if p_score > v_cap then
    raise exception 'Score failed plausibility check' using errcode = 'check_violation',
      detail = format('Deck-Stärke %s und Prestige %s erlauben höchstens %s Punkte.', v_rank, v_prestige, v_cap);
  end if;

  -- 4. Rate-Limit: mindestens 45 Sekunden seit der letzten Einreichung (Zeile wird bis zum Ende gesperrt)
  select d.last_submitted_at into v_last from public.dojo_submissions d where d.user_id = v_user for update;
  if v_last is not null and v_last > now() - interval '45 seconds' then
    raise exception 'Too many submissions' using errcode = 'P0001',
      detail = format('Nächster Versuch in %s Sekunden.', ceil(extract(epoch from v_last + interval '45 seconds' - now())));
  end if;
  insert into public.dojo_submissions as d (user_id, last_submitted_at, submissions)
  values (v_user, now(), 1)
  on conflict (user_id) do update set last_submitted_at = now(), submissions = d.submissions + 1;

  -- 5a. Allzeit-Bestenliste: neuer Eintrag oder höherer Punktestand; der Name wird immer übernommen.
  select l.score into v_old_best from public.dojo_leaderboard l where l.user_id = v_user;
  if v_old_best is null then
    insert into public.dojo_leaderboard (user_id, trainer_name, score, wave_reached, deck_snapshot, prestige_level)
    values (v_user, p_trainer_name, p_score, p_wave_reached, coalesce(p_deck_snapshot, '[]'::jsonb), v_prestige);
  elsif p_score > v_old_best then
    update public.dojo_leaderboard
    set trainer_name = p_trainer_name, score = p_score, wave_reached = p_wave_reached,
        deck_snapshot = coalesce(p_deck_snapshot, '[]'::jsonb), prestige_level = v_prestige
    where user_id = v_user;
  else
    update public.dojo_leaderboard
    set trainer_name = p_trainer_name, prestige_level = greatest(prestige_level, v_prestige)
    where user_id = v_user and (trainer_name <> p_trainer_name or prestige_level < v_prestige);
  end if;
  select l.score into v_best from public.dojo_leaderboard l where l.user_id = v_user;

  -- 5b. Saison-Bestenliste der laufenden Woche (der Trigger dojo_weekly_guard lehnt fremde Wochen ab).
  if p_season_id is not null then
    select w.score into v_old_season
    from public.dojo_weekly_leaderboard w
    where w.user_id = v_user and w.season_id = p_season_id;
    if v_old_season is null then
      insert into public.dojo_weekly_leaderboard (user_id, season_id, trainer_name, score, wave_reached, deck_snapshot, prestige_level)
      values (v_user, p_season_id, p_trainer_name, p_score, p_wave_reached, coalesce(p_deck_snapshot, '[]'::jsonb), v_prestige);
    elsif p_score > v_old_season then
      update public.dojo_weekly_leaderboard
      set trainer_name = p_trainer_name, score = p_score, wave_reached = p_wave_reached,
          deck_snapshot = coalesce(p_deck_snapshot, '[]'::jsonb), prestige_level = v_prestige
      where user_id = v_user and season_id = p_season_id;
    end if;
    select w.score into v_season_best
    from public.dojo_weekly_leaderboard w
    where w.user_id = v_user and w.season_id = p_season_id;
  end if;

  return jsonb_build_object(
    'best_improved', v_old_best is null or p_score > v_old_best,
    'best_score', v_best,
    'season_improved', p_season_id is not null and (v_old_season is null or p_score > v_old_season),
    'season_score', v_season_best
  );
end;
$$;

revoke all on function public.submit_dojo_score(text, integer, integer, jsonb, text, integer, integer) from public, anon;
grant execute on function public.submit_dojo_score(text, integer, integer, jsonb, text, integer, integer) to authenticated;
