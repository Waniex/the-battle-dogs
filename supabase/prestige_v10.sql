-- The Battle Dogs v10.0: Alpha-Prestige (New Game+)
-- Im Supabase-Dashboard unter "SQL Editor" einmal komplett ausführen, nach setup.sql, dojo_leaderboard.sql,
-- arena_season.sql und social_v6.sql. Das Skript ist wiederholbar.
--
-- Jede Tabelle bekommt die Spalte prestige_level (0 = noch keine Wiedergeburt). Bestehende Zeilen starten auf 0,
-- ältere Spielversionen schreiben die Spalte nicht und funktionieren unverändert weiter.

-- ---------------------------------------------------------------- Cloud-Spielstand
-- Die Prestige-Stufe steht im Spielstand selbst (save_data.prestigeLevel); die Spalte wird daraus berechnet,
-- damit sie nie vom Spielstand abweichen kann. Kaputte oder fehlende Werte zählen als 0, höchstens 100.
alter table public.player_saves
  add column if not exists prestige_level integer
  generated always as (
    case
      when jsonb_typeof(save_data -> 'prestigeLevel') = 'number'
        then least(100, greatest(0, floor((save_data ->> 'prestigeLevel')::numeric)))::integer
      else 0
    end
  ) stored;

comment on column public.player_saves.prestige_level is 'Prestige-Stufe aus save_data.prestigeLevel (berechnet).';

-- ---------------------------------------------------------------- Bestenlisten, Arena und Rudel
alter table public.dojo_leaderboard add column if not exists prestige_level integer not null default 0;
alter table public.dojo_weekly_leaderboard add column if not exists prestige_level integer not null default 0;
alter table public.arena_defenses add column if not exists prestige_level integer not null default 0;
alter table public.clan_members add column if not exists prestige_level integer not null default 0;

do $$
declare
  target text;
begin
  foreach target in array array['dojo_leaderboard', 'dojo_weekly_leaderboard', 'arena_defenses', 'clan_members'] loop
    if not exists (
      select 1 from pg_constraint
      where conname = target || '_prestige_range' and conrelid = ('public.' || target)::regclass
    ) then
      execute format(
        'alter table public.%I add constraint %I check (prestige_level between 0 and 100)',
        target,
        target || '_prestige_range'
      );
    end if;
  end loop;
end;
$$;

-- Rudel-Mitglieder ändern ihre Zeile nur über Spalten-Rechte; die Policy „Eigenen Rudel-Namen ändern“
-- (social_v6.sql) erlaubt ohnehin nur die eigene Zeile.
grant update (trainer_name, prestige_level) on public.clan_members to authenticated;
