import { DOG_LEVEL_CAP } from './economy';
import { MAX_DOG_LEVEL_CAP } from './prestige';
import {
  DECK_SIZE,
  DOG_BASE_HP,
  DOGS,
  DOG_ORDER,
  EVOLUTION_LEVEL,
  LEGACY_TRUE_FORM_LEVEL,
  TRUE_FORM_LEVEL,
  getDogDef,
} from './config';
import type { ArenaDef, StageTheme } from '../data/stages';
import type { DogForm, DogId } from './types';

/**
 * Asynchrone Zwinger-Arena: Verteidigungs-Teams, KI-Gegner für den Offline-Modus,
 * Arena-Schauplatz und Belohnungen. Reine Logik ohne DOM und ohne Netzwerk.
 */

export const ARENA = {
  /** Startwertung jedes neuen Teams; die Datenbank setzt denselben Wert. */
  startRating: 1000,
  winRating: 25,
  lossRating: 15,
  /** Rache-Sieg: doppelte Arena-Punkte. */
  revengeRating: 50,
  /** So viele Angriffe zeigt das Verteidigungs-Log. */
  logSize: 20,
  /** So viele Gegner bietet die Gegnersuche an. */
  opponentCount: 3,
  /** Gegnersuche: Wertungs-Fenster nach oben und unten. */
  searchWindow: 200,
  /** Leckerlis, die ein besiegter Arena-Hund einbringt, als Anteil seiner Kosten. */
  bountyFactor: 0.5,
  /** Der gegnerische Fressnapf steigt alle so viele Sekunden eine Stufe. */
  aiBowlEverySeconds: 22,
  /** KI-Teams sind so viele Level stärker als das eigene Team, wenn die Wertung gleich ist. */
  aiLevelBonus: 1,
  /** Pro so viele Wertungspunkte über 1000 bekommen KI-Teams ein Level mehr. */
  aiRatingPerLevel: 70,
  /** Höchstes Level der KI-Teams (Grund-Cap ohne Prestige). */
  maxDogLevel: DOG_LEVEL_CAP,
  winXp: 250,
  lossXp: 60,
  /** Zeitlimit in Sekunden; danach gewinnt die Hütte mit dem höheren HP-Anteil. */
  duration: 300,
} as const;

/** Ein Verteidiger in Spawn-Reihenfolge, so wie er in Supabase (defense_deck) gespeichert wird. */
export interface ArenaDefenseEntry {
  dog: DogId;
  form: DogForm;
  /** Gesamtlevel aus Level und Bonus-Level, 1 bis 50. */
  level: number;
}

export interface ArenaOpponent {
  /** Supabase-User-ID oder „ai-…" für KI-Teams. */
  id: string;
  name: string;
  rating: number;
  defense: ArenaDefenseEntry[];
  ai: boolean;
  /** Rückkampf: ID des verlorenen Verteidigungs-Kampfs aus dem Log. */
  revengeOf?: string;
  /** Prestige-Stufe des Gegners für das Abzeichen; fehlt bei KI-Teams und Rache-Kämpfen. */
  prestige?: number;
}

/** Ergebnis eines Arena-Kampfs für den Siegbildschirm. */
export interface ArenaResult {
  won: boolean;
  xp: number;
  bones: number;
  ratingBefore: number;
  ratingAfter: number;
  /** true, wenn die Wertung vom Server bestätigt wurde. */
  ranked: boolean;
  /** true bei einem Rache-Kampf. */
  revenge: boolean;
  /** Gutgeschriebene Rudel-Punkte, 0 ohne Rudel. */
  clanPoints: number;
}

/** Ein Angriff auf das eigene Verteidigungs-Team. */
export interface DefenseLogEntry {
  id: string;
  attackerId: string;
  attackerName: string;
  attackerRating: number;
  /** Deck des Angreifers in Spawn-Reihenfolge; Gegner-Team beim Rückkampf. */
  attackerDeck: ArenaDefenseEntry[];
  defenderWon: boolean;
  /** Wertungsänderung des Angreifers. */
  ratingChange: number;
  avenged: boolean;
  /** ISO-Zeitpunkt. */
  createdAt: string;
  /** true bei Demo-Einträgen ohne Server. */
  demo: boolean;
}

/** Offene Rache: verlorene Verteidigung, noch nicht gerächt. */
export function isRevengeOpen(entry: DefenseLogEntry): boolean {
  return !entry.defenderWon && !entry.avenged;
}

/** Gegner für den Rückkampf: das gespeicherte Angriffs-Deck des Angreifers. */
export function revengeOpponent(entry: DefenseLogEntry): ArenaOpponent {
  return {
    id: entry.demo ? `revenge-${entry.id}` : entry.attackerId,
    name: entry.attackerName,
    rating: entry.attackerRating,
    defense: entry.attackerDeck.map((item) => ({ ...item })),
    ai: entry.demo,
    revengeOf: entry.id,
  };
}

function clampLevel(value: unknown): number {
  const number = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : 1;
  // Prestige-Spieler können über Level 50 kommen (ab v10: 50 + 5 je Prestige-Stufe).
  return Math.max(1, Math.min(MAX_DOG_LEVEL_CAP, number));
}

/**
 * Form, die bei diesem Level tatsächlich wirken kann (schützt vor manipulierten Teams).
 * True Forms aus der Zeit vor v9.5 gelten ab der alten Grenze, damit bestehende Teams gültig bleiben.
 */
function reachableForm(form: unknown, level: number): DogForm {
  if (form === 'true' && level >= LEGACY_TRUE_FORM_LEVEL) return 'true';
  if ((form === 'true' || form === 'evolved') && level >= EVOLUTION_LEVEL) return 'evolved';
  return 'normal';
}

/** Macht aus beliebigen JSON-Daten (z. B. aus Supabase) ein gültiges Verteidigungs-Team; null, wenn leer. */
export function sanitizeDefense(raw: unknown): ArenaDefenseEntry[] | null {
  if (!Array.isArray(raw)) return null;
  const entries: ArenaDefenseEntry[] = [];
  for (const item of raw as unknown[]) {
    if (typeof item !== 'object' || item === null) continue;
    const data = item as Record<string, unknown>;
    const dog = DOG_ORDER.find((id) => id === data.dog);
    if (!dog || entries.some((entry) => entry.dog === dog) || entries.length >= DECK_SIZE) continue;
    const level = clampLevel(data.level);
    entries.push({ dog, form: reachableForm(data.form, level), level });
  }
  return entries.length > 0 ? entries : null;
}

/** Durchschnittliches Gesamtlevel eines Teams, bestimmt Hütten-HP und Leckerli-Tempo des Gegners. */
export function defenseLevel(defense: ReadonlyArray<ArenaDefenseEntry>): number {
  if (defense.length === 0) return 1;
  return defense.reduce((sum, entry) => sum + entry.level, 0) / defense.length;
}

/** Hütten-Stufe (1 bis 10), mit der der Gegner verteidigt. */
export function defenseHouseLevel(defense: ReadonlyArray<ArenaDefenseEntry>): number {
  return Math.max(1, Math.min(10, Math.round(defenseLevel(defense))));
}

const ARENA_THEME: StageTheme = {
  skyTop: '#f08c00',
  skyBottom: '#ffe8cc',
  hills: '#e8b86d',
  grass: '#94d82d',
  dirt: '#c9a66b',
  dirtSpots: '#a8854f',
  skyline: 'city',
  time: 'evening',
};

/** Arena-Schauplatz: keine Wellen, die gegnerische Hütte schickt selbst Hunde. */
export function arenaStage(opponent: ArenaOpponent): ArenaDef {
  const houseLevel = defenseHouseLevel(opponent.defense);
  return {
    name: `Arena: ${opponent.name}`,
    enemyBaseName: `Hütte von ${opponent.name}`,
    enemyBaseHp: Math.round(DOG_BASE_HP * (1 + 0.2 * (houseLevel - 1))),
    firstWaveAt: Number.POSITIVE_INFINITY,
    waveInterval: Number.POSITIVE_INFINITY,
    spawnGap: 0,
    enemyScale: 1,
    scalingPerWave: 0,
    boss: null,
    bossScale: 1,
    theme: ARENA_THEME,
    compose: () => [],
  };
}

/** Knochen für einen Sieg: mehr gegen stärkere Gegner, 60 bis 200. */
export function arenaWinBones(ownRating: number, opponentRating: number): number {
  return Math.max(60, Math.min(200, Math.round(100 + (opponentRating - ownRating) / 4)));
}

/** Lokale Wertung nach einem Kampf (offline oder wenn der Server nicht antwortet); Rache-Siege zählen doppelt. */
export function nextLocalRating(rating: number, won: boolean, revenge = false): number {
  const gain = revenge ? ARENA.revengeRating : ARENA.winRating;
  return Math.max(0, rating + (won ? gain : -ARENA.lossRating));
}

// ---------------------------------------------------------------- KI-Gegner (Offline-Modus)

const AI_NAMES: ReadonlyArray<string> = [
  'Rudel Rotfell',
  'Zwinger Mondschein',
  'Die Kläffer',
  'Pfotenwacht',
  'Hütte Sonnenhang',
  'Team Bellissimo',
  'Wuff-Brigade',
  'Knochenclub',
  'Schnüffelnasen',
  'Rudel Eisenpfote',
  'Leinenlos',
  'Die Wadenbeißer',
];

/** Kleiner deterministischer Zufallsgenerator (Mulberry32), damit KI-Teams pro Suche stabil bleiben. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hunde, aus denen KI-Teams bestehen: alles außer Exklusiv- und Verrückten Hunden, mit wachsendem Level mehr Auswahl. */
function aiPool(level: number): DogId[] {
  return DOG_ORDER.filter((id) => {
    const rarity = DOGS[id].rarity;
    if (rarity === 'exclusive' || rarity === 'crazed') return false;
    if (rarity === 'legend') return level >= 16;
    if (rarity === 'ultra') return level >= 12;
    if (rarity === 'super') return level >= 6;
    return true;
  });
}

/** Ein KI-Team mit Level passend zur Wertung, gemessen am eigenen Team-Level. */
export function aiOpponent(seed: number, rating: number, playerLevel: number): ArenaOpponent {
  const random = seededRandom(seed);
  const level = Math.max(
    1,
    Math.min(
      ARENA.maxDogLevel,
      Math.round(playerLevel + ARENA.aiLevelBonus + (rating - ARENA.startRating) / ARENA.aiRatingPerLevel),
    ),
  );
  const pool = aiPool(level);
  const picks: DogId[] = [];
  // Ein günstiger Vorläufer zuerst, damit das Team sofort Druck macht.
  const cheap = pool.filter((id) => DOGS[id].cost <= 150);
  picks.push(cheap[Math.floor(random() * cheap.length)]);
  while (picks.length < Math.min(DECK_SIZE, pool.length)) {
    const candidate = pool[Math.floor(random() * pool.length)];
    if (!picks.includes(candidate)) picks.push(candidate);
  }
  const defense = picks.map((dog): ArenaDefenseEntry => {
    const dogLevel = Math.max(1, Math.min(ARENA.maxDogLevel, level + Math.floor(random() * 3) - 1));
    const form: DogForm = dogLevel >= TRUE_FORM_LEVEL ? 'true' : dogLevel >= EVOLUTION_LEVEL ? 'evolved' : 'normal';
    return { dog, form, level: dogLevel };
  });
  // Spawn-Reihenfolge: billig vorn, teuer hinten.
  defense.sort((a, b) => getDogDef(a.dog, a.form).cost - getDogDef(b.dog, b.form).cost);
  return {
    id: `ai-${seed}`,
    name: AI_NAMES[Math.floor(random() * AI_NAMES.length)],
    rating: Math.max(0, Math.round(rating)),
    defense,
    ai: true,
  };
}

// ---------------------------------------------------------------- Demo-Verteidigungs-Log (Offline-Modus)

function dateSeed(day: string): number {
  let hash = 2166136261;
  for (const char of day) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return hash >>> 0;
}

/**
 * Angriffe von KI-Rudeln auf das eigene Team für den Offline-Modus. Jeden Tag (`day` als YYYY-MM-DD)
 * gibt es neue Angriffe aus der Nacht davor; `dayStart` ist Mitternacht dieses Tages.
 * Gerächte Einträge stehen in `avenged`.
 */
export function demoDefenseLog(
  day: string,
  dayStart: Date,
  rating: number,
  playerLevel: number,
  avenged: ReadonlyArray<string>,
): DefenseLogEntry[] {
  const seed = dateSeed(day);
  const random = seededRandom(seed);
  const count = 4 + Math.floor(random() * 3);
  const entries: DefenseLogEntry[] = [];
  let hoursAgo = 0.5 + random() * 2;
  for (let i = 0; i < count; i++) {
    const attacker = aiOpponent(seed + i * 7907, rating + Math.floor(random() * 120) - 60, playerLevel);
    const id = `demo-${day}-${i}`;
    const defenderWon = random() < 0.4;
    entries.push({
      id,
      attackerId: attacker.id,
      attackerName: attacker.name,
      attackerRating: attacker.rating,
      attackerDeck: attacker.defense,
      defenderWon,
      ratingChange: defenderWon ? -ARENA.lossRating : ARENA.winRating,
      avenged: !defenderWon && avenged.includes(id),
      createdAt: new Date(dayStart.getTime() - hoursAgo * 3_600_000).toISOString(),
      demo: true,
    });
    hoursAgo += 1 + random() * 6;
  }
  return entries;
}

/** Drei KI-Gegner rund um die eigene Wertung: etwas schwächer, gleich stark, etwas stärker. */
export function aiOpponents(seed: number, rating: number, playerLevel: number, count: number = ARENA.opponentCount): ArenaOpponent[] {
  const offsets = [-60, 0, 60];
  const opponents: ArenaOpponent[] = [];
  for (let i = 0; i < count; i++) {
    const offset = offsets[i % offsets.length] + Math.floor(seededRandom(seed + i * 7919)() * 30) - 15;
    const opponent = aiOpponent(seed + i * 104729, rating + offset, playerLevel);
    // Jeder Name nur einmal pro Suche.
    let nameIndex = AI_NAMES.indexOf(opponent.name);
    while (opponents.some((other) => other.name === opponent.name)) {
      nameIndex = (nameIndex + 1) % AI_NAMES.length;
      opponent.name = AI_NAMES[nameIndex];
    }
    opponents.push(opponent);
  }
  return opponents;
}
