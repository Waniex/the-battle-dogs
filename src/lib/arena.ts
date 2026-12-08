import { ARENA, sanitizeDefense, type ArenaDefenseEntry, type ArenaOpponent } from '../game/arena';
import { supabase } from './supabaseClient';

/**
 * Zwinger-Arena in Supabase (Tabelle arena_defenses und Funktion arena_record_battle,
 * siehe supabase/arena_season.sql). Alle Funktionen werfen bei Netzwerk- oder Server-Fehlern;
 * die Oberfläche fällt dann auf KI-Gegner und lokale Wertung zurück.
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
}

function toOpponent(row: Row): ArenaOpponent | null {
  const defense = sanitizeDefense(row.defense_deck);
  if (!defense) return null;
  return { id: row.user_id, name: row.trainer_name, rating: row.arena_rating, defense, ai: false };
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
export async function saveDefense(userId: string, trainerName: string, defense: ReadonlyArray<ArenaDefenseEntry>): Promise<number> {
  const { data, error } = await requireClient()
    .from(TABLE)
    .upsert(
      { user_id: userId, trainer_name: trainerName, defense_deck: defense.map((entry) => ({ ...entry })) },
      { onConflict: 'user_id' },
    )
    .select('arena_rating')
    .single();
  if (error) throw error;
  return (data as { arena_rating: number }).arena_rating;
}

/**
 * Bis zu `count` echte Gegner mit ähnlicher Wertung (je die nächsten darüber und darunter, zufällig gemischt).
 * Das eigene Team ist ausgeschlossen.
 */
export async function fetchOpponents(userId: string | null, rating: number, count: number = ARENA.opponentCount): Promise<ArenaOpponent[]> {
  const client = requireClient();
  const columns = 'user_id, trainer_name, arena_rating, defense_deck';
  let above = client
    .from(TABLE)
    .select(columns)
    .gte('arena_rating', rating)
    .lte('arena_rating', rating + ARENA.searchWindow)
    .order('arena_rating', { ascending: true })
    .limit(8);
  let below = client
    .from(TABLE)
    .select(columns)
    .lt('arena_rating', rating)
    .gte('arena_rating', rating - ARENA.searchWindow)
    .order('arena_rating', { ascending: false })
    .limit(8);
  if (userId) {
    above = above.neq('user_id', userId);
    below = below.neq('user_id', userId);
  }
  const [upper, lower] = await Promise.all([above, below]);
  if (upper.error) throw upper.error;
  if (lower.error) throw lower.error;
  const pool = [...((upper.data ?? []) as Row[]), ...((lower.data ?? []) as Row[])]
    .map(toOpponent)
    .filter((opponent): opponent is ArenaOpponent => opponent !== null);
  // Fisher-Yates: jede Suche bietet eine andere Auswahl an.
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count).sort((a, b) => a.rating - b.rating);
}

/** Wertet einen Kampf auf dem Server: +25 / -15. Liefert die neue Wertung, null bei zu schneller Meldung oder ohne Team. */
export async function recordBattle(won: boolean): Promise<number | null> {
  const { data, error } = await requireClient().rpc('arena_record_battle', { p_won: won });
  if (error) throw error;
  return typeof data === 'number' ? data : null;
}

export interface ArenaLadderEntry {
  rank: number;
  name: string;
  rating: number;
  own: boolean;
}

/** Top 20 der Arena nach Wertung. */
export async function fetchArenaLadder(userId: string | null): Promise<ArenaLadderEntry[]> {
  const { data, error } = await requireClient()
    .from(TABLE)
    .select('user_id, trainer_name, arena_rating')
    .order('arena_rating', { ascending: false })
    .order('updated_at', { ascending: true })
    .limit(20);
  if (error) throw error;
  return ((data ?? []) as Array<Pick<Row, 'user_id' | 'trainer_name' | 'arena_rating'>>).map((row, index) => ({
    rank: index + 1,
    name: row.trainer_name,
    rating: row.arena_rating,
    own: row.user_id === userId,
  }));
}
