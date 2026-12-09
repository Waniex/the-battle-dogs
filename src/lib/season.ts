import { seededRandom } from '../game/arena';
import type { SeasonRecord } from '../game/season';
import { AI_RIVALS, boardColumns, toBoardEntries, type LeaderboardData, type Row } from './leaderboard';
import { supabase, withPrestigeFallback } from './supabaseClient';

/**
 * Wöchentliche Dojo-Saisons in Supabase (Tabelle dojo_weekly_leaderboard, siehe supabase/arena_season.sql).
 * Eingetragen wird über submit_dojo_score (lib/leaderboard.ts), zusammen mit der Allzeit-Liste.
 * Ohne Server gibt es eine lokale Saison-Liste mit KI-Rivalen, deren Punkte jede Woche etwas anders ausfallen.
 */

const TABLE = 'dojo_weekly_leaderboard';
export const SEASON_BOARD_SIZE = 50;

function requireClient() {
  if (!supabase) throw new Error('Die Online-Saison ist nicht eingerichtet.');
  return supabase;
}

/** Top 50 einer Saison und der eigene Platz. */
export async function fetchSeasonBoard(season: string, userId: string | null): Promise<LeaderboardData> {
  const client = requireClient();
  const { data, error } = await withPrestigeFallback((withPrestige) =>
    client
      .from(TABLE)
      .select(boardColumns(withPrestige))
      .eq('season_id', season)
      .order('score', { ascending: false })
      .order('created_at', { ascending: true })
      .limit(SEASON_BOARD_SIZE),
  );
  if (error) throw error;
  const entries = toBoardEntries((data ?? []) as unknown as Row[], userId);
  const listed = entries.find((entry) => entry.own);
  if (listed)
    return {
      entries,
      own: { rank: listed.rank, score: listed.score },
      offline: false,
    };
  if (!userId) return { entries, own: null, offline: false };
  const rank = await fetchSeasonRank(userId, season);
  if (rank === null) return { entries, own: null, offline: false };
  const { data: row, error: rowError } = await client
    .from(TABLE)
    .select('score')
    .eq('season_id', season)
    .eq('user_id', userId)
    .maybeSingle();
  if (rowError) throw rowError;
  return {
    entries,
    own: row ? { rank, score: (row as { score: number }).score } : null,
    offline: false,
  };
}

/** Eigener Platz in einer Saison (1-basiert), null ohne Eintrag. */
export async function fetchSeasonRank(userId: string, season: string): Promise<number | null> {
  const { data, error } = await requireClient().rpc('dojo_weekly_rank', {
    p_user: userId,
    p_season: season,
  });
  if (error) throw error;
  return typeof data === 'number' ? data : null;
}

// ---------------------------------------------------------------- Offline: Saison mit KI-Rivalen

function seasonSeed(season: string): number {
  let hash = 2166136261;
  for (const char of season) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return hash >>> 0;
}

/** Lokale Saison-Liste: die KI-Rivalen mit wöchentlich schwankenden Punkten plus der eigene Bestwert. */
export function offlineSeasonBoard(
  season: string,
  record: SeasonRecord | null,
  ownName: string,
  ownPrestige: number,
): LeaderboardData {
  const random = seededRandom(seasonSeed(season));
  // Saison-Regeln schränken die Decks ein, daher liegen die Rivalen etwas unter ihren Dojo-Rekorden.
  const pool = AI_RIVALS.map((rival) => ({
    name: rival.name,
    score: Math.round(rival.score * (0.55 + random() * 0.35)),
    wave: Math.max(1, rival.wave - 1 - Math.floor(random() * 3)),
    deck: [...rival.deck],
    prestige: rival.prestige,
    own: false,
  }));
  if (record) {
    pool.push({
      name: ownName,
      score: record.score,
      wave: record.wave,
      deck: [...record.deck],
      prestige: ownPrestige,
      own: true,
    });
  }
  pool.sort((a, b) => b.score - a.score || Number(a.own) - Number(b.own));
  const entries = pool.slice(0, SEASON_BOARD_SIZE).map((entry, index) => ({ ...entry, rank: index + 1 }));
  const ownIndex = pool.findIndex((entry) => entry.own);
  return {
    entries,
    own: ownIndex >= 0 ? { rank: ownIndex + 1, score: pool[ownIndex].score } : null,
    offline: true,
  };
}
