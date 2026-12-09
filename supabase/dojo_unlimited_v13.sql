-- The Battle Dogs v13.2: Dojo ohne Hunde-Limit, neue Plausibilitätsgrenzen für submit_dojo_score
-- Im Supabase-Dashboard unter "SQL Editor" einmal komplett ausführen, nach anticheat_v12.sql.
-- Vor dem Ausrollen der Spielversion 13.2 ausführen, sonst lehnt der Server neue Dojo-Rekorde als unplausibel ab.
--
-- Im Dojo und in der Dojo-Saison gibt es ab v13.2 kein 15-Hunde-Limit mehr. Volle Rudel teilen deutlich mehr aus,
-- deshalb steigen die Obergrenzen. Gemessen (3 Minuten, Auto-Kampf, sehr großzügige Boni, beste Decks):
--   Gesamtlevel 50 je Hund (Deck-Stärke 250), ohne Prestige: bis ~6,9 Mio. Punkte, ~690.000 pro Welle
--   Gesamtlevel 60 (Stärke 300), Prestige 5:                  bis ~12,4 Mio. Punkte
--   Gesamtlevel 80 (Stärke 400), Prestige 20:                 bis ~23,4 Mio. Punkte, ~1,95 Mio. pro Welle
--
-- Neue Prüfungen (Rest unverändert: Anmeldung, Welle 1 bis 60, Rate-Limit 45 Sekunden, Werte aus dem Cloud-Spielstand):
--   2. Punkte ≤ Welle × 1.500.000 × (1 + Prestige × 0,1)
--   3. Punkte ≤ (3.000.000 + Deck-Stärke × 40.000) × (1 + Prestige × 0,1)
-- Beispiele für Grenze 3: Stärke 250 / P0 = 13 Mio., Stärke 300 / P5 = 22,5 Mio., Stärke 400 / P20 = 57 Mio.
-- Bestehende Einträge der Bestenlisten bleiben unverändert.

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
  v_wave_cap := p_wave_reached::bigint * 1500000 * (10 + v_prestige) / 10;
  if p_wave_reached < 1 or p_wave_reached > 60 or p_score < 0 or p_score > v_wave_cap then
    raise exception 'Score failed plausibility check' using errcode = 'check_violation',
      detail = format('Welle %s erlaubt höchstens %s Punkte.', p_wave_reached, v_wave_cap);
  end if;

  -- 3. Stärke-Obergrenze passend zum Fortschritt
  v_cap := (3000000 + v_rank::bigint * 40000) * (10 + v_prestige) / 10;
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
