import { DECK_SIZE, DOG_ORDER } from '../game/config';
import { sanitizePrestigeLevel } from '../game/prestige';
import { MAX_DOJO_SCORE, totalDogLevel, type Progress } from '../game/progress';
import type { DogId } from '../game/types';
import { PRESTIGE_COLUMN, supabase, withPrestigeFallback } from './supabaseClient';

/**
 * Globale Dojo-Bestenliste in der Supabase-Tabelle dojo_leaderboard (siehe supabase/dojo_leaderboard.sql).
 * Geschrieben wird nur über die geprüfte Funktion submit_dojo_score (supabase/anticheat_v12.sql), die auch
 * den Saison-Eintrag übernimmt. Ohne Supabase gibt es eine lokale Beispielliste mit KI-Rivalen.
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
  /** Prestige-Stufe für das Abzeichen vor dem Namen, 0 = keins. */
  prestige: number;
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

export interface Row {
  user_id: string;
  trainer_name: string;
  score: number;
  wave_reached: number;
  deck_snapshot: unknown;
  /** Fehlt, solange prestige_v10.sql auf dem Server noch nicht lief. */
  prestige_level?: number;
}

/** Spalten einer Ranglisten-Zeile, mit oder ohne Prestige-Stufe. */
export function boardColumns(withPrestige: boolean): string {
  const base = 'user_id, trainer_name, score, wave_reached, deck_snapshot';
  return withPrestige ? `${base}, ${PRESTIGE_COLUMN}` : base;
}

/** Ranglisten-Zeilen der Datenbank als Einträge mit Platz. */
export function toBoardEntries(rows: ReadonlyArray<Row>, userId: string | null): LeaderboardEntry[] {
  return rows.map((row, index) => ({
    rank: index + 1,
    name: row.trainer_name,
    score: row.score,
    wave: row.wave_reached,
    deck: sanitizeDeck(row.deck_snapshot),
    prestige: sanitizePrestigeLevel(row.prestige_level),
    own: row.user_id === userId,
  }));
}

/** Lädt die Top 50 und den eigenen Platz (falls angemeldet). */
export async function fetchLeaderboard(userId: string | null): Promise<LeaderboardData> {
  const client = requireClient();
  const { data, error } = await withPrestigeFallback((withPrestige) =>
    client
      .from(TABLE)
      .select(boardColumns(withPrestige))
      .order('score', { ascending: false })
      .order('updated_at', { ascending: true })
      .limit(LEADERBOARD_SIZE),
  );
  if (error) throw error;
  const entries = toBoardEntries((data ?? []) as unknown as Row[], userId);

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

/** Wartezeit des Servers zwischen zwei Einreichungen (Rate-Limit in submit_dojo_score). */
export const SUBMIT_COOLDOWN_MS = 45_000;

/** Ein Dojo-Durchgang zum Einreichen. */
export interface ScoreSubmission {
  name: string;
  run: BestRun;
  /** Laufende Saison-Woche wie '2026-W50'; null = nur Allzeit-Liste. */
  seasonId: string | null;
  /** Deck-Stärke: Summe der Gesamtlevel der Deck-Hunde. */
  deckLevel: number;
  prestige: number;
}

export type SubmitResult =
  | { status: 'saved'; bestImproved: boolean; seasonImproved: boolean }
  /** Letzte Einreichung liegt weniger als 45 Sekunden zurück. */
  | { status: 'rate_limited' }
  /** Der Server hält den Wert für unplausibel. */
  | { status: 'rejected' }
  /** Ältere Rekorde ohne Wellenangabe lassen sich serverseitig nicht prüfen und werden nicht eingereicht. */
  | { status: 'skipped' };

/** Deck-Stärke für die Plausibilitätsprüfung: Summe der Gesamtlevel (Level + Bonus-Level) der Deck-Hunde. */
export function deckLevelSum(progress: Progress, deck: ReadonlyArray<DogId>): number {
  return [...new Set(deck)].slice(0, DECK_SIZE).reduce((sum, id) => sum + totalDogLevel(progress, id), 0);
}

/**
 * Reicht einen Durchgang über die geprüfte Server-Funktion ein. Ein schlechterer Wert als der gespeicherte
 * ändert nichts (der Zwinger-Name wird trotzdem übernommen). Wirft nur bei Netzwerk- oder Serverfehlern.
 */
export async function submitDojoScore(submission: ScoreSubmission): Promise<SubmitResult> {
  const wave = Math.floor(submission.run.wave);
  if (wave < 1) return { status: 'skipped' };
  const { data, error } = await requireClient().rpc('submit_dojo_score', {
    p_trainer_name: submission.name,
    p_score: Math.min(MAX_DOJO_SCORE, Math.max(0, Math.floor(submission.run.score))),
    p_wave_reached: wave,
    p_deck_snapshot: submission.run.deck.slice(0, DECK_SIZE),
    p_season_id: submission.seasonId,
    p_user_rank: Math.max(0, Math.floor(submission.deckLevel)),
    p_prestige_level: sanitizePrestigeLevel(submission.prestige),
  });
  if (error) {
    if (error.message.includes('Too many submissions')) return { status: 'rate_limited' };
    if (error.message.includes('plausibility check')) return { status: 'rejected' };
    throw error;
  }
  const result = (data ?? {}) as {
    best_improved?: boolean;
    season_improved?: boolean;
  };
  return {
    status: 'saved',
    bestImproved: result.best_improved === true,
    seasonImproved: result.season_improved === true,
  };
}

// ---------------------------------------------------------------- Offline: KI-Rivalen

interface Rival {
  name: string;
  score: number;
  wave: number;
  deck: DogId[];
  /** Prestige-Stufe des Rivalen, 0 = keine. */
  prestige: number;
}

/** Beispiel-Rivalen für den Gast-Modus ohne Server; die Werte decken Anfänger bis Profis ab. */
export const AI_RIVALS: ReadonlyArray<Rival> = [
  { name: 'Meister Wuffel', score: 812_400, wave: 27, deck: ['dackel', 'chihuahua', 'pudel', 'husky', 'cerberus'], prestige: 6 },
  { name: 'Rudel Nordwind', score: 655_900, wave: 25, deck: ['dackel', 'chihuahua', 'windhund', 'husky', 'cerberus'], prestige: 3 },
  { name: 'Bellissima', score: 498_250, wave: 23, deck: ['mops', 'shiba', 'pudel', 'dalmatiner', 'cerberus'], prestige: 2 },
  { name: 'Knochenbrecher', score: 371_600, wave: 21, deck: ['dackel', 'chihuahua', 'windhund', 'bernhardiner', 'cerberus'], prestige: 1 },
  { name: 'Zwinger Eichhof', score: 286_300, wave: 20, deck: ['dackel', 'shiba', 'pudel', 'dalmatiner', 'husky'], prestige: 1 },
  { name: 'Pfotenpower', score: 214_750, wave: 18, deck: ['dackel', 'chihuahua', 'mops', 'pudel', 'husky'], prestige: 0 },
  { name: 'Die Schnauzen', score: 158_100, wave: 17, deck: ['dackel', 'mops', 'windhund', 'pudel', 'dalmatiner'], prestige: 0 },
  { name: 'Wau-Akademie', score: 117_900, wave: 15, deck: ['dackel', 'chihuahua', 'windhund', 'pudel', 'shiba'], prestige: 0 },
  { name: 'Leckerli-Lutz', score: 86_400, wave: 14, deck: ['dackel', 'chihuahua', 'mops', 'windhund', 'pudel'], prestige: 0 },
  { name: 'Team Gassi', score: 63_250, wave: 12, deck: ['dackel', 'mops', 'windhund', 'bernhardiner', 'shiba'], prestige: 0 },
  { name: 'Schwanzwedler', score: 47_800, wave: 11, deck: ['dackel', 'chihuahua', 'mops', 'windhund'], prestige: 0 },
  { name: 'Hütte 42', score: 35_150, wave: 10, deck: ['dackel', 'mops', 'windhund', 'pudel'], prestige: 0 },
  { name: 'Frau Fiffi', score: 26_600, wave: 8, deck: ['dackel', 'mops', 'windhund', 'chihuahua'], prestige: 0 },
  { name: 'Kläffer-Klub', score: 19_400, wave: 7, deck: ['dackel', 'mops', 'windhund'], prestige: 0 },
  { name: 'Sabberbacke', score: 13_900, wave: 6, deck: ['dackel', 'mops', 'windhund'], prestige: 0 },
  { name: 'Welpenschule B', score: 9_350, wave: 5, deck: ['dackel', 'mops', 'windhund'], prestige: 0 },
  { name: 'Struppi', score: 6_100, wave: 4, deck: ['dackel', 'mops'], prestige: 0 },
  { name: 'Bello Junior', score: 3_700, wave: 3, deck: ['dackel', 'mops'], prestige: 0 },
];

/** Name, unter dem der Spieler offline in der Beispielliste steht. */
export function displayName(progress: Progress): string {
  return progress.kennelName || 'Du';
}

/** Lokale Beispielliste: KI-Rivalen plus der eigene Rekord, nach Punkten sortiert. */
export function offlineLeaderboard(progress: Progress): LeaderboardData {
  const best = bestDojoRun(progress);
  const pool: Array<Rival & { own: boolean }> = AI_RIVALS.map((rival) => ({
    ...rival,
    own: false,
  }));
  if (best) {
    pool.push({
      name: displayName(progress),
      score: best.score,
      wave: best.wave,
      deck: best.deck,
      prestige: progress.prestigeLevel,
      own: true,
    });
  }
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
