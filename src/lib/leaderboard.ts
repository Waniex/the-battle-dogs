import { DECK_SIZE, DOG_ORDER } from '../game/config';
import type { Progress } from '../game/progress';
import type { DogId } from '../game/types';
import { supabase } from './supabaseClient';

/**
 * Globale Dojo-Bestenliste in der Supabase-Tabelle dojo_leaderboard (siehe supabase/dojo_leaderboard.sql).
 * Ohne Supabase gibt es eine lokale Beispielliste mit KI-Rivalen, in die der eigene Rekord einsortiert wird.
 */

const TABLE = 'dojo_leaderboard';
/** So viele Plätze zeigt die Bestenliste. */
export const LEADERBOARD_SIZE = 50;

export interface LeaderboardEntry {
  /** Platz in der Liste, 1-basiert. */
  rank: number;
  name: string;
  score: number;
  wave: number;
  deck: DogId[];
  /** true beim Eintrag des Spielers selbst. */
  own: boolean;
}

/** Eigener globaler Platz; null, solange der Spieler keinen Eintrag hat. */
export interface OwnStanding {
  rank: number;
  score: number;
}

export interface LeaderboardData {
  entries: LeaderboardEntry[];
  own: OwnStanding | null;
  /** true bei der lokalen Beispielliste ohne Server. */
  offline: boolean;
}

/** Der Rekord-Durchgang, der hochgeladen wird: Punkte, Welle und Deck. */
export interface BestRun {
  score: number;
  wave: number;
  deck: DogId[];
}

/** Bester Dojo-Durchgang laut Spielstand; null, wenn noch keine Punkte erzielt wurden. */
export function bestDojoRun(progress: Pick<Progress, 'dojoHighscore' | 'dojoRuns'>): BestRun | null {
  if (progress.dojoHighscore <= 0) return null;
  const top = progress.dojoRuns[0];
  if (top && top.score === progress.dojoHighscore) return { score: top.score, wave: top.wave, deck: [...top.deck] };
  // Ältere Stände kennen nur die Punktzahl.
  return { score: progress.dojoHighscore, wave: 0, deck: [] };
}

function sanitizeDeck(raw: unknown): DogId[] {
  if (!Array.isArray(raw)) return [];
  const deck: DogId[] = [];
  for (const entry of raw as unknown[]) {
    const id = DOG_ORDER.find((dog) => dog === entry);
    if (id && !deck.includes(id) && deck.length < DECK_SIZE) deck.push(id);
  }
  return deck;
}

function requireClient() {
  if (!supabase) throw new Error('Die Online-Bestenliste ist nicht eingerichtet.');
  return supabase;
}

interface Row {
  user_id: string;
  trainer_name: string;
  score: number;
  wave_reached: number;
  deck_snapshot: unknown;
}

/** Lädt die Top 50 und den eigenen Platz (falls angemeldet). */
export async function fetchLeaderboard(userId: string | null): Promise<LeaderboardData> {
  const client = requireClient();
  const { data, error } = await client
    .from(TABLE)
    .select('user_id, trainer_name, score, wave_reached, deck_snapshot')
    .order('score', { ascending: false })
    .order('updated_at', { ascending: true })
    .limit(LEADERBOARD_SIZE);
  if (error) throw error;
  const entries = ((data ?? []) as Row[]).map((row, index) => ({
    rank: index + 1,
    name: row.trainer_name,
    score: row.score,
    wave: row.wave_reached,
    deck: sanitizeDeck(row.deck_snapshot),
    own: row.user_id === userId,
  }));

  let own: OwnStanding | null = null;
  const listed = entries.find((entry) => entry.own);
  if (listed) own = { rank: listed.rank, score: listed.score };
  else if (userId) {
    const [rankResult, rowResult] = await Promise.all([
      client.rpc('dojo_rank', { p_user: userId }),
      client.from(TABLE).select('score').eq('user_id', userId).maybeSingle(),
    ]);
    if (rankResult.error) throw rankResult.error;
    if (rowResult.error) throw rowResult.error;
    const rank = rankResult.data as number | null;
    const row = rowResult.data as { score: number } | null;
    if (typeof rank === 'number' && row) own = { rank, score: row.score };
  }
  return { entries, own, offline: false };
}

/** Eigener Punktestand in der Online-Liste; null ohne Eintrag. */
export async function fetchOwnScore(userId: string): Promise<number | null> {
  const { data, error } = await requireClient().from(TABLE).select('score').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  return data ? (data as { score: number }).score : null;
}

/**
 * Schreibt Zwinger-Name und Rekord-Durchgang. Ein schlechterer Wert als der gespeicherte wird vom
 * Server ignoriert (der Name wird trotzdem übernommen), daher ist der Aufruf jederzeit gefahrlos.
 */
export async function submitDojoScore(userId: string, name: string, run: BestRun): Promise<void> {
  const { error } = await requireClient()
    .from(TABLE)
    .upsert(
      {
        user_id: userId,
        trainer_name: name,
        score: Math.max(0, Math.min(10_000_000, Math.floor(run.score))),
        wave_reached: Math.max(0, Math.min(1000, Math.floor(run.wave))),
        deck_snapshot: run.deck.slice(0, DECK_SIZE),
      },
      { onConflict: 'user_id' },
    );
  if (error) throw error;
}

// ---------------------------------------------------------------- Offline: KI-Rivalen

interface Rival {
  name: string;
  score: number;
  wave: number;
  deck: DogId[];
}

/** Beispiel-Rivalen für den Gast-Modus ohne Server; die Werte decken Anfänger bis Profis ab. */
export const AI_RIVALS: ReadonlyArray<Rival> = [
  { name: 'Meister Wuffel', score: 812_400, wave: 27, deck: ['dackel', 'chihuahua', 'pudel', 'husky', 'cerberus'] },
  { name: 'Rudel Nordwind', score: 655_900, wave: 25, deck: ['dackel', 'chihuahua', 'windhund', 'husky', 'cerberus'] },
  { name: 'Bellissima', score: 498_250, wave: 23, deck: ['mops', 'shiba', 'pudel', 'dalmatiner', 'cerberus'] },
  { name: 'Knochenbrecher', score: 371_600, wave: 21, deck: ['dackel', 'chihuahua', 'windhund', 'bernhardiner', 'cerberus'] },
  { name: 'Zwinger Eichhof', score: 286_300, wave: 20, deck: ['dackel', 'shiba', 'pudel', 'dalmatiner', 'husky'] },
  { name: 'Pfotenpower', score: 214_750, wave: 18, deck: ['dackel', 'chihuahua', 'mops', 'pudel', 'husky'] },
  { name: 'Die Schnauzen', score: 158_100, wave: 17, deck: ['dackel', 'mops', 'windhund', 'pudel', 'dalmatiner'] },
  { name: 'Wau-Akademie', score: 117_900, wave: 15, deck: ['dackel', 'chihuahua', 'windhund', 'pudel', 'shiba'] },
  { name: 'Leckerli-Lutz', score: 86_400, wave: 14, deck: ['dackel', 'chihuahua', 'mops', 'windhund', 'pudel'] },
  { name: 'Team Gassi', score: 63_250, wave: 12, deck: ['dackel', 'mops', 'windhund', 'bernhardiner', 'shiba'] },
  { name: 'Schwanzwedler', score: 47_800, wave: 11, deck: ['dackel', 'chihuahua', 'mops', 'windhund'] },
  { name: 'Hütte 42', score: 35_150, wave: 10, deck: ['dackel', 'mops', 'windhund', 'pudel'] },
  { name: 'Frau Fiffi', score: 26_600, wave: 8, deck: ['dackel', 'mops', 'windhund', 'chihuahua'] },
  { name: 'Kläffer-Klub', score: 19_400, wave: 7, deck: ['dackel', 'mops', 'windhund'] },
  { name: 'Sabberbacke', score: 13_900, wave: 6, deck: ['dackel', 'mops', 'windhund'] },
  { name: 'Welpenschule B', score: 9_350, wave: 5, deck: ['dackel', 'mops', 'windhund'] },
  { name: 'Struppi', score: 6_100, wave: 4, deck: ['dackel', 'mops'] },
  { name: 'Bello Junior', score: 3_700, wave: 3, deck: ['dackel', 'mops'] },
];

/** Name, unter dem der Spieler offline in der Beispielliste steht. */
export function displayName(progress: Progress): string {
  return progress.kennelName || 'Du';
}

/** Lokale Beispielliste: KI-Rivalen plus der eigene Rekord, nach Punkten sortiert. */
export function offlineLeaderboard(progress: Progress): LeaderboardData {
  const best = bestDojoRun(progress);
  const pool: Array<Rival & { own: boolean }> = AI_RIVALS.map((rival) => ({ ...rival, own: false }));
  if (best) pool.push({ name: displayName(progress), score: best.score, wave: best.wave, deck: best.deck, own: true });
  // Bei Gleichstand steht der Rivale vorn, er war zuerst da.
  pool.sort((a, b) => b.score - a.score || Number(a.own) - Number(b.own));
  const entries = pool.slice(0, LEADERBOARD_SIZE).map((entry, index) => ({ ...entry, rank: index + 1 }));
  const ownIndex = pool.findIndex((entry) => entry.own);
  return {
    entries,
    own: ownIndex >= 0 ? { rank: ownIndex + 1, score: pool[ownIndex].score } : null,
    offline: true,
  };
}
