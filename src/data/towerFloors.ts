import type { DogTagKind, EnemyId, FloorModifier } from '../game/types';
import {
  DAY,
  EVENING,
  LAB,
  NIGHT,
  SPACE,
  buildWave,
  every,
  grow,
  type ArenaDef,
  type BossTrigger,
  type StageTheme,
  type WaveCounts,
} from './stages';

/**
 * Monatlicher 50-Stufen-Kratzbaum-Turm: Jede Etage ist ein eigener Kampf mit einer sichtbaren Spezialregel.
 * Der Fortschritt (aktuelle Etage) setzt sich zu jedem Kalendermonat auf Etage 1 zurück.
 */

export const TOWER_FLOOR_COUNT = 50;

// ---------------------------------------------------------------- Etagen-Regeln

export type { FloorModifier };

export const FLOOR_MODIFIER_ORDER: ReadonlyArray<FloorModifier> = [
  'STRONG_WIND',
  'TURBO_CHAOS',
  'LONE_WOLF',
  'NO_ATTACHMENT',
  'HEAVY_GRAVITY',
];

export const FLOOR_MODIFIERS: Record<FloorModifier, { icon: string; label: string; description: string }> = {
  STRONG_WIND: {
    icon: '🌬️',
    label: 'Starker Gegenwind',
    description: 'Ein Sturm bläst durch die Etage und drückt alle eigenen Hunde ständig leicht zurück zur Hütte.',
  },
  TURBO_CHAOS: {
    icon: '⚡',
    label: 'Turbo-Chaos',
    description: 'Doppeltes Leckerli-Lager und doppelte Regeneration, aber alle Gegner laufen und schlagen doppelt so schnell.',
  },
  LONE_WOLF: {
    icon: '🐺',
    label: 'Einsamer Wolf',
    description: 'Nur 1 eigener Hund gleichzeitig auf dem Feld. Die Gegner sind dafür deutlich schwächer.',
  },
  NO_ATTACHMENT: {
    icon: '🚫',
    label: 'Ohne Aufsatz',
    description: 'Der Hundehütten-Aufsatz ist auf dieser Etage abgeschaltet.',
  },
  HEAVY_GRAVITY: {
    icon: '🪨',
    label: 'Schwerkraft',
    description: 'Alle Einheiten bewegen sich 35 % langsamer, Rückstöße sind nur halb so weit.',
  },
};

/** Zahlenwerte der Etagen-Regeln; die Engine liest sie von hier. */
export const FLOOR_RULES = {
  /** Gegenwind: so viele Pixel pro Sekunde werden eigene Hunde Richtung Hütte gedrückt. */
  windPush: 18,
  /** Turbo-Chaos: Faktor für Leckerli-Lager und Regeneration. */
  turboTreats: 2,
  /** Turbo-Chaos: Faktor für Lauf- und Angriffstempo der Gegner. */
  turboEnemySpeed: 2,
  /** Einsamer Wolf: höchstens so viele eigene Hunde auf dem Feld. */
  loneWolfLimit: 1,
  /** Schwerkraft: Tempo aller Einheiten wird um diesen Anteil gesenkt. */
  gravitySlow: 0.35,
  /** Schwerkraft: Rückstöße werden mit diesem Faktor multipliziert. */
  gravityKnockback: 0.5,
} as const;

/** Gegnerstärke je Regel: Einsamer Wolf und Turbo-Chaos wären mit voller Stärke kaum zu schaffen. */
const MODIFIER_SCALE: Record<FloorModifier, number> = {
  STRONG_WIND: 1,
  TURBO_CHAOS: 0.8,
  LONE_WOLF: 0.5,
  NO_ATTACHMENT: 1,
  HEAVY_GRAVITY: 1,
};

// ---------------------------------------------------------------- Meilensteine

export interface TowerMilestone {
  bones: number;
  tags: Partial<Record<DogTagKind, number>>;
  /** Etage 50: das exklusive Turm-Bezwinger-Abzeichen im Profil. */
  badge?: boolean;
  /** Zusatzhinweis in der Belohnungs-Anzeige. */
  note?: string;
}

export const TOWER_MILESTONES: Readonly<Record<number, TowerMilestone>> = {
  10: { bones: 150, tags: { silver: 2 } },
  20: { bones: 250, tags: { gold: 2 } },
  30: { bones: 400, tags: { rainbow: 1 } },
  40: { bones: 600, tags: { rainbow: 2 } },
  50: { bones: 1500, tags: {}, badge: true, note: 'Genau genug für eine 10+1-Kapsel-Ziehung!' },
};

export const TOWER_BADGE = {
  id: 'tower-conqueror',
  icon: '🗼',
  name: 'Turm-Bezwinger',
  description: 'Hat alle 50 Etagen des Kratzbaum-Turms in einem Monat bezwungen.',
} as const;

// ---------------------------------------------------------------- Monats-Logik

/** Kalendermonat im Format YYYY-MM (Ortszeit), z. B. „2026-12“. */
export function towerMonthId(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function isTowerMonthId(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

/** Monat nach `monthId`, z. B. „2026-12“ → „2027-01“ (für den Test-Schalter „Monats-Reset simulieren“). */
export function nextTowerMonthId(monthId: string): string {
  const [year, month] = monthId.split('-').map(Number);
  return month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, '0')}`;
}

// ---------------------------------------------------------------- Etagen

/** Gegner einer Welle: Anzahl wächst wie grow(); mit `every` nur in jeder n-ten Welle, mit `from` erst ab Welle n. */
export interface TowerWave {
  kind: EnemyId;
  start: number;
  per: number;
  max: number;
  every?: number;
  from?: number;
}

export interface TowerFloorDef extends ArenaDef {
  /** Etage 1 bis 50. */
  floor: number;
  floorModifier: FloorModifier;
  /** 1 bis 5 Pfoten. */
  difficulty: 1 | 2 | 3 | 4 | 5;
  /** XP für jeden Sieg auf dieser Etage. */
  xpReward: number;
  /** Knochen für jeden Sieg auf dieser Etage (Meilensteine kommen zusätzlich). */
  boneReward: number;
  /** Gegnerwellen dieser Etage, aus denen `compose` gebaut wird (auch für die Turm-Vorschau). */
  waves: ReadonlyArray<TowerWave>;
  milestone: TowerMilestone | null;
}

interface FloorBlueprint {
  name: string;
  modifier: FloorModifier;
  waves: ReadonlyArray<TowerWave>;
  bosses?: ReadonlyArray<BossTrigger>;
}

function w(kind: EnemyId, start: number, per: number, max: number, options: { every?: number; from?: number } = {}): TowerWave {
  return { kind, start, per, max, ...options };
}

const BLUEPRINTS: ReadonlyArray<FloorBlueprint> = [
  // ---- Etagen 1–10: Kratzbaum-Sockel
  { name: 'Sisal-Fußmatte', modifier: 'HEAVY_GRAVITY', waves: [w('wollmaus', 2, 3, 5)] },
  { name: 'Durchzug im Flur', modifier: 'STRONG_WIND', waves: [w('wollmaus', 2, 3, 5), w('strassenkater', 1, 6, 2, { every: 3 })] },
  { name: 'Kaputte Steckdose', modifier: 'NO_ATTACHMENT', waves: [w('wollmaus', 2, 3, 4), w('brieftraeger', 1, 8, 2, { every: 2, from: 2 })] },
  { name: 'Katzenminze-Rausch', modifier: 'TURBO_CHAOS', waves: [w('wollmaus', 2, 3, 5), w('strassenkater', 1, 5, 3, { every: 2 })] },
  {
    name: 'Höhle des Ober-Katers',
    modifier: 'HEAVY_GRAVITY',
    waves: [w('wollmaus', 2, 3, 5), w('strassenkater', 1, 5, 2, { every: 2 }), w('saugroboter', 1, 8, 1, { every: 4 })],
    bosses: [{ below: 0.7, kind: 'oberkater' }],
  },
  { name: 'Allein im Körbchen', modifier: 'LONE_WOLF', waves: [w('wollmaus', 1, 4, 3), w('strassenkater', 1, 8, 1, { every: 3 })] },
  { name: 'Taubenschlag', modifier: 'STRONG_WIND', waves: [w('wollmaus', 2, 3, 4), w('taube', 1, 5, 3, { every: 2 })] },
  { name: 'Wollknäuel-Lawine', modifier: 'TURBO_CHAOS', waves: [w('wollmaus', 3, 2, 7), w('strassenkater', 1, 6, 2, { every: 3 })] },
  { name: 'Stromausfall', modifier: 'NO_ATTACHMENT', waves: [w('wollmaus', 2, 3, 5), w('saugroboter', 1, 6, 2, { every: 2 })] },
  {
    name: 'Praxis im Baumhaus',
    modifier: 'STRONG_WIND',
    waves: [w('wollmaus', 2, 3, 5), w('brieftraeger', 1, 6, 2, { every: 2 }), w('taube', 1, 6, 2, { every: 3 })],
    bosses: [{ below: 0.7, kind: 'drspritze' }],
  },
  // ---- Etagen 11–20: Kratzbaum-Stamm
  { name: 'Mülltonnen-Lift', modifier: 'HEAVY_GRAVITY', waves: [w('wollmaus', 2, 3, 5), w('blechtonne', 1, 8, 2, { every: 3 })] },
  { name: 'Ninja-Dojo-Etage', modifier: 'LONE_WOLF', waves: [w('wollmaus', 1, 4, 3), w('ninjakater', 1, 8, 1, { every: 2 })] },
  { name: 'Roter Punkt', modifier: 'TURBO_CHAOS', waves: [w('wollmaus', 2, 3, 5), w('laserdrohne', 1, 6, 2, { every: 2 })] },
  { name: 'Sturm im Treppenhaus', modifier: 'STRONG_WIND', waves: [w('wollmaus', 2, 3, 6), w('strassenkater', 1, 4, 3, { every: 2 }), w('taube', 1, 8, 2, { every: 3 })] },
  {
    name: 'Doppelte Sprechstunde',
    modifier: 'NO_ATTACHMENT',
    waves: [w('wollmaus', 2, 3, 6), w('strassenkater', 1, 5, 2, { every: 2 }), w('brieftraeger', 1, 6, 2, { every: 3 })],
    bosses: [
      { below: 0.75, kind: 'oberkater' },
      { below: 0.4, kind: 'drspritze' },
    ],
  },
  { name: 'Panzer-Parkplatz', modifier: 'HEAVY_GRAVITY', waves: [w('wollmaus', 2, 3, 5), w('saugroboter', 1, 5, 2, { every: 2 }), w('blechtonne', 1, 8, 1, { every: 3 })] },
  { name: 'Leiser Schritt', modifier: 'LONE_WOLF', waves: [w('wollmaus', 1, 4, 3), w('strassenkater', 1, 6, 2, { every: 2 })] },
  { name: 'Drohnen-Schwarm', modifier: 'STRONG_WIND', waves: [w('wollmaus', 2, 3, 5), w('laserdrohne', 1, 5, 3, { every: 2 }), w('taube', 1, 6, 2, { every: 3 })] },
  { name: 'Schattenkampf', modifier: 'TURBO_CHAOS', waves: [w('wollmaus', 2, 3, 6), w('ninjakater', 1, 5, 3, { every: 2 })] },
  {
    name: 'Thronsaal des Imperators',
    modifier: 'NO_ATTACHMENT',
    waves: [w('wollmaus', 2, 3, 6), w('ninjakater', 1, 5, 2, { every: 2 }), w('blechtonne', 1, 8, 1, { every: 4 })],
    bosses: [{ below: 0.7, kind: 'imperator' }],
  },
  // ---- Etagen 21–30: Liegemulden
  { name: 'Cyber-Kratzbrett', modifier: 'HEAVY_GRAVITY', waves: [w('wollmaus', 2, 3, 6), w('cyberkater', 1, 6, 2, { every: 2 })] },
  { name: 'Orkanmulde', modifier: 'STRONG_WIND', waves: [w('wollmaus', 2, 3, 6), w('cyberkater', 1, 6, 2, { every: 3 }), w('laserdrohne', 1, 6, 2, { every: 2 })] },
  { name: 'Duell im Mondlicht', modifier: 'LONE_WOLF', waves: [w('wollmaus', 1, 4, 3), w('cyberkater', 1, 10, 1, { every: 3 })] },
  { name: 'Kurzschluss', modifier: 'NO_ATTACHMENT', waves: [w('wollmaus', 2, 3, 6), w('saugroboter', 1, 5, 2, { every: 2 }), w('cyberkater', 1, 8, 2, { every: 3 })] },
  {
    name: 'Giftküche',
    modifier: 'TURBO_CHAOS',
    waves: [w('wollmaus', 2, 3, 6), w('strassenkater', 1, 5, 3, { every: 2 }), w('ninjakater', 1, 8, 2, { every: 3 })],
    bosses: [{ below: 0.7, kind: 'alchemist' }],
  },
  { name: 'Blechlawine', modifier: 'HEAVY_GRAVITY', waves: [w('wollmaus', 2, 3, 6), w('blechtonne', 1, 5, 2, { every: 2 }), w('cyberkater', 1, 8, 1, { every: 3 })] },
  { name: 'Federsturm', modifier: 'STRONG_WIND', waves: [w('wollmaus', 2, 3, 6), w('taube', 2, 4, 4, { every: 2 }), w('laserdrohne', 1, 8, 2, { every: 3 })] },
  { name: 'Ninja gegen Hund', modifier: 'LONE_WOLF', waves: [w('wollmaus', 1, 4, 3), w('ninjakater', 1, 6, 2, { every: 2 })] },
  { name: 'Neon-Gewitter', modifier: 'TURBO_CHAOS', waves: [w('wollmaus', 2, 3, 7), w('cyberkater', 1, 5, 2, { every: 2 }), w('laserdrohne', 1, 8, 1, { every: 3 })] },
  {
    name: 'Kaiserliches Labor',
    modifier: 'NO_ATTACHMENT',
    waves: [w('wollmaus', 2, 3, 7), w('cyberkater', 1, 5, 2, { every: 2 }), w('ninjakater', 1, 6, 2, { every: 3 })],
    bosses: [
      { below: 0.75, kind: 'alchemist' },
      { below: 0.4, kind: 'imperator' },
    ],
  },
  // ---- Etagen 31–40: Hängematten-Himmel
  { name: 'Klingenwirbel', modifier: 'HEAVY_GRAVITY', waves: [w('wollmaus', 2, 3, 6), w('samurailuchs', 1, 6, 2, { every: 2 })] },
  { name: 'Böen über der Hängematte', modifier: 'STRONG_WIND', waves: [w('wollmaus', 2, 3, 7), w('samurailuchs', 1, 8, 1, { every: 3 }), w('taube', 1, 5, 3, { every: 2 })] },
  { name: 'Der letzte Wächter', modifier: 'LONE_WOLF', waves: [w('wollmaus', 1, 4, 3), w('samurailuchs', 1, 10, 1, { every: 3 })] },
  { name: 'Aufsatz im Ölwechsel', modifier: 'NO_ATTACHMENT', waves: [w('wollmaus', 2, 3, 7), w('cyberkater', 1, 5, 2, { every: 2 }), w('samurailuchs', 1, 8, 1, { every: 3 })] },
  {
    name: 'Luftschiff-Hangar',
    modifier: 'STRONG_WIND',
    waves: [w('wollmaus', 2, 3, 7), w('taube', 1, 4, 3, { every: 2 }), w('laserdrohne', 1, 6, 2, { every: 3 })],
    bosses: [{ below: 0.7, kind: 'zeppelin' }],
  },
  { name: 'Turbo-Turnier', modifier: 'TURBO_CHAOS', waves: [w('wollmaus', 2, 3, 7), w('samurailuchs', 1, 6, 2, { every: 2 }), w('ninjakater', 1, 6, 2, { every: 3 })] },
  { name: 'Bleischwere Pfoten', modifier: 'HEAVY_GRAVITY', waves: [w('wollmaus', 3, 3, 7), w('blechtonne', 1, 5, 2, { every: 2 }), w('samurailuchs', 1, 8, 1, { every: 3 })] },
  { name: 'Einzelkämpfer-Prüfung', modifier: 'LONE_WOLF', waves: [w('wollmaus', 1, 4, 3), w('cyberkater', 1, 8, 1, { every: 2 }), w('taube', 1, 8, 1, { every: 3 })] },
  { name: 'Panzer-Parade', modifier: 'NO_ATTACHMENT', waves: [w('wollmaus', 2, 3, 7), w('saugroboter', 1, 4, 3, { every: 2 }), w('blechtonne', 1, 6, 2, { every: 3 })] },
  {
    name: 'Flaschenpost vom Himmel',
    modifier: 'TURBO_CHAOS',
    waves: [w('wollmaus', 2, 3, 7), w('samurailuchs', 1, 6, 2, { every: 2 }), w('laserdrohne', 1, 6, 2, { every: 3 })],
    bosses: [
      { below: 0.75, kind: 'zeppelin' },
      { below: 0.4, kind: 'alchemist' },
    ],
  },
  // ---- Etagen 41–50: Gipfel-Plattform
  { name: 'Mumien-Wickelraum', modifier: 'HEAVY_GRAVITY', waves: [w('wollmaus', 2, 3, 7), w('mumienkater', 1, 6, 2, { every: 2 })] },
  { name: 'Höhensturm', modifier: 'STRONG_WIND', waves: [w('wollmaus', 3, 3, 8), w('cyberkater', 1, 5, 2, { every: 2 }), w('laserdrohne', 1, 6, 2, { every: 3 })] },
  { name: 'Allein gegen das Imperium', modifier: 'LONE_WOLF', waves: [w('wollmaus', 1, 4, 3), w('ninjakater', 1, 8, 1, { every: 2 }), w('cyberkater', 1, 10, 1, { every: 4 })] },
  { name: 'Generatorschaden', modifier: 'NO_ATTACHMENT', waves: [w('wollmaus', 3, 3, 8), w('samurailuchs', 1, 6, 2, { every: 2 }), w('mumienkater', 1, 8, 1, { every: 3 })] },
  {
    name: 'Tempel des Sphinx-Gottes',
    modifier: 'TURBO_CHAOS',
    waves: [w('wollmaus', 3, 3, 8), w('mumienkater', 1, 6, 2, { every: 2 }), w('taube', 1, 6, 2, { every: 3 })],
    bosses: [{ below: 0.7, kind: 'sphinxgott' }],
  },
  { name: 'Gravitationsfalle', modifier: 'HEAVY_GRAVITY', waves: [w('wollmaus', 3, 3, 8), w('cyberkater', 1, 5, 2, { every: 2 }), w('blechtonne', 1, 6, 2, { every: 3 })] },
  { name: 'Wirbelsturm-Finale', modifier: 'STRONG_WIND', waves: [w('wollmaus', 3, 3, 8), w('samurailuchs', 1, 5, 2, { every: 2 }), w('taube', 1, 5, 3, { every: 3 })] },
  { name: 'Der einsame Gipfelwolf', modifier: 'LONE_WOLF', waves: [w('wollmaus', 1, 4, 4), w('samurailuchs', 1, 8, 1, { every: 2 }), w('mumienkater', 1, 10, 1, { every: 4 })] },
  {
    name: 'Vorzimmer der Göttin',
    modifier: 'NO_ATTACHMENT',
    waves: [w('wollmaus', 3, 3, 8), w('cyberkater', 1, 5, 2, { every: 2 }), w('mumienkater', 1, 6, 2, { every: 3 })],
    bosses: [
      { below: 0.75, kind: 'imperator' },
      { below: 0.4, kind: 'zeppelin' },
    ],
  },
  {
    name: 'Gipfel des Kratzbaums',
    modifier: 'TURBO_CHAOS',
    waves: [w('wollmaus', 3, 3, 8), w('samurailuchs', 1, 5, 2, { every: 2 }), w('cyberkater', 1, 6, 2, { every: 3 }), w('laserdrohne', 1, 6, 2, { every: 4 })],
    bosses: [
      { below: 0.8, kind: 'alchemist' },
      { below: 0.55, kind: 'zeppelin' },
      { below: 0.3, kind: 'sphinxgott', title: 'Turm-Wächter Sphinx' },
    ],
  },
];

/** Kulisse je zehn Etagen: vom Sockel im Wohnzimmer bis zum Gipfel im Sternenhimmel. */
const BLOCK_THEMES: ReadonlyArray<StageTheme> = [
  { ...DAY, skyTop: '#ffc078', skyBottom: '#fff4e6', hills: '#e8a87c', grass: '#c08552', skyline: 'trees' },
  { ...EVENING, skyTop: '#d9480f', skyBottom: '#ffe8cc', hills: '#a0522d', grass: '#8b5a2b', skyline: 'construction' },
  { ...NIGHT, skyTop: '#3b2f63', skyBottom: '#9775fa', hills: '#5f3dc4', grass: '#7048e8', skyline: 'neon' },
  { ...LAB, skyTop: '#1864ab', skyBottom: '#a5d8ff', hills: '#4dabf7', grass: '#74c0fc', skyline: 'city' },
  { ...SPACE, skyline: 'moon' },
];

function composeFloor(waves: ReadonlyArray<TowerWave>): (wave: number) => EnemyId[] {
  return (wave) => {
    const counts: WaveCounts = {};
    for (const spec of waves) {
      if (spec.from !== undefined && wave < spec.from) continue;
      if (spec.every !== undefined && every(wave, spec.every) === 0) continue;
      counts[spec.kind] = (counts[spec.kind] ?? 0) + grow(wave, spec.start, spec.per, spec.max);
    }
    return buildWave(counts);
  };
}

function buildFloor(blueprint: FloorBlueprint, index: number): TowerFloorDef {
  const floor = index + 1;
  const block = Math.floor(index / 10);
  const hasBoss = blueprint.bosses !== undefined && blueprint.bosses.length > 0;
  // Stärke steigt von 1,3 (Etage 1) auf rund 21 (Etage 50); Sonderregeln gleichen sich mit MODIFIER_SCALE aus.
  const enemyScale = Math.round(1.3 * Math.pow(1.058, index) * MODIFIER_SCALE[blueprint.modifier] * 100) / 100;
  return {
    floor,
    floorModifier: blueprint.modifier,
    name: `Etage ${floor}: ${blueprint.name}`,
    enemyBaseName: floor === TOWER_FLOOR_COUNT ? 'Gipfel-Kratzbaum' : `Kratzbaum-Etage ${floor}`,
    enemyBaseHp: Math.round((3000 + index * 480) / 100) * 100,
    firstWaveAt: 2,
    waveInterval: blueprint.modifier === 'TURBO_CHAOS' ? 12 : 14,
    spawnGap: 0.55,
    enemyScale,
    scalingPerWave: 0.04,
    boss: null,
    bossTriggers: blueprint.bosses,
    bossScale: hasBoss ? Math.round((1.3 + floor * 0.02) * 100) / 100 : 1,
    theme: BLOCK_THEMES[block],
    compose: composeFloor(blueprint.waves),
    difficulty: Math.min(5, block + 1) as TowerFloorDef['difficulty'],
    xpReward: 200 + floor * 40,
    boneReward: 10 + floor,
    waves: blueprint.waves,
    milestone: TOWER_MILESTONES[floor] ?? null,
  };
}

export const TOWER_FLOORS: ReadonlyArray<TowerFloorDef> = BLUEPRINTS.map(buildFloor);

/** Etage 1 bis 50; Werte außerhalb werden auf den gültigen Bereich gesetzt. */
export function getTowerFloor(floor: number): TowerFloorDef {
  const index = Math.min(TOWER_FLOOR_COUNT, Math.max(1, Math.floor(floor))) - 1;
  return TOWER_FLOORS[index];
}

/** Alle Gegnerarten einer Etage, Bosse eingeschlossen (für die Turm-Vorschau). */
export function towerFloorEnemies(floor: TowerFloorDef): EnemyId[] {
  const kinds = new Set<EnemyId>(floor.waves.map((spec) => spec.kind));
  for (const trigger of floor.bossTriggers ?? []) kinds.add(trigger.kind);
  return [...kinds];
}
