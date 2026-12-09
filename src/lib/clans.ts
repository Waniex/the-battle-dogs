import { seasonId } from '../game/season';
import {
  pointsForWeek,
  type ChestTier,
  type ClanDetails,
  type ClanMemberView,
  type ClanSummary,
  type WeeklyPoints,
} from '../game/clan';
import { sanitizePrestigeLevel } from '../game/prestige';
import { PRESTIGE_COLUMN, isMissingColumnError, supabase, withPrestigeFallback } from './supabaseClient';

/**
 * Rudel-Clans in Supabase (Tabellen clans und clan_members, Funktionen clan_create, clan_join, clan_leave,
 * clan_add_points und clan_claim_chest, siehe supabase/social_v6.sql). Alle Funktionen werfen bei Fehlern;
 * die Fehlermeldungen des Servers sind bereits deutsch und können direkt angezeigt werden.
 */

function requireClient() {
  if (!supabase) throw new Error('Die Online-Rudel sind nicht eingerichtet.');
  return supabase;
}

/** Lesbare Fehlermeldung aus einem Supabase-Fehler. */
export function clanErrorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const message = String((error as { message: unknown }).message);
    if (message && !/fetch|network/i.test(message)) return message;
  }
  return 'Der Rudel-Server ist gerade nicht erreichbar. Prüfe deine Verbindung.';
}

interface ClanRow {
  id: string;
  name: string;
  tag: string;
  color: string;
  min_rating: number;
  owner_id: string | null;
  member_count: number;
  week_id: string;
  weekly_points: number;
  prev_week_id: string | null;
  prev_weekly_points: number;
}

interface MemberRow {
  user_id: string;
  clan_id: string;
  trainer_name: string;
  week_id: string;
  weekly_points: number;
  prev_week_id: string | null;
  prev_weekly_points: number;
  /** Fehlt, solange prestige_v10.sql auf dem Server noch nicht lief. */
  prestige_level?: number;
}

const CLAN_COLUMNS =
  'id, name, tag, color, min_rating, owner_id, member_count, week_id, weekly_points, prev_week_id, prev_weekly_points';
const MEMBER_COLUMNS = 'user_id, clan_id, trainer_name, week_id, weekly_points, prev_week_id, prev_weekly_points';

function memberColumns(withPrestige: boolean): string {
  return withPrestige ? `${MEMBER_COLUMNS}, ${PRESTIGE_COLUMN}` : MEMBER_COLUMNS;
}

function weeklyOf(row: Pick<ClanRow, 'week_id' | 'weekly_points' | 'prev_week_id' | 'prev_weekly_points'>): WeeklyPoints {
  return { week: row.week_id, points: row.weekly_points, prevWeek: row.prev_week_id, prevPoints: row.prev_weekly_points };
}

function toSummary(row: ClanRow, now: Date): ClanSummary {
  return {
    id: row.id,
    name: row.name,
    tag: row.tag,
    color: row.color,
    minRating: row.min_rating,
    memberCount: row.member_count,
    points: pointsForWeek(weeklyOf(row), seasonId(now)),
    demo: false,
  };
}

/** Offene Rudel für die Suche, nach Wochenpunkten sortiert. `search` filtert nach Name oder Kürzel. */
export async function fetchClans(search: string, now: Date): Promise<ClanSummary[]> {
  let query = requireClient().from('clans').select(CLAN_COLUMNS).limit(40);
  const term = search.trim().replace(/[^A-Za-z0-9ÄÖÜäöüß _-]/g, '');
  if (term) query = query.or(`name.ilike."%${term}%",tag.ilike."%${term}%"`);
  const { data, error } = await query;
  if (error) throw error;
  return ((data ?? []) as ClanRow[])
    .map((row) => toSummary(row, now))
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, 'de'));
}

/** Eigenes Rudel mit allen Mitgliedern; null, wenn der Spieler in keinem Rudel ist. */
export async function fetchMyClan(userId: string, now: Date): Promise<ClanDetails | null> {
  const client = requireClient();
  const { data: own, error: ownError } = await client.from('clan_members').select(MEMBER_COLUMNS).eq('user_id', userId).maybeSingle();
  if (ownError) throw ownError;
  if (!own) return null;
  const me = own as MemberRow;
  const [clanResult, membersResult] = await Promise.all([
    client.from('clans').select(CLAN_COLUMNS).eq('id', me.clan_id).maybeSingle(),
    withPrestigeFallback((withPrestige) => client.from('clan_members').select(memberColumns(withPrestige)).eq('clan_id', me.clan_id)),
  ]);
  if (clanResult.error) throw clanResult.error;
  if (membersResult.error) throw membersResult.error;
  if (!clanResult.data) return null;
  const clan = clanResult.data as ClanRow;
  const week = seasonId(now);
  const members: ClanMemberView[] = ((membersResult.data ?? []) as unknown as MemberRow[])
    .map((row) => ({
      id: row.user_id,
      name: row.trainer_name,
      points: pointsForWeek(weeklyOf(row), week),
      leader: row.user_id === clan.owner_id,
      own: row.user_id === userId,
      prestige: sanitizePrestigeLevel(row.prestige_level),
    }))
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, 'de'));
  return {
    ...toSummary(clan, now),
    weekly: weeklyOf(clan),
    members,
    ownWeekly: weeklyOf(me),
    leader: clan.owner_id === userId,
  };
}

/**
 * Trägt die eigene Prestige-Stufe in die Mitgliederliste des Rudels ein. Ohne Rudel ändert sich nichts;
 * kennt der Server die Spalte noch nicht (prestige_v10.sql fehlt), passiert ebenfalls nichts.
 */
export async function syncClanPrestige(userId: string, prestige: number): Promise<void> {
  const { error } = await requireClient()
    .from('clan_members')
    .update({ [PRESTIGE_COLUMN]: sanitizePrestigeLevel(prestige) })
    .eq('user_id', userId);
  if (error && !isMissingColumnError(error)) throw error;
}

/** Kurzinfo zum eigenen Rudel für den Hauptmenü-Knopf. */
export async function fetchMyClanSummary(userId: string, now: Date): Promise<{ clan: ClanSummary; own: WeeklyPoints; weekly: WeeklyPoints } | null> {
  const client = requireClient();
  const { data: own, error } = await client.from('clan_members').select(MEMBER_COLUMNS).eq('user_id', userId).maybeSingle();
  if (error) throw error;
  if (!own) return null;
  const me = own as MemberRow;
  const { data: clan, error: clanError } = await client.from('clans').select(CLAN_COLUMNS).eq('id', me.clan_id).maybeSingle();
  if (clanError) throw clanError;
  if (!clan) return null;
  return { clan: toSummary(clan as ClanRow, now), own: weeklyOf(me), weekly: weeklyOf(clan as ClanRow) };
}

export async function createClan(name: string, tag: string, color: string, trainerName: string, minRating: number): Promise<string> {
  const { data, error } = await requireClient().rpc('clan_create', {
    p_name: name,
    p_tag: tag,
    p_color: color,
    p_trainer_name: trainerName,
    p_min_rating: minRating,
  });
  if (error) throw error;
  return String(data);
}

export async function joinClan(clanId: string, trainerName: string): Promise<void> {
  const { error } = await requireClient().rpc('clan_join', { p_clan: clanId, p_trainer_name: trainerName });
  if (error) throw error;
}

export async function leaveClan(): Promise<void> {
  const { error } = await requireClient().rpc('clan_leave');
  if (error) throw error;
}

/**
 * Meldet Rudel-Punkte aus Kampagne ('campaign', immer 50) oder Dojo ('dojo', Punktestand / 200).
 * Liefert die gutgeschriebenen Punkte, 0 ohne Rudel, null bei zu schneller Meldung.
 */
export async function addClanPoints(source: 'campaign' | 'dojo', value: number): Promise<number | null> {
  const { data, error } = await requireClient().rpc('clan_add_points', {
    p_source: source,
    p_value: Math.max(0, Math.min(2_000_000_000, Math.floor(value))),
  });
  if (error) throw error;
  return typeof data === 'number' ? data : null;
}

export interface ChestClaimResult {
  week: string;
  tier: ChestTier;
  clanPoints: number;
  ownPoints: number;
}

/** Öffnet die Sonntags-Truhe einer Woche; der Server prüft Mitgliedschaft, eigene Punkte und doppeltes Öffnen. */
export async function claimChest(week: string): Promise<ChestClaimResult> {
  const { data, error } = await requireClient().rpc('clan_claim_chest', { p_week: week });
  if (error) throw error;
  const row = (data ?? {}) as Record<string, unknown>;
  const tier = Number(row.tier);
  if (![1, 2, 3, 4, 5].includes(tier)) throw new Error('Der Server hat keine gültige Truhenstufe geliefert.');
  return {
    week: String(row.week ?? week),
    tier: tier as ChestTier,
    clanPoints: Number(row.clan_points ?? 0),
    ownPoints: Number(row.own_points ?? 0),
  };
}
