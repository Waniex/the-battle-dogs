import { DECK_SIZE, DOG_BASE_HP, DOGS, DOG_ORDER, EVOLUTION_LEVEL, TRUE_FORM_LEVEL, getDogDef } from './config';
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
  /** Höchstes Gesamtlevel eines Hundes (Level 10 plus 10 Bonus-Level). */
  maxDogLevel: 20,
  winXp: 250,
  lossXp: 60,
  /** Zeitlimit in Sekunden; danach gewinnt die Hütte mit dem höheren HP-Anteil. */
  duration: 300,
} as const;

/** Ein Verteidiger in Spawn-Reihenfolge, so wie er in Supabase (defense_deck) gespeichert wird. */
export interface ArenaDefenseEntry {
  dog: DogId;
  form: DogForm;
  /** Gesamtlevel aus Level und Bonus-Level, 1 bis 20. */
  level: number;
}

export interface ArenaOpponent {
  /** Supabase-User-ID oder „ai-…" für KI-Teams. */
  id: string;
  name: string;
  rating: number;
  defense: ArenaDefenseEntry[];
  ai: boolean;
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
}

function clampLevel(value: unknown): number {
  const number = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : 1;
  return Math.max(1, Math.min(ARENA.maxDogLevel, number));
}

/** Form, die bei diesem Level tatsächlich wirken kann (schützt vor manipulierten Teams). */
function reachableForm(form: unknown, level: number): DogForm {
  if (form === 'true' && level >= TRUE_FORM_LEVEL) return 'true';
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

/** Lokale Wertung nach einem Kampf (offline oder wenn der Server nicht antwortet). */
export function nextLocalRating(rating: number, won: boolean): number {
  return Math.max(0, rating + (won ? ARENA.winRating : -ARENA.lossRating));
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
