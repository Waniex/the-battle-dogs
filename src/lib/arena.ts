import { ARENA, sanitizeDefense, type ArenaDefenseEntry, type ArenaOpponent, type DefenseLogEntry } from '../game/arena';
import { sanitizePrestigeLevel } from '../game/prestige';
import { PRESTIGE_COLUMN, prestigeRow, supabase, withPrestigeFallback } from './supabaseClient';

/**
 * Zwinger-Arena in Supabase: Tabelle arena_defenses (supabase/arena_season.sql) sowie Kampflog arena_battles
 * und Funktion arena_attack (supabase/social_v6.sql). Alle Funktionen werfen bei Netzwerk- oder Server-Fehlern;
 * die Oberfläche fällt dann auf KI-Gegner, Demo-Log und lokale Wertung zurück.
 */

const TABLE = 'arena_defenses';

function requireClient() {
  if (!supabase) throw new Error('Die Online-Arena ist nicht eingerichtet.');
  return supabase;
}

interface Row {
  user_id: string;
  trainer_name: string;
  arena_rating: number;
  defense_deck: unknown;
  /** Fehlt, solange prestige_v10.sql auf dem Server noch nicht lief. */
  prestige_level?: number;
}

function withPrestigeColumn(columns: string, withPrestige: boolean): string {
  return withPrestige ? `${columns}, ${PRESTIGE_COLUMN}` : columns;
}

function toOpponent(row: Row): ArenaOpponent | null {
  const defense = sanitizeDefense(row.defense_deck);
  if (!defense) return null;
  return {
    id: row.user_id,
    name: row.trainer_name,
    rating: row.arena_rating,
    defense,
    ai: false,
    prestige: sanitizePrestigeLevel(row.prestige_level),
  };
}

/** Eigenes Team in der Datenbank: Wertung und ob es existiert. */
export async function fetchOwnDefense(userId: string): Promise<{ rating: number } | null> {
  const { data, error } = await requireClient()
    .from(TABLE)
    .select('arena_rating')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data ? { rating: (data as { arena_rating: number }).arena_rating } : null;
}

/**
 * Speichert das eigene Verteidigungs-Team (legt es beim ersten Mal an). Die Wertung setzt der Server:
 * 1000 für neue Teams, danach bleibt sie unverändert. Liefert die aktuelle Wertung.
 */
export async function saveDefense(
  userId: string,
  trainerName: string,
  defense: ReadonlyArray<ArenaDefenseEntry>,
  prestige: number,
): Promise<number> {
  const client = requireClient();
  const row = { user_id: userId, trainer_name: trainerName, defense_deck: defense.map((entry) => ({ ...entry })) };
  const { data, error } = await withPrestigeFallback((withPrestige) =>
    client
      .from(TABLE)
      .upsert(prestigeRow(row, withPrestige, sanitizePrestigeLevel(prestige)), { onConflict: 'user_id' })
      .select('arena_rating')
      .single(),
  );
  if (error) throw error;
  return (data as { arena_rating: number }).arena_rating;
}

/**
 * Bis zu `count` echte Gegner mit ähnlicher Wertung (je die nächsten darüber und darunter, zufällig gemischt).
 * Das eigene Team ist ausgeschlossen.
 */
export async function fetchOpponents(userId: string | null, rating: number, count: number = ARENA.opponentCount): Promise<ArenaOpponent[]> {
  const client = requireClient();
  const search = (columns: string, upward: boolean) => {
    const query = client.from(TABLE).select(columns);
    const ranged = upward
      ? query.gte('arena_rating', rating).lte('arena_rating', rating + ARENA.searchWindow)
      : query.lt('arena_rating', rating).gte('arena_rating', rating - ARENA.searchWindow);
    const ordered = ranged.order('arena_rating', { ascending: upward }).limit(8);
    return userId ? ordered.neq('user_id', userId) : ordered;
  };
  const [upper, lower] = await Promise.all(
    [true, false].map((upward) =>
      withPrestigeFallback((withPrestige) =>
        search(withPrestigeColumn('user_id, trainer_name, arena_rating, defense_deck', withPrestige), upward),
      ),
    ),
  );
  if (upper.error) throw upper.error;
  if (lower.error) throw lower.error;
  const pool = [...((upper.data ?? []) as unknown as Row[]), ...((lower.data ?? []) as unknown as Row[])]
    .map(toOpponent)
    .filter((opponent): opponent is ArenaOpponent => opponent !== null);
  // Fisher-Yates: jede Suche bietet eine andere Auswahl an.
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count).sort((a, b) => a.rating - b.rating);
}

export interface AttackOutcome {
  rating: number;
  ratingChange: number;
  battleId: string | null;
  clanPoints: number;
  avenged: boolean;
}

/**
 * Wertet einen eigenen Angriff auf dem Server (Funktion arena_attack, supabase/social_v6.sql):
 * Sieg +25, Rache-Sieg +50, Niederlage −15, dazu Kampflog und Rudel-Punkte.
 * `defenderId` ist null bei KI-Gegnern (dann ohne Kampflog). Liefert null ohne eigenes Team oder bei zu schneller Meldung.
 */
export async function arenaAttack(
  defenderId: string | null,
  won: boolean,
  attackerDeck: ReadonlyArray<ArenaDefenseEntry>,
  revengeOf: string | null,
): Promise<AttackOutcome | null> {
  const { data, error } = await requireClient().rpc('arena_attack', {
    p_defender: defenderId,
    p_won: won,
    p_attacker_deck: attackerDeck.map((entry) => ({ ...entry })),
    p_revenge_of: revengeOf,
  });
  if (error) throw error;
  if (typeof data !== 'object' || data === null) return null;
  const row = data as Record<string, unknown>;
  if (typeof row.rating !== 'number') return null;
  return {
    rating: row.rating,
    ratingChange: typeof row.rating_change === 'number' ? row.rating_change : 0,
    battleId: typeof row.battle_id === 'string' ? row.battle_id : null,
    clanPoints: typeof row.clan_points === 'number' ? row.clan_points : 0,
    avenged: row.avenged === true,
  };
}

interface BattleRow {
  id: string;
  attacker_id: string;
  attacker_name: string;
  attacker_rating: number;
  attacker_deck: unknown;
  defender_won: boolean;
  rating_change: number;
  avenged: boolean;
  created_at: string;
}

/** Die letzten Angriffe auf das eigene Team (Tabelle arena_battles), neueste zuerst. */
export async function fetchDefenseLog(userId: string): Promise<DefenseLogEntry[]> {
  const { data, error } = await requireClient()
    .from('arena_battles')
    .select('id, attacker_id, attacker_name, attacker_rating, attacker_deck, defender_won, rating_change, avenged, created_at')
    .eq('defender_id', userId)
    .order('created_at', { ascending: false })
    .limit(ARENA.logSize);
  if (error) throw error;
  const entries: DefenseLogEntry[] = [];
  for (const row of (data ?? []) as BattleRow[]) {
    const deck = sanitizeDefense(row.attacker_deck);
    if (!deck) continue;
    entries.push({
      id: row.id,
      attackerId: row.attacker_id,
      attackerName: row.attacker_name,
      attackerRating: row.attacker_rating,
      attackerDeck: deck,
      defenderWon: row.defender_won,
      ratingChange: row.rating_change,
      avenged: row.avenged,
      createdAt: row.created_at,
      demo: false,
    });
  }
  return entries;
}

/** Anzahl offener Rachen: verlorene Verteidigungen, die noch nicht gerächt sind. */
export async function countOpenRevenges(userId: string): Promise<number> {
  const { count, error } = await requireClient()
    .from('arena_battles')
    .select('id', { count: 'exact', head: true })
    .eq('defender_id', userId)
    .eq('defender_won', false)
    .eq('avenged', false);
  if (error) throw error;
  return count ?? 0;
}

export interface ArenaLadderEntry {
  rank: number;
  name: string;
  rating: number;
  /** Prestige-Stufe für das Abzeichen, 0 = keins. */
  prestige: number;
  own: boolean;
}

/** Top 20 der Arena nach Wertung. */
export async function fetchArenaLadder(userId: string | null): Promise<ArenaLadderEntry[]> {
  const client = requireClient();
  const { data, error } = await withPrestigeFallback((withPrestige) =>
    client
      .from(TABLE)
      .select(withPrestigeColumn('user_id, trainer_name, arena_rating', withPrestige))
      .order('arena_rating', { ascending: false })
      .order('updated_at', { ascending: true })
      .limit(20),
  );
  if (error) throw error;
  return ((data ?? []) as unknown as Array<Pick<Row, 'user_id' | 'trainer_name' | 'arena_rating' | 'prestige_level'>>).map((row, index) => ({
    rank: index + 1,
    name: row.trainer_name,
    rating: row.arena_rating,
    prestige: sanitizePrestigeLevel(row.prestige_level),
    own: row.user_id === userId,
  }));
}
