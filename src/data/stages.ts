import { ENEMIES } from '../game/config';
import type { DogId, EnemyId, StageId, Trait, WorldNumber } from '../game/types';

/**
 * Stage-Datenbank der Kampagne: 3 Welten mit je 5 Stages, die Welt-Schätze und ihre Boni.
 * Reine Daten und Hilfsfunktionen ohne DOM-Zugriff.
 */

// ---------------------------------------------------------------- Schauplätze

export interface StageTheme {
  skyTop: string;
  skyBottom: string;
  hills: string;
  grass: string;
  dirt: string;
  dirtSpots: string;
  /** Silhouette im Mittelgrund der Parallaxe. */
  skyline: 'trees' | 'city' | 'construction' | 'neon';
  /** Tageszeit: Sonne, tief stehende Abendsonne oder Mond mit Sternen. */
  time: 'day' | 'evening' | 'night';
}

/** Alles, was die Engine über einen Kampfschauplatz wissen muss (Kampagnen-Stage oder Dojo). */
export interface ArenaDef {
  name: string;
  enemyBaseName: string;
  enemyBaseHp: number;
  firstWaveAt: number;
  waveInterval: number;
  spawnGap: number;
  /** Grund-Multiplikator für HP und Schaden aller Gegner dieser Stage. */
  enemyScale: number;
  /** Zusätzlicher Zuwachs pro Welle. */
  scalingPerWave: number;
  /**
   * Boss, der bei 70 % Basis-HP erscheint; null = Stage ohne Boss.
   * Im Dojo ohne Bedeutung, dort kommen Bosse per Welle.
   */
  boss: EnemyId | null;
  /** Weitere Bosse, die zusammen mit dem Haupt-Boss erscheinen (Doppel-Boss). */
  extraBosses?: ReadonlyArray<EnemyId>;
  /** Multiplikator für HP und Schaden von Bossen. */
  bossScale: number;
  theme: StageTheme;
  /** Zusammensetzung von Welle n (1-basiert). */
  compose: (wave: number) => EnemyId[];
  /** Elite-Gegner (Mini-Bosse), die zusätzlich am Ende von Welle n anrücken. */
  composeElites?: (wave: number) => EnemyId[];
}

export interface TreasureDef {
  name: string;
  icon: string;
  description: string;
}

export interface StageDef extends ArenaDef {
  id: StageId;
  world: WorldNumber;
  /** Position innerhalb der Welt, 1 bis 5. */
  number: 1 | 2 | 3 | 4 | 5;
  subtitle: string;
  /** 1 bis 5 Pfoten in der Kartenansicht. */
  difficulty: 1 | 2 | 3 | 4 | 5;
  /** XP für einen Sieg; beim ersten Sieg gibt es denselben Betrag als Bonus dazu. */
  xpReward: number;
  /** Goldene Knochen für einen Sieg; beim ersten Sieg das Doppelte. */
  boneReward: number;
  /** Basis-Hund, den der erste Sieg freischaltet. */
  unlocksDog?: DogId;
  /** Welt-Schatz, der nach einem Sieg gefunden werden kann. */
  treasure: TreasureDef;
}

// ---------------------------------------------------------------- Welten und Welt-Boni

/** Dauerhafter Bonus, den eine Welt mit allen 5 Schätzen gewährt. */
export type WorldBonusKind = 'regen' | 'dogHp' | 'dogAtk';

export interface WorldDef {
  id: WorldNumber;
  name: string;
  subtitle: string;
  bonus: WorldBonusKind;
  /** Kurzer Text für den Bonus, z. B. „Leckerli-Tempo". */
  bonusLabel: string;
  /** Kennfarbe der Welt auf der Karte. */
  color: string;
}

export const WORLDS: ReadonlyArray<WorldDef> = [
  {
    id: 1,
    name: 'Vorstadt & Stadtpark',
    subtitle: 'Vorgärten, Hinterhöfe und der große Park im hellen Tageslicht.',
    bonus: 'regen',
    bonusLabel: 'Leckerli-Tempo',
    color: '#51cf66',
  },
  {
    id: 2,
    name: 'Großstadt & Baustelle',
    subtitle: 'Abendstimmung zwischen Hochhäusern, Kränen und Rushhour.',
    bonus: 'dogHp',
    bonusLabel: 'Hunde-HP',
    color: '#ff922b',
  },
  {
    id: 3,
    name: 'Das Katzen-Imperium',
    subtitle: 'Nacht, Neon und die Festung des Imperator-Katers.',
    bonus: 'dogAtk',
    bonusLabel: 'Hunde-Angriff',
    color: '#cc5de8',
  },
];

export function getWorld(id: WorldNumber): WorldDef {
  return WORLDS.find((world) => world.id === id) ?? WORLDS[0];
}

/** Qualität eines gefundenen Schatzes: 1 = Bronze, 2 = Silber, 3 = Gold. */
export type TreasureQuality = 1 | 2 | 3;

export const TREASURE_QUALITIES: Record<TreasureQuality, { name: string; power: number; color: string }> = {
  1: { name: 'Bronze', power: 1 / 3, color: '#d9480f' },
  2: { name: 'Silber', power: 2 / 3, color: '#868e96' },
  3: { name: 'Gold', power: 1, color: '#f59f00' },
};

/** Gesammelte Schätze je Stage (fehlt = noch nicht gefunden). */
export type TreasureCollection = Partial<Record<StageId, TreasureQuality>>;

/** Höchster Welt-Bonus: +15 %, wenn alle 5 Schätze der Welt in Gold vorliegen. */
export const WORLD_BONUS_MAX = 0.15;
/** Chance, nach einem Sieg einen Schatz zu finden; der erste Sieg einer Stage findet immer einen. */
export const TREASURE_FIND_CHANCE = 0.5;
/** Gewichte der Qualitätsstufen beim Fund: Bronze häufig, Gold selten. */
const TREASURE_WEIGHTS: ReadonlyArray<[TreasureQuality, number]> = [
  [1, 55],
  [2, 33],
  [3, 12],
];

/**
 * Würfelt den Schatz-Fund nach einem Sieg aus. Liefert die Qualität oder null, wenn nichts gefunden wurde.
 * `random` liefert Zahlen in [0, 1).
 */
export function rollTreasure(random: () => number, guaranteed: boolean): TreasureQuality | null {
  if (!guaranteed && random() >= TREASURE_FIND_CHANCE) return null;
  const total = TREASURE_WEIGHTS.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = random() * total;
  for (const [quality, weight] of TREASURE_WEIGHTS) {
    roll -= weight;
    if (roll < 0) return quality;
  }
  return 1;
}

/** Stages einer Welt in Reihenfolge. */
export function worldStages(world: WorldNumber): StageDef[] {
  return STAGES.filter((stage) => stage.world === world);
}

/** Anzahl gefundener Schätze einer Welt (0 bis 5). */
export function treasuresFound(treasures: TreasureCollection, world: WorldNumber): number {
  return worldStages(world).filter((stage) => treasures[stage.id] !== undefined).length;
}

/**
 * Welt-Bonus als Anteil (0 bis 0,15): erst aktiv, wenn alle 5 Schätze der Welt gefunden sind,
 * dann WORLD_BONUS_MAX mal die durchschnittliche Kraft der Schätze (Bronze 33 %, Silber 66 %, Gold 100 %).
 */
export function worldBonusValue(treasures: TreasureCollection, world: WorldNumber): number {
  const stages = worldStages(world);
  let power = 0;
  for (const stage of stages) {
    const quality = treasures[stage.id];
    if (quality === undefined) return 0;
    power += TREASURE_QUALITIES[quality].power;
  }
  return stages.length === 0 ? 0 : (WORLD_BONUS_MAX * power) / stages.length;
}

/** Multiplikatoren aller Welt-Boni für einen Kampf (1 = kein Bonus). */
export interface WorldBonuses {
  regen: number;
  dogHp: number;
  dogAtk: number;
}

export const NO_WORLD_BONUSES: WorldBonuses = { regen: 1, dogHp: 1, dogAtk: 1 };

export function computeWorldBonuses(treasures: TreasureCollection): WorldBonuses {
  const bonuses: WorldBonuses = { ...NO_WORLD_BONUSES };
  for (const world of WORLDS) bonuses[world.bonus] += worldBonusValue(treasures, world.id);
  return bonuses;
}

// ---------------------------------------------------------------- Wellen-Baukasten

/** Reihenfolge, in der die Gegner einer Welle anrücken: schnelle Nahkämpfer vorn, Fernkämpfer hinten. */
const SPAWN_ORDER: ReadonlyArray<EnemyId> = [
  'wollmaus',
  'strassenkater',
  'ninjakater',
  'taube',
  'laserdrohne',
  'saugroboter',
  'blechtonne',
  'brieftraeger',
];

export type WaveCounts = Partial<Record<EnemyId, number>>;

export function buildWave(counts: WaveCounts): EnemyId[] {
  const list: EnemyId[] = [];
  for (const kind of SPAWN_ORDER) {
    const count = Math.max(0, Math.floor(counts[kind] ?? 0));
    for (let i = 0; i < count; i++) list.push(kind);
  }
  return list;
}

/** Wächst alle `per` Wellen um eins, beginnend bei `start`, höchstens bis `max`. */
export function grow(wave: number, start: number, per: number, max: number): number {
  return Math.min(max, start + Math.floor(wave / per));
}

/** 1 in jeder `every`-ten Welle (ab Welle `from`, mit Versatz `offset`), sonst 0. */
export function every(wave: number, every: number, from = 1, offset = 0): number {
  return wave >= from && (wave - offset) % every === 0 ? 1 : 0;
}

// ---------------------------------------------------------------- Farbwelten

export const DAY: StageTheme = {
  skyTop: '#74c0fc',
  skyBottom: '#e7f5ff',
  hills: '#b2f2bb',
  grass: '#69db7c',
  dirt: '#c8a26b',
  dirtSpots: '#b08a55',
  skyline: 'trees',
  time: 'day',
};

export const EVENING: StageTheme = {
  skyTop: '#5f3dc4',
  skyBottom: '#ffc078',
  hills: '#b197fc',
  grass: '#74b816',
  dirt: '#a8927a',
  dirtSpots: '#8c7660',
  skyline: 'construction',
  time: 'evening',
};

export const NIGHT: StageTheme = {
  skyTop: '#0b0a2a',
  skyBottom: '#3b1d6e',
  hills: '#2e2a5c',
  grass: '#2b8a3e',
  dirt: '#4a4458',
  dirtSpots: '#3a3546',
  skyline: 'neon',
  time: 'night',
};

// ---------------------------------------------------------------- Die 15 Stages

export const STAGES: ReadonlyArray<StageDef> = [
  // ======================================================== Welt 1: Vorstadt & Stadtpark
  {
    id: 'w1-1',
    world: 1,
    number: 1,
    name: 'Vorgarten-Patrouille',
    subtitle: 'Wollmäuse wuseln durchs Blumenbeet. Der perfekte Ort für die erste Runde.',
    difficulty: 1,
    enemyBaseName: 'Gartensauger',
    enemyBaseHp: 1500,
    firstWaveAt: 2,
    waveInterval: 16,
    spawnGap: 0.7,
    enemyScale: 0.7,
    scalingPerWave: 0.03,
    boss: null,
    bossScale: 1,
    xpReward: 150,
    boneReward: 60,
    unlocksDog: 'pudel',
    treasure: { name: 'Verbuddelter Knochen', icon: '🦴', description: 'Lag seit Jahren unter dem Rosenbusch.' },
    theme: DAY,
    compose: (wave) => buildWave({ wollmaus: grow(wave, 1, 2, 5) }),
  },
  {
    id: 'w1-2',
    world: 1,
    number: 2,
    name: 'Postboten-Alarm',
    subtitle: 'Der Briefträger dreht seine Runde und wirft mit Briefen. Die Wollmäuse helfen ihm.',
    difficulty: 1,
    enemyBaseName: 'Briefkasten-Sauger',
    enemyBaseHp: 2000,
    firstWaveAt: 2,
    waveInterval: 15,
    spawnGap: 0.7,
    enemyScale: 0.8,
    scalingPerWave: 0.03,
    boss: null,
    bossScale: 1,
    xpReward: 220,
    boneReward: 70,
    unlocksDog: 'bernhardiner',
    treasure: { name: 'Verlorenes Paket', icon: '📦', description: 'Adresse unleserlich, Inhalt quietscht.' },
    theme: { ...DAY, skyTop: '#4dabf7', hills: '#c0eb75' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 1, 2, 5),
        brieftraeger: wave >= 3 && wave % 2 === 1 ? grow(wave, 1, 8, 2) : 0,
      }),
  },
  {
    id: 'w1-3',
    world: 1,
    number: 3,
    name: 'Hinterhof-Scharmützel',
    subtitle: 'Zwischen Mülltonnen lauern die ersten Straßenkatzen. Sie sind flink und kratzen schnell.',
    difficulty: 2,
    enemyBaseName: 'Hinterhof-Sauger',
    enemyBaseHp: 2600,
    firstWaveAt: 2,
    waveInterval: 15,
    spawnGap: 0.65,
    enemyScale: 0.9,
    scalingPerWave: 0.035,
    boss: null,
    bossScale: 1,
    xpReward: 300,
    boneReward: 85,
    unlocksDog: 'chihuahua',
    treasure: { name: 'Kater-Glöckchen', icon: '🔔', description: 'Ein Kater weniger, der sich anschleichen kann.' },
    theme: { ...DAY, hills: '#a9e34b', dirt: '#b5a083', dirtSpots: '#9a8569' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 1, 2, 5),
        strassenkater: wave >= 2 && wave % 2 === 0 ? grow(wave, 1, 6, 3) : 0,
        brieftraeger: every(wave, 4, 4),
      }),
  },
  {
    id: 'w1-4',
    world: 1,
    number: 4,
    name: 'Staubsauger-Invasion',
    subtitle: 'Saugroboter rollen in Kolonne an. Ihr Panzer hält alles ab, nur kritische Treffer brechen durch.',
    difficulty: 2,
    enemyBaseName: 'Roboter-Ladestation',
    enemyBaseHp: 3200,
    firstWaveAt: 2,
    waveInterval: 15,
    spawnGap: 0.7,
    enemyScale: 0.95,
    scalingPerWave: 0.035,
    boss: null,
    bossScale: 1,
    xpReward: 380,
    boneReward: 100,
    treasure: { name: 'Staubsauger-Akku', icon: '🔋', description: 'Noch halb voll. Summt leise.' },
    theme: { ...DAY, skyTop: '#91a7ff', skyBottom: '#edf2ff', hills: '#d3f9d8' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 1, 2, 4),
        saugroboter: wave % 2 === 0 ? grow(wave, 1, 6, 3) : 0,
        strassenkater: every(wave, 3, 3),
      }),
  },
  {
    id: 'w1-5',
    world: 1,
    number: 5,
    name: 'Park-Showdown',
    subtitle: 'Auf der großen Wiese wartet der Ober-Kater mit seiner Bande. Showdown im Stadtpark!',
    difficulty: 3,
    enemyBaseName: 'Park-Sauger XL',
    enemyBaseHp: 4000,
    firstWaveAt: 2,
    waveInterval: 15,
    spawnGap: 0.6,
    enemyScale: 1.1,
    scalingPerWave: 0.04,
    boss: 'oberkater',
    bossScale: 1.3,
    xpReward: 500,
    boneReward: 130,
    treasure: { name: 'Parkbank-Plakette', icon: '🏅', description: 'Gestiftet vom Verein der Gassigeher.' },
    theme: { ...DAY, skyTop: '#ffa94d', skyBottom: '#fff4e6', hills: '#94d82d', grass: '#51cf66' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 2, 6),
        strassenkater: wave % 2 === 1 ? grow(wave, 1, 5, 3) : 0,
        brieftraeger: every(wave, 4, 4),
        saugroboter: every(wave, 5, 5),
      }),
  },

  // ======================================================== Welt 2: Großstadt & Baustelle
  {
    id: 'w2-1',
    world: 2,
    number: 1,
    name: 'Tauben-Plage',
    subtitle: 'Über dem Marktplatz kreisen ganze Schwärme frecher Tauben. Wer kommt da oben ran?',
    difficulty: 3,
    enemyBaseName: 'Taubenschlag-Sauger',
    enemyBaseHp: 4600,
    firstWaveAt: 2,
    waveInterval: 14,
    spawnGap: 0.6,
    enemyScale: 1.35,
    scalingPerWave: 0.04,
    boss: null,
    bossScale: 1,
    xpReward: 600,
    boneReward: 150,
    treasure: { name: 'Tauben-Feder', icon: '🪶', description: 'Schillert grün und lila im Abendlicht.' },
    theme: EVENING,
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 1, 2, 4),
        taube: grow(wave, 1, 4, 4),
        brieftraeger: every(wave, 4, 4),
      }),
  },
  {
    id: 'w2-2',
    world: 2,
    number: 2,
    name: 'Blechlawine',
    subtitle: 'Saugroboter und schwere Blech-Mülltonnen rollen über die Baustelle. Ohne Krit kein Durchkommen.',
    difficulty: 3,
    enemyBaseName: 'Schrottpressen-Sauger',
    enemyBaseHp: 5200,
    firstWaveAt: 2,
    waveInterval: 15,
    spawnGap: 0.7,
    enemyScale: 2.2,
    scalingPerWave: 0.04,
    boss: null,
    bossScale: 1,
    xpReward: 700,
    boneReward: 170,
    treasure: { name: 'Blechdeckel', icon: '🛡️', description: 'Verbeult, aber ein prima Schild.' },
    theme: { ...EVENING, skyTop: '#7048e8', dirt: '#adb5bd', dirtSpots: '#868e96' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 1, 2, 4),
        saugroboter: wave % 2 === 1 ? grow(wave, 1, 6, 2) : 0,
        blechtonne: wave >= 2 && wave % 3 === 2 ? grow(wave, 1, 9, 2) : 0,
      }),
  },
  {
    id: 'w2-3',
    world: 2,
    number: 3,
    name: 'Rushhour-Chaos',
    subtitle: 'Feierabendverkehr! Straßenkatzen sprinten über die Kreuzung, Tauben greifen von oben an.',
    difficulty: 4,
    enemyBaseName: 'Kreuzungs-Sauger',
    enemyBaseHp: 5800,
    firstWaveAt: 2,
    waveInterval: 14,
    spawnGap: 0.55,
    enemyScale: 2.4,
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 800,
    boneReward: 190,
    treasure: { name: 'Ampel-Reflektor', icon: '🚦', description: 'Leuchtet rot, gelb und grün zugleich.' },
    theme: { ...EVENING, skyTop: '#c2255c', skyBottom: '#ffd8a8', skyline: 'city' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 1, 3, 3),
        strassenkater: grow(wave, 1, 4, 4),
        taube: wave % 2 === 0 ? grow(wave, 1, 5, 3) : 0,
      }),
  },
  {
    id: 'w2-4',
    world: 2,
    number: 4,
    name: 'Tierarzt-Praxis',
    subtitle: 'Es riecht nach Desinfektionsmittel. Dr. Spritze schickt Druckwelle um Druckwelle.',
    difficulty: 4,
    enemyBaseName: 'Praxis-Sauger 3000',
    enemyBaseHp: 6500,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.6,
    enemyScale: 1.7,
    scalingPerWave: 0.045,
    boss: 'drspritze',
    bossScale: 2.3,
    xpReward: 900,
    boneReward: 210,
    treasure: { name: 'Goldene Spritze', icon: '💉', description: 'Leer. Zum Glück.' },
    theme: { ...EVENING, skyTop: '#0ca678', skyBottom: '#e6fcf5', hills: '#96f2d7', grass: '#63e6be', skyline: 'city' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 5),
        brieftraeger: wave >= 3 && wave % 2 === 1 ? grow(wave, 1, 8, 2) : 0,
        strassenkater: every(wave, 4, 4),
      }),
  },
  {
    id: 'w2-5',
    world: 2,
    number: 5,
    name: 'Dachgarten-Belagerung',
    subtitle: 'Hoch über der Stadt treten Ober-Kater und Dr. Spritze gemeinsam an. Doppelter Boss-Ärger!',
    difficulty: 4,
    enemyBaseName: 'Dachterrassen-Sauger',
    enemyBaseHp: 7500,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.55,
    enemyScale: 1.3,
    scalingPerWave: 0.045,
    boss: 'drspritze',
    extraBosses: ['oberkater'],
    bossScale: 1.45,
    xpReward: 1100,
    boneReward: 250,
    treasure: { name: 'Kran-Haken', icon: '🏗️', description: 'Hing am höchsten Kran der Stadt.' },
    theme: { ...EVENING, skyTop: '#3b5bdb', skyBottom: '#ffa94d' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 1, 3, 4),
        strassenkater: wave % 2 === 1 ? grow(wave, 1, 6, 3) : 0,
        taube: every(wave, 3, 2, 2),
        saugroboter: every(wave, 4, 4),
        blechtonne: every(wave, 6, 6),
        brieftraeger: every(wave, 5, 5),
      }),
  },

  // ======================================================== Welt 3: Das Katzen-Imperium
  {
    id: 'w3-1',
    world: 3,
    number: 1,
    name: 'Schatten-Gasse',
    subtitle: 'Neonlicht flackert, Ninja-Kater huschen durch die Gasse. Jedem dritten Treffer weichen sie aus.',
    difficulty: 4,
    enemyBaseName: 'Schatten-Sauger',
    enemyBaseHp: 16000,
    firstWaveAt: 2,
    waveInterval: 12,
    spawnGap: 0.45,
    enemyScale: 4.6,
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 1300,
    boneReward: 280,
    treasure: { name: 'Schatten-Maske', icon: '🎭', description: 'Wer sie trägt, hört Katzen schon von Weitem.' },
    theme: NIGHT,
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        strassenkater: grow(wave, 1, 5, 3),
        ninjakater: grow(wave, 2, 3, 6),
        brieftraeger: every(wave, 3, 3),
      }),
  },
  {
    id: 'w3-2',
    world: 3,
    number: 2,
    name: 'Drohnen-Schwarm',
    subtitle: 'Laserpointer-Drohnen schießen aus großer Höhe. Wer den roten Punkt jagt, wird langsam.',
    difficulty: 5,
    enemyBaseName: 'Drohnen-Hangar',
    enemyBaseHp: 9000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.55,
    enemyScale: 3.6,
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 1500,
    boneReward: 300,
    treasure: { name: 'Roter Laserpunkt', icon: '🔴', description: 'Endlich gefangen! Leuchtet trotzdem weiter.' },
    theme: { ...NIGHT, skyBottom: '#5f3dc4', hills: '#3b2f73' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        taube: wave % 2 === 0 ? grow(wave, 1, 6, 2) : 0,
        laserdrohne: grow(wave, 1, 4, 4),
      }),
  },
  {
    id: 'w3-3',
    world: 3,
    number: 3,
    name: 'Stahl-Bunker',
    subtitle: 'Blech-Mülltonnen und Saugroboter riegeln den Bunker ab, Ninja-Kater stoßen durch jede Lücke.',
    difficulty: 5,
    enemyBaseName: 'Bunker-Sauger',
    enemyBaseHp: 14000,
    firstWaveAt: 2,
    waveInterval: 14,
    spawnGap: 0.6,
    enemyScale: 7.2,
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 1700,
    boneReward: 330,
    treasure: { name: 'Bunker-Zahnrad', icon: '⚙️', description: 'Das Herzstück des Bunkertors.' },
    theme: { ...NIGHT, dirt: '#495057', dirtSpots: '#343a40', grass: '#2f9e44' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 1, 3, 3),
        ninjakater: wave % 2 === 0 ? grow(wave, 1, 5, 3) : 0,
        saugroboter: wave % 2 === 1 ? grow(wave, 1, 6, 2) : 0,
        blechtonne: wave >= 3 && wave % 3 === 0 ? grow(wave, 1, 9, 2) : 0,
      }),
  },
  {
    id: 'w3-4',
    world: 3,
    number: 4,
    name: 'Die Leibgarde',
    subtitle: 'Die Elite-Wache des Imperators: je ein Mini-Boss für jedes Attribut, dazu Dr. Spritze als Leibarzt.',
    difficulty: 5,
    enemyBaseName: 'Wachturm-Sauger',
    enemyBaseHp: 11000,
    firstWaveAt: 2,
    waveInterval: 14,
    spawnGap: 0.6,
    enemyScale: 2.6,
    scalingPerWave: 0.045,
    boss: 'drspritze',
    bossScale: 2.5,
    xpReward: 2000,
    boneReward: 360,
    treasure: { name: 'Leibgarden-Orden', icon: '🎖️', description: 'Für besondere Tapferkeit vor dem Feind.' },
    theme: { ...NIGHT, skyTop: '#1a1040', skyBottom: '#862e9c' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        strassenkater: every(wave, 2, 1, 1),
        taube: every(wave, 3, 3),
      }),
    // Alle zwei Wellen rückt ein Mitglied der Leibgarde an, reihum Normal, Katze, Panzer und Flieger.
    composeElites: (wave) => {
      if (wave % 2 !== 0) return [];
      const guards: EnemyId[] = ['brieftraeger', 'ninjakater', 'blechtonne', 'laserdrohne'];
      return [guards[(wave / 2 - 1) % guards.length]];
    },
  },
  {
    id: 'w3-5',
    world: 3,
    number: 5,
    name: 'Thronsaal des Imperators',
    subtitle: 'Der Imperator-Kater selbst. Er schickt Druckwellen und ruft immer neue Ninja-Kater herbei.',
    difficulty: 5,
    enemyBaseName: 'Thron-Sauger Imperial',
    enemyBaseHp: 13000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.55,
    enemyScale: 2.8,
    scalingPerWave: 0.045,
    boss: 'imperator',
    bossScale: 2.4,
    xpReward: 2500,
    boneReward: 450,
    treasure: { name: 'Krone des Imperators', icon: '👑', description: 'Ein bisschen zu groß für einen Hundekopf.' },
    theme: { ...NIGHT, skyTop: '#2b0a3d', skyBottom: '#c2255c', hills: '#4a1d5e' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        ninjakater: wave % 2 === 1 ? grow(wave, 1, 6, 3) : 0,
        laserdrohne: wave % 2 === 0 ? grow(wave, 1, 6, 2) : 0,
        blechtonne: every(wave, 5, 5),
      }),
  },
];

/** Alle gültigen Stage-IDs in Spielreihenfolge. */
export const STAGE_IDS: ReadonlyArray<StageId> = STAGES.map((stage) => stage.id);

export function isStageId(value: unknown): value is StageId {
  return typeof value === 'string' && (STAGE_IDS as ReadonlyArray<string>).includes(value);
}

export function getStage(id: StageId): StageDef {
  return STAGES.find((stage) => stage.id === id) ?? STAGES[0];
}

/**
 * Stage-IDs der alten Kampagne mit 4 Stages und die neuen Stages, die ein Sieg dort freischaltet.
 * So bleiben alte Speicherstände an einer vergleichbaren Stelle der Weltkarte.
 */
export const LEGACY_STAGE_MAP: Readonly<Record<string, ReadonlyArray<StageId>>> = {
  vorgarten: ['w1-1'],
  postweg: ['w1-1', 'w1-2'],
  katerhof: ['w1-1', 'w1-2', 'w1-3', 'w1-4', 'w1-5'],
  tierarzt: ['w1-1', 'w1-2', 'w1-3', 'w1-4', 'w1-5', 'w2-1', 'w2-2', 'w2-3', 'w2-4'],
};

// ---------------------------------------------------------------- Gegner-Radar

/** So viele Wellen wertet das Gegner-Radar aus. */
const RADAR_WAVES = 24;

/** Alle Bosse einer Stage: Haupt-Boss und Begleiter. */
export function stageBosses(stage: ArenaDef): EnemyId[] {
  return stage.boss ? [stage.boss, ...(stage.extraBosses ?? [])] : [];
}

/** Alle Gegner von Welle n einschließlich der Elite-Gegner. */
function waveEnemies(stage: ArenaDef, wave: number): EnemyId[] {
  return [...stage.compose(wave), ...(stage.composeElites?.(wave) ?? [])];
}

/** Gegner-Radar: alle Gegnerarten der Stage in Reihenfolge ihres ersten Auftritts, die Bosse zuletzt. */
export function stageEnemies(stage: ArenaDef): EnemyId[] {
  const seen: EnemyId[] = [];
  const add = (kind: EnemyId) => {
    if (!seen.includes(kind)) seen.push(kind);
  };
  for (let wave = 1; wave <= RADAR_WAVES; wave++) waveEnemies(stage, wave).forEach(add);
  for (const boss of stageBosses(stage)) {
    add(boss);
    // Gerufene Verstärkung gehört ebenfalls aufs Radar.
    const summon = ENEMIES[boss].summon;
    if (summon) add(summon.kind);
  }
  return seen;
}

/**
 * Anteil jedes Attributs an allen Gegnern der ersten Radar-Wellen; Bosse und Elite-Gegner zählen mehrfach.
 * Die Deck-Empfehlung gewichtet damit, wie dringend ein Konter gebraucht wird.
 */
export function stageTraitShare(stage: ArenaDef): Partial<Record<Trait, number>> {
  const counts: Partial<Record<Trait, number>> = {};
  let total = 0;
  const count = (kind: EnemyId, times: number) => {
    total += times;
    for (const trait of ENEMIES[kind].traits) counts[trait] = (counts[trait] ?? 0) + times;
  };
  const bosses = stageBosses(stage);
  const bossInWaves = new Set<EnemyId>();
  for (let wave = 1; wave <= RADAR_WAVES; wave++) {
    for (const kind of stage.compose(wave)) {
      count(kind, 1);
      if (bosses.includes(kind)) bossInWaves.add(kind);
    }
    // Ein Elite-Gegner ist so stark wie drei normale.
    for (const kind of stage.composeElites?.(wave) ?? []) count(kind, 3);
  }
  // Kampagnen-Bosse kommen einmal, sind aber sehr stark: Sie zählen wie mehrere normale Gegner.
  const bossWeight = Math.max(1, Math.round(total * 0.08));
  for (const boss of bosses) {
    if (bossInWaves.has(boss)) continue;
    count(boss, bossWeight);
    const summon = ENEMIES[boss].summon;
    if (summon) count(summon.kind, summon.count * 3);
  }
  const share: Partial<Record<Trait, number>> = {};
  if (total === 0) return share;
  for (const [trait, value] of Object.entries(counts) as Array<[Trait, number]>) share[trait] = value / total;
  return share;
}

/** Gegner-Radar: alle Attribute, die in der Stage vorkommen. */
export function stageTraits(stage: ArenaDef): Trait[] {
  const order: Trait[] = ['NORMAL', 'FELINE', 'ARMORED', 'AIRBORNE', 'BOSS'];
  const present = new Set<Trait>();
  for (const kind of stageEnemies(stage)) for (const trait of ENEMIES[kind].traits) present.add(trait);
  return order.filter((trait) => present.has(trait));
}
