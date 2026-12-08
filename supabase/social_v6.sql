-- The Battle Dogs v6: Arena-Rache, globaler Live-Ticker und Rudel-Clans
-- Im Supabase-Dashboard unter "SQL Editor" einmal komplett ausführen
-- (nach setup.sql, dojo_leaderboard.sql und arena_season.sql). Das Skript ist wiederholbar.
--
-- Grundsatz: Alles, was Wertung, Rudel-Punkte oder Truhen betrifft, schreibt der Client nicht direkt,
-- sondern nur über die Funktionen in diesem Skript. Die Funktionen prüfen Abklingzeiten,
-- Mitgliedschaft und Wochengrenzen auf dem Server.

-- =====================================================================
-- 0. Kalenderwoche (Europe/Berlin), passend zu den Wochen im Spiel
-- =====================================================================

-- Liefert die ISO-Woche als 'IYYY-"W"IW', z. B. '2026-W50'.
-- p_weeks_back = 1 ergibt die Vorwoche.
create or replace function public.battle_dogs_week(p_weeks_back integer default 0)
returns text
language sql
stable
set search_path = ''
as $$
  select to_char(
    (now() at time zone 'Europe/Berlin') - make_interval(weeks => greatest(0, p_weeks_back)),
    'IYYY-"W"IW'
  );
$$;

grant execute on function public.battle_dogs_week(integer) to anon, authenticated;

-- =====================================================================
-- 1. Rudel-Clans (bis zu 20 Spieler)
-- =====================================================================

create table if not exists public.clans (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null,
  tag                text not null,
  color              text not null default '#f59f00',
  min_rating         integer not null default 0,
  owner_id           uuid references auth.users (id) on delete set null,
  member_count       integer not null default 0,
  -- Rudel-Punkte der laufenden Woche und der Vorwoche (für die Montags-Abholung)
  week_id            text not null default public.battle_dogs_week(0),
  weekly_points      integer not null default 0,
  prev_week_id       text,
  prev_weekly_points integer not null default 0,
  created_at         timestamptz not null default now(),

  constraint clans_name_length check (char_length(name) between 3 and 20),
  constraint clans_name_chars check (name ~ '^[A-Za-z0-9ÄÖÜäöüß _-]+$'),
  constraint clans_name_trimmed check (name = btrim(name)),
  constraint clans_tag_format check (tag ~ '^[A-Z0-9]{3,4}$'),
  constraint clans_color_format check (color ~ '^#[0-9a-f]{6}$'),
  constraint clans_min_rating_range check (min_rating between 0 and 5000),
  constraint clans_member_count_range check (member_count between 0 and 20),
  constraint clans_week_format check (week_id ~ '^[0-9]{4}-W[0-9]{2}$'),
  constraint clans_prev_week_format check (prev_week_id is null or prev_week_id ~ '^[0-9]{4}-W[0-9]{2}$'),
  constraint clans_points_range check (weekly_points >= 0 and prev_weekly_points >= 0)
);

comment on table public.clans is 'Rudel-Clans mit bis zu 20 Mitgliedern und gemeinsamer Wochenwertung.';

create unique index if not exists clans_name_unique on public.clans (lower(name));
create unique index if not exists clans_tag_unique on public.clans (tag);
create index if not exists clans_weekly_points_idx on public.clans (week_id, weekly_points desc);

create table if not exists public.clan_members (
  user_id            uuid primary key references auth.users (id) on delete cascade,
  clan_id            uuid not null references public.clans (id) on delete cascade,
  trainer_name       text not null,
  -- Eigene Rudel-Punkte der laufenden Woche und der Vorwoche
  week_id            text not null default public.battle_dogs_week(0),
  weekly_points      integer not null default 0,
  prev_week_id       text,
  prev_weekly_points integer not null default 0,
  total_points       bigint not null default 0,
  -- Abklingzeit für Punkte-Meldungen
  last_points_at     timestamptz,
  -- Woche der zuletzt geöffneten Sonntags-Truhe
  last_claimed_week  text,
  joined_at          timestamptz not null default now(),

  constraint clan_members_name_length check (char_length(trainer_name) between 3 and 16),
  constraint clan_members_name_chars check (trainer_name ~ '^[A-Za-z0-9ÄÖÜäöüß _-]+$'),
  constraint clan_members_name_trimmed check (trainer_name = btrim(trainer_name)),
  constraint clan_members_week_format check (week_id ~ '^[0-9]{4}-W[0-9]{2}$'),
  constraint clan_members_prev_week_format check (prev_week_id is null or prev_week_id ~ '^[0-9]{4}-W[0-9]{2}$'),
  constraint clan_members_claim_format check (last_claimed_week is null or last_claimed_week ~ '^[0-9]{4}-W[0-9]{2}$'),
  constraint clan_members_points_range check (weekly_points >= 0 and prev_weekly_points >= 0 and total_points >= 0)
);

comment on table public.clan_members is 'Mitgliedschaften in Rudel-Clans, höchstens ein Rudel pro Spieler.';

create index if not exists clan_members_clan_idx on public.clan_members (clan_id, weekly_points desc);

-- Mitgliederzahl pflegen, Anführer-Wechsel beim Austritt und leere Rudel auflösen.
create or replace function public.clan_members_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_remaining integer;
begin
  perform set_config('battle_dogs.clan_trusted', 'on', true);

  if tg_op = 'INSERT' then
    update public.clans set member_count = member_count + 1 where id = new.clan_id;
    perform set_config('battle_dogs.clan_trusted', 'off', true);
    return new;
  end if;

  update public.clans
     set member_count = greatest(0, member_count - 1)
   where id = old.clan_id
  returning member_count into v_remaining;

  if v_remaining is null then
    perform set_config('battle_dogs.clan_trusted', 'off', true);
    return old;
  end if;

  if v_remaining = 0 then
    delete from public.clans where id = old.clan_id;
  else
    update public.clans c
       set owner_id = (
         select m.user_id
           from public.clan_members m
          where m.clan_id = old.clan_id
          order by m.total_points desc, m.joined_at asc
          limit 1
       )
     where c.id = old.clan_id
       and (c.owner_id is null or c.owner_id = old.user_id);
  end if;
  perform set_config('battle_dogs.clan_trusted', 'off', true);
  return old;
end;
$$;

revoke all on function public.clan_members_count() from public, anon, authenticated;

drop trigger if exists clan_members_count on public.clan_members;
create trigger clan_members_count
  after insert or delete on public.clan_members
  for each row execute function public.clan_members_count();

-- Direkte Änderungen durch den Anführer: nur Wappenfarbe und Mindest-Wertung.
-- Spieler ändern nur ihren eigenen Anzeigenamen. Alles andere läuft über die Funktionen unten.
create or replace function public.clans_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(current_setting('battle_dogs.clan_trusted', true), '') <> 'on' then
    new.id := old.id;
    new.name := old.name;
    new.tag := old.tag;
    new.owner_id := old.owner_id;
    new.member_count := old.member_count;
    new.week_id := old.week_id;
    new.weekly_points := old.weekly_points;
    new.prev_week_id := old.prev_week_id;
    new.prev_weekly_points := old.prev_weekly_points;
    new.created_at := old.created_at;
  end if;
  new.color := lower(new.color);
  return new;
end;
$$;

drop trigger if exists clans_guard on public.clans;
create trigger clans_guard
  before update on public.clans
  for each row execute function public.clans_guard();

alter table public.clans enable row level security;
alter table public.clan_members enable row level security;

drop policy if exists "Rudel lesen" on public.clans;
create policy "Rudel lesen"
  on public.clans for select
  to anon, authenticated
  using (true);

drop policy if exists "Eigenes Rudel als Anführer ändern" on public.clans;
create policy "Eigenes Rudel als Anführer ändern"
  on public.clans for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists "Rudel-Mitglieder lesen" on public.clan_members;
create policy "Rudel-Mitglieder lesen"
  on public.clan_members for select
  to anon, authenticated
  using (true);

drop policy if exists "Eigenen Rudel-Namen ändern" on public.clan_members;
create policy "Eigenen Rudel-Namen ändern"
  on public.clan_members for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.clans from anon, authenticated;
grant select on public.clans to anon, authenticated;
grant update (color, min_rating) on public.clans to authenticated;

revoke all on public.clan_members from anon, authenticated;
grant select on public.clan_members to anon, authenticated;
grant update (trainer_name) on public.clan_members to authenticated;

-- Schreibt einem Mitglied und seinem Rudel Punkte gut, mit Wochenwechsel.
-- Nur für die Funktionen dieses Skripts, nicht vom Client aufrufbar.
-- Liefert die gutgeschriebenen Punkte, 0 ohne Rudel.
create or replace function public.clan_award(p_user uuid, p_points integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_week text := public.battle_dogs_week(0);
  v_prev text := public.battle_dogs_week(1);
  v_points integer := greatest(0, coalesce(p_points, 0));
  v_clan uuid;
begin
  if p_user is null or v_points = 0 then
    return 0;
  end if;

  update public.clan_members m
     set prev_week_id = case
           when m.week_id = v_week then m.prev_week_id
           when m.week_id = v_prev then m.week_id
           else null
         end,
         prev_weekly_points = case
           when m.week_id = v_week then m.prev_weekly_points
           when m.week_id = v_prev then m.weekly_points
           else 0
         end,
         weekly_points = case when m.week_id = v_week then m.weekly_points else 0 end + v_points,
         week_id = v_week,
         total_points = m.total_points + v_points,
         last_points_at = now()
   where m.user_id = p_user
  returning m.clan_id into v_clan;

  if v_clan is null then
    return 0;
  end if;

  perform set_config('battle_dogs.clan_trusted', 'on', true);
  update public.clans c
     set prev_week_id = case
           when c.week_id = v_week then c.prev_week_id
           when c.week_id = v_prev then c.week_id
           else null
         end,
         prev_weekly_points = case
           when c.week_id = v_week then c.prev_weekly_points
           when c.week_id = v_prev then c.weekly_points
           else 0
         end,
         weekly_points = case when c.week_id = v_week then c.weekly_points else 0 end + v_points,
         week_id = v_week
   where c.id = v_clan;
  perform set_config('battle_dogs.clan_trusted', 'off', true);

  return v_points;
end;
$$;

revoke all on function public.clan_award(uuid, integer) from public, anon, authenticated;

-- Rudel gründen. Die 500 Goldenen Knochen zieht das Spiel lokal ab.
-- Liefert die ID des neuen Rudels.
create or replace function public.clan_create(
  p_name text,
  p_tag text,
  p_color text,
  p_trainer_name text,
  p_min_rating integer default 0
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_clan uuid;
begin
  if v_user is null then
    raise exception 'Bitte zuerst anmelden.' using errcode = 'insufficient_privilege';
  end if;
  if exists (select 1 from public.clan_members where user_id = v_user) then
    raise exception 'Du bist schon in einem Rudel.' using errcode = 'unique_violation';
  end if;

  begin
    insert into public.clans (name, tag, color, min_rating, owner_id)
    values (
      btrim(p_name),
      upper(btrim(p_tag)),
      lower(btrim(p_color)),
      greatest(0, least(5000, coalesce(p_min_rating, 0))),
      v_user
    )
    returning id into v_clan;
  exception
    when unique_violation then
      raise exception 'Name oder Kürzel ist schon vergeben.' using errcode = 'unique_violation';
  end;

  insert into public.clan_members (user_id, clan_id, trainer_name)
  values (v_user, v_clan, btrim(p_trainer_name));

  return v_clan;
end;
$$;

revoke all on function public.clan_create(text, text, text, text, integer) from public, anon;
grant execute on function public.clan_create(text, text, text, text, integer) to authenticated;

-- Einem offenen Rudel beitreten: höchstens 20 Mitglieder, Mindest-Wertung aus der Arena
-- (ohne Verteidigungs-Team zählt die Startwertung 1000).
create or replace function public.clan_join(p_clan uuid, p_trainer_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_clan public.clans%rowtype;
  v_rating integer;
begin
  if v_user is null then
    raise exception 'Bitte zuerst anmelden.' using errcode = 'insufficient_privilege';
  end if;
  if exists (select 1 from public.clan_members where user_id = v_user) then
    raise exception 'Du bist schon in einem Rudel.' using errcode = 'unique_violation';
  end if;

  select * into v_clan from public.clans where id = p_clan for update;
  if not found then
    raise exception 'Dieses Rudel gibt es nicht mehr.' using errcode = 'no_data_found';
  end if;
  if v_clan.member_count >= 20 then
    raise exception 'Das Rudel ist voll (20/20).' using errcode = 'check_violation';
  end if;

  select coalesce(
    (select arena_rating from public.arena_defenses where user_id = v_user),
    1000
  ) into v_rating;
  if v_rating < v_clan.min_rating then
    raise exception 'Dieses Rudel verlangt mindestens % Arena-Punkte.', v_clan.min_rating
      using errcode = 'check_violation';
  end if;

  insert into public.clan_members (user_id, clan_id, trainer_name)
  values (v_user, p_clan, btrim(p_trainer_name));
end;
$$;

revoke all on function public.clan_join(uuid, text) from public, anon;
grant execute on function public.clan_join(uuid, text) to authenticated;

-- Rudel verlassen. Der Anführer-Posten geht an das Mitglied mit den meisten Punkten,
-- das letzte Mitglied löst das Rudel auf (siehe Trigger clan_members_count).
create or replace function public.clan_leave()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Bitte zuerst anmelden.' using errcode = 'insufficient_privilege';
  end if;
  delete from public.clan_members where user_id = auth.uid();
end;
$$;

revoke all on function public.clan_leave() from public, anon;
grant execute on function public.clan_leave() to authenticated;

-- Rudel-Punkte aus Kampagne und Dojo melden (Arena-Punkte kommen über arena_attack).
-- * 'campaign': Kampagnen-Sieg, immer 50 Punkte
-- * 'dojo':     floor(p_value / 200) Punkte, p_value ist der Dojo-Punktestand, höchstens 1500 pro Lauf
-- Zwischen zwei Meldungen müssen 20 Sekunden liegen.
-- Liefert die gutgeschriebenen Punkte, 0 ohne Rudel, NULL bei zu schneller Meldung.
create or replace function public.clan_add_points(p_source text, p_value integer default 0)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_last timestamptz;
  v_points integer;
begin
  if v_user is null then
    return 0;
  end if;

  select last_points_at into v_last from public.clan_members where user_id = v_user for update;
  if not found then
    return 0;
  end if;
  if v_last is not null and v_last > now() - interval '20 seconds' then
    return null;
  end if;

  v_points := case p_source
    when 'campaign' then 50
    when 'dojo' then least(1500, greatest(0, coalesce(p_value, 0)) / 200)
    else null
  end;
  if v_points is null then
    raise exception 'Unbekannte Punktequelle: %', p_source using errcode = 'invalid_parameter_value';
  end if;

  return public.clan_award(v_user, v_points);
end;
$$;

revoke all on function public.clan_add_points(text, integer) from public, anon;
grant execute on function public.clan_add_points(text, integer) to authenticated;

-- Sonntags-Truhe öffnen: für die laufende Woche oder nachträglich für die Vorwoche,
-- einmal pro Woche und nur mit mindestens 100 eigenen Wochenpunkten.
-- Welcher Wochentag gilt (Sonntag / Montag), entscheidet das Spiel; der Server verhindert
-- doppeltes Öffnen und Abholen für ältere Wochen.
-- Liefert {"week": ..., "tier": 1-5, "clan_points": ..., "own_points": ...}.
create or replace function public.clan_claim_chest(p_week text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_week text := public.battle_dogs_week(0);
  v_prev text := public.battle_dogs_week(1);
  v_member public.clan_members%rowtype;
  v_clan public.clans%rowtype;
  v_own integer;
  v_total integer;
  v_tier integer;
begin
  if v_user is null then
    raise exception 'Bitte zuerst anmelden.' using errcode = 'insufficient_privilege';
  end if;
  if p_week is null or p_week not in (v_week, v_prev) then
    raise exception 'Die Truhe der Woche % lässt sich nicht mehr öffnen.', p_week
      using errcode = 'check_violation';
  end if;

  select * into v_member from public.clan_members where user_id = v_user for update;
  if not found then
    raise exception 'Du bist in keinem Rudel.' using errcode = 'no_data_found';
  end if;
  if v_member.last_claimed_week is not null and v_member.last_claimed_week >= p_week then
    raise exception 'Diese Truhe hast du schon geöffnet.' using errcode = 'unique_violation';
  end if;

  v_own := case
    when v_member.week_id = p_week then v_member.weekly_points
    when v_member.prev_week_id = p_week then v_member.prev_weekly_points
    else 0
  end;
  if v_own < 100 then
    raise exception 'Du brauchst mindestens 100 eigene Rudel-Punkte in dieser Woche (bisher %).', v_own
      using errcode = 'check_violation';
  end if;

  select * into v_clan from public.clans where id = v_member.clan_id;
  v_total := case
    when v_clan.week_id = p_week then v_clan.weekly_points
    when v_clan.prev_week_id = p_week then v_clan.prev_weekly_points
    else 0
  end;
  v_tier := case
    when v_total >= 50000 then 5
    when v_total >= 30000 then 4
    when v_total >= 15000 then 3
    when v_total >= 7500 then 2
    when v_total >= 2500 then 1
    else 0
  end;
  if v_tier = 0 then
    raise exception 'Das Rudel hat die erste Truhenstufe (2.500 Punkte) noch nicht erreicht.'
      using errcode = 'check_violation';
  end if;

  update public.clan_members set last_claimed_week = p_week where user_id = v_user;

  return jsonb_build_object('week', p_week, 'tier', v_tier, 'clan_points', v_total, 'own_points', v_own);
end;
$$;

revoke all on function public.clan_claim_chest(text) from public, anon;
grant execute on function public.clan_claim_chest(text) to authenticated;

-- =====================================================================
-- 2. Arena-Rache: Kampflog und Rückkampf
-- =====================================================================

create table if not exists public.arena_battles (
  id              uuid primary key default gen_random_uuid(),
  attacker_id     uuid not null references auth.users (id) on delete cascade,
  attacker_name   text not null,
  attacker_rating integer not null default 1000,
  defender_id     uuid not null references auth.users (id) on delete cascade,
  -- Deck des Angreifers in Spawn-Reihenfolge, gleiche Form wie arena_defenses.defense_deck.
  -- Dient beim Rückkampf als gegnerisches Team.
  attacker_deck   jsonb not null,
  defender_won    boolean not null,
  -- Wertungsänderung des Angreifers
  rating_change   integer not null,
  avenged         boolean not null default false,
  -- Gesetzt, wenn dieser Kampf selbst ein Rückkampf war
  revenge_of      uuid references public.arena_battles (id) on delete set null,
  created_at      timestamptz not null default now(),

  constraint arena_battles_not_self check (attacker_id <> defender_id),
  constraint arena_battles_rating_change_range check (rating_change between -100 and 100),
  constraint arena_battles_name_length check (char_length(attacker_name) between 3 and 16),
  constraint arena_battles_deck_shape check (
    jsonb_typeof(attacker_deck) = 'array'
    and jsonb_array_length(attacker_deck) between 1 and 5
    and pg_column_size(attacker_deck) < 4096
  ),
  constraint arena_battles_avenged_only_lost check (not avenged or not defender_won)
);

comment on table public.arena_battles is 'Kampflog der Zwinger-Arena: wer hat wen angegriffen, mit welchem Deck.';

create index if not exists arena_battles_defender_idx on public.arena_battles (defender_id, created_at desc);
create index if not exists arena_battles_attacker_idx on public.arena_battles (attacker_id, created_at desc);
create index if not exists arena_battles_open_revenge_idx
  on public.arena_battles (defender_id)
  where not defender_won and not avenged;
create index if not exists arena_battles_revenge_of_idx on public.arena_battles (revenge_of);

alter table public.arena_battles enable row level security;

-- Lesen: nur Angreifer und Verteidiger des jeweiligen Kampfs.
drop policy if exists "Eigene Arena-Kämpfe lesen" on public.arena_battles;
create policy "Eigene Arena-Kämpfe lesen"
  on public.arena_battles for select
  to authenticated
  using ((select auth.uid()) in (attacker_id, defender_id));

-- Schreiben ausschließlich über arena_attack(). Gäste haben keinen Zugriff aufs Kampflog.
revoke all on public.arena_battles from anon, authenticated;
grant select on public.arena_battles to authenticated;

-- Wertet einen eigenen Arena-Kampf, schreibt das Kampflog und die Rudel-Punkte.
-- * p_defender:      Gegner-ID, NULL bei KI-Gegnern (dann ohne Kampflog)
-- * p_attacker_deck: eigenes Deck als [{"dog":..,"form":..,"level":..}, ...]
-- * p_revenge_of:    ID eines verlorenen Verteidigungs-Kampfs für den Rückkampf
-- Wertung: Sieg +25 (Rache-Sieg +50), Niederlage -15, nie unter 0.
-- Rudel-Punkte: Sieg +100, Rache-Sieg +200.
-- Zwischen zwei gewerteten Kämpfen müssen 20 Sekunden liegen.
-- Liefert {"rating", "rating_change", "battle_id", "clan_points", "avenged"} oder NULL
-- (kein eigenes Team oder zu schnelle Meldung).
create or replace function public.arena_attack(
  p_defender uuid,
  p_won boolean,
  p_attacker_deck jsonb,
  p_revenge_of uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_name text;
  v_old integer;
  v_rating integer;
  v_defender uuid := p_defender;
  v_revenge public.arena_battles%rowtype;
  v_is_revenge boolean := p_revenge_of is not null;
  v_battle uuid;
  v_points integer := 0;
begin
  if v_user is null then
    return null;
  end if;

  select trainer_name, arena_rating into v_name, v_old
    from public.arena_defenses
   where user_id = v_user
     for update;
  if not found then
    return null;
  end if;

  if v_is_revenge then
    select * into v_revenge
      from public.arena_battles
     where id = p_revenge_of
       and defender_id = v_user
       for update;
    if not found or v_revenge.defender_won or v_revenge.avenged then
      raise exception 'Diese Rache ist nicht mehr möglich.' using errcode = 'check_violation';
    end if;
    v_defender := v_revenge.attacker_id;
  elsif v_defender is not null then
    if v_defender = v_user then
      raise exception 'Gegen das eigene Team kann man nicht kämpfen.' using errcode = 'check_violation';
    end if;
    if not exists (select 1 from public.arena_defenses where user_id = v_defender) then
      raise exception 'Dieses Verteidigungs-Team gibt es nicht mehr.' using errcode = 'no_data_found';
    end if;
  end if;

  perform set_config('battle_dogs.arena_trusted', 'on', true);
  update public.arena_defenses
     set arena_rating = greatest(0, arena_rating + case
           when not p_won then -15
           when v_is_revenge then 50
           else 25
         end),
         last_battle_at = now()
   where user_id = v_user
     and (last_battle_at is null or last_battle_at < now() - interval '20 seconds')
  returning arena_rating into v_rating;
  perform set_config('battle_dogs.arena_trusted', 'off', true);

  if v_rating is null then
    return null;
  end if;

  if v_defender is not null then
    insert into public.arena_battles (
      attacker_id, attacker_name, attacker_rating, defender_id,
      attacker_deck, defender_won, rating_change, revenge_of
    )
    values (
      v_user, v_name, v_rating, v_defender,
      p_attacker_deck, not p_won, v_rating - v_old, p_revenge_of
    )
    returning id into v_battle;

    -- Alte Einträge des Verteidigers aufräumen, damit das Log klein bleibt.
    delete from public.arena_battles
     where defender_id = v_defender
       and created_at < now() - interval '30 days';
  end if;

  if v_is_revenge and p_won then
    update public.arena_battles set avenged = true where id = p_revenge_of;
  end if;

  if p_won then
    v_points := public.clan_award(v_user, case when v_is_revenge then 200 else 100 end);
  end if;

  return jsonb_build_object(
    'rating', v_rating,
    'rating_change', v_rating - v_old,
    'battle_id', v_battle,
    'clan_points', v_points,
    'avenged', v_is_revenge and p_won
  );
end;
$$;

revoke all on function public.arena_attack(uuid, boolean, jsonb, uuid) from public, anon;
grant execute on function public.arena_attack(uuid, boolean, jsonb, uuid) to authenticated;

-- =====================================================================
-- 3. Globaler Live-Jubel-Ticker
-- =====================================================================

create table if not exists public.global_ticker_events (
  id           bigint generated always as identity primary key,
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  trainer_name text not null,
  -- ultra_pull:  Ultra-Seltener Hund aus dem Gacha (detail = Hundename)
  -- true_form:   Level-20 True Form freigeschaltet (detail = Hundename, value = Level)
  -- crazed_boss: Verrückter Rudel-Boss besiegt (detail = Bossname)
  -- dojo_wave:   Welle 15+ im Dojo (value = Welle)
  kind         text not null,
  detail       text not null default '',
  value        integer,
  created_at   timestamptz not null default now(),

  constraint ticker_kind check (kind in ('ultra_pull', 'true_form', 'crazed_boss', 'dojo_wave')),
  constraint ticker_name_length check (char_length(trainer_name) between 3 and 16),
  constraint ticker_name_chars check (trainer_name ~ '^[A-Za-z0-9ÄÖÜäöüß _-]+$'),
  constraint ticker_detail_length check (char_length(detail) <= 60),
  constraint ticker_detail_chars check (detail ~ '^[A-Za-z0-9ÄÖÜäöüß .,:!?()+×-]*$'),
  constraint ticker_value_range check (value is null or value between 0 and 100000),
  constraint ticker_true_form_level check (kind <> 'true_form' or coalesce(value, 0) >= 20),
  constraint ticker_dojo_wave check (kind <> 'dojo_wave' or coalesce(value, 0) >= 15)
);

comment on table public.global_ticker_events is 'Große Erfolge aller Online-Spieler für den Live-Ticker im Hauptmenü.';

create index if not exists ticker_created_idx on public.global_ticker_events (created_at desc);
create index if not exists ticker_user_created_idx on public.global_ticker_events (user_id, created_at desc);

-- Serverseitige Regeln beim Eintragen:
-- * Zeitstempel vom Server, höchstens eine Meldung pro Spieler alle 5 Sekunden.
-- * Einträge älter als 7 Tage werden dabei aufgeräumt.
create or replace function public.ticker_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
      from public.global_ticker_events
     where user_id = new.user_id
       and created_at > now() - interval '5 seconds'
  ) then
    raise exception 'Zu viele Ticker-Meldungen, bitte kurz warten.' using errcode = 'check_violation';
  end if;
  new.created_at := now();
  delete from public.global_ticker_events where created_at < now() - interval '7 days';
  return new;
end;
$$;

revoke all on function public.ticker_guard() from public, anon, authenticated;

drop trigger if exists ticker_guard on public.global_ticker_events;
create trigger ticker_guard
  before insert on public.global_ticker_events
  for each row execute function public.ticker_guard();

alter table public.global_ticker_events enable row level security;

drop policy if exists "Ticker lesen" on public.global_ticker_events;
create policy "Ticker lesen"
  on public.global_ticker_events for select
  to anon, authenticated
  using (true);

drop policy if exists "Eigene Ticker-Meldung schreiben" on public.global_ticker_events;
create policy "Eigene Ticker-Meldung schreiben"
  on public.global_ticker_events for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

-- Keine Update- oder Delete-Policy: Meldungen sind unveränderlich.
revoke all on public.global_ticker_events from anon, authenticated;
grant select on public.global_ticker_events to anon, authenticated;
grant insert (user_id, trainer_name, kind, detail, value) on public.global_ticker_events to authenticated;

-- Supabase Realtime: neue Ticker-Meldungen per postgres_changes an alle Clients senden.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1
         from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = 'global_ticker_events'
     ) then
    alter publication supabase_realtime add table public.global_ticker_events;
  end if;
end;
$$;
