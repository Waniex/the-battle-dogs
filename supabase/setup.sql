-- The Battle Dogs: Cloud-Spielstände
-- Im Supabase-Dashboard unter "SQL Editor" einmal komplett ausführen.
-- Das Skript ist wiederholbar: Bestehende Tabelle, Trigger und Policies werden nicht doppelt angelegt.

-- Ein Spielstand pro Benutzer. Wird ein Benutzer gelöscht, verschwindet sein Spielstand mit.
create table if not exists public.player_saves (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  save_data  jsonb not null,
  updated_at timestamptz not null default now(),
  -- Schutz vor Missbrauch: Ein Spielstand ist wenige Kilobyte groß, mehr als 256 kB wird abgelehnt.
  constraint player_saves_size check (pg_column_size(save_data) < 262144),
  constraint player_saves_is_object check (jsonb_typeof(save_data) = 'object')
);

comment on table public.player_saves is 'Cloud-Spielstände von The Battle Dogs, genau einer pro Benutzer.';

-- updated_at bei jeder Änderung serverseitig setzen, unabhängig von der Uhr des Geräts.
create or replace function public.player_saves_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists player_saves_touch on public.player_saves;
create trigger player_saves_touch
  before insert or update on public.player_saves
  for each row execute function public.player_saves_touch();

-- Row Level Security: Ohne passende Policy sieht und ändert niemand etwas.
alter table public.player_saves enable row level security;

-- Nur angemeldete Benutzer, und nur die eigene Zeile.
drop policy if exists "Eigenen Spielstand lesen" on public.player_saves;
create policy "Eigenen Spielstand lesen"
  on public.player_saves for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Eigenen Spielstand anlegen" on public.player_saves;
create policy "Eigenen Spielstand anlegen"
  on public.player_saves for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Eigenen Spielstand ändern" on public.player_saves;
create policy "Eigenen Spielstand ändern"
  on public.player_saves for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Eigenen Spielstand löschen" on public.player_saves;
create policy "Eigenen Spielstand löschen"
  on public.player_saves for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Gäste (Rolle anon) bekommen keinerlei Rechte auf die Tabelle.
revoke all on public.player_saves from anon;
grant select, insert, update, delete on public.player_saves to authenticated;
