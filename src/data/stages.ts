import { BOSS, DOGS, ENEMIES, isUberRarity } from '../game/config';
import type { DogId, DogTagKind, EnemyId, StageId, Trait, WorldNumber } from '../game/types';

/**
 * Stage-Datenbank der Kampagne: 6 Welten mit je 5 Stages, die Welt-Schätze und ihre Boni.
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
  skyline: 'trees' | 'city' | 'construction' | 'neon' | 'lab' | 'volcano' | 'moon';
  /** Tageszeit: Sonne, tief stehende Abendsonne oder Mond mit Sternen. */
  time: 'day' | 'evening' | 'night';
}

/** Sonderregeln einer Stage; das Gegner-Radar zeigt sie an. */
export type StageModifier = 'MAX_DEPLOY_10' | 'NO_UBER' | 'FAST_ENEMY_SPAWN';

export const STAGE_MODIFIERS: Record<StageModifier, { icon: string; label: string; description: string }> = {
  MAX_DEPLOY_10: { icon: '🔟', label: 'Max. 10 Hunde', description: 'Höchstens 10 eigene Hunde gleichzeitig auf dem Feld.' },
  NO_UBER: { icon: '🚫', label: 'Keine Ultra-Seltenen', description: 'Ultra-seltene Hunde dürfen nicht losgeschickt werden.' },
  FAST_ENEMY_SPAWN: { icon: '⏩', label: 'Turbo-Wellen', description: 'Gegnerwellen rücken doppelt so schnell an.' },
};

/** Höchstzahl eigener Hunde auf dem Feld unter MAX_DEPLOY_10. */
export const MAX_DEPLOY_LIMIT = 10;

/** Ob ein Hund unter den Stage-Regeln mitkämpfen darf (NO_UBER sperrt Ultra- und Legend-Seltene). */
export function isDogAllowedInStage(stage: ArenaDef, id: DogId): boolean {
  return !(stage.modifiers?.includes('NO_UBER') && isUberRarity(DOGS[id].rarity));
}

/** Warum das Deck in dieser Stage nicht antreten darf, oder null, wenn es passt. */
export function stageDeckError(stage: ArenaDef, deck: ReadonlyArray<DogId>): string | null {
  const blocked = deck.filter((id) => !isDogAllowedInStage(stage, id));
  if (blocked.length === 0) return null;
  const names = blocked.map((id) => DOGS[id].name).join(', ');
  return `Stage-Regel „${STAGE_MODIFIERS.NO_UBER.label}": ${names} ${blocked.length === 1 ? 'darf' : 'dürfen'} hier nicht mitkämpfen.`;
}

/** Ein Boss, der erscheint, sobald die Gegner-Basis unter einen HP-Anteil fällt. */
export interface BossTrigger {
  /** Anteil der Basis-HP, z. B. 0,8 = erscheint, sobald die Basis unter 80 % fällt. */
  below: number;
  kind: EnemyId;
  /** Eigener Name für Auftritts-Banner (z. B. „Dr. Meowenstein"); fehlt = Name des Gegners. */
  title?: string;
  /** Als Elite: größer gezeichnet, mit Krone, ELITE.statScale-mal so stark. */
  elite?: boolean;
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
  /**
   * Bosse mit eigenen Basis-HP-Schwellen (z. B. 80 %, 50 %, 20 %). Ist die Liste gesetzt,
   * ersetzt sie `boss` und `extraBosses`; Bosse mit derselben Schwelle erscheinen gemeinsam.
   */
  bossTriggers?: ReadonlyArray<BossTrigger>;
  /** Multiplikator für HP und Schaden von Bossen. */
  bossScale: number;
  theme: StageTheme;
  /** Zusammensetzung von Welle n (1-basiert). */
  compose: (wave: number) => EnemyId[];
  /** Elite-Gegner (Mini-Bosse), die zusätzlich am Ende von Welle n anrücken. */
  composeElites?: (wave: number) => EnemyId[];
  /** Sonderregeln der Stage. */
  modifiers?: ReadonlyArray<StageModifier>;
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

/**
 * Dauerhafter Bonus, den eine Welt mit allen 5 Schätzen gewährt.
 * 'treatCap' = Quantum-Napf (Max-Leckerlis und Start-Leckerlis), 'cooldown' = Phönix-Halsband (kürzere Hunde-Cooldowns),
 * 'critStatus' = Kosmischer Sternenknochen (Krit-Schaden sowie Frost- und Bremsdauer).
 */
export type WorldBonusKind = 'regen' | 'dogHp' | 'dogAtk' | 'treatCap' | 'cooldown' | 'critStatus';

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
  {
    id: 4,
    name: 'Cyber-Katzen-Labor',
    subtitle: 'Neonröhren, Reagenzgläser und Klon-Tanks: Hier baut Dr. Meowenstein seine Robo-Armee.',
    bonus: 'treatCap',
    bonusLabel: 'Quantum-Napf',
    color: '#22b8cf',
  },
  {
    id: 5,
    name: 'Vulkan & Geister-Schlucht',
    subtitle: 'Lavaströme, Aschewolken und Zeppeline über dem Krater des Vulkan-Imperators.',
    bonus: 'cooldown',
    bonusLabel: 'Phönix-Halsband',
    color: '#f76707',
  },
  {
    id: 6,
    name: 'Katzen-Mondstation',
    subtitle: 'Schwerelos zwischen Sternen, die Erde am Horizont: der Thron des Galaktischen Sphinx-Gottes.',
    bonus: 'critStatus',
    bonusLabel: 'Kosmischer Sternenknochen',
    color: '#5c7cfa',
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

/** Höchster Welt-Bonus der Welten 1 bis 3: +15 %, wenn alle 5 Schätze der Welt in Gold vorliegen. */
export const WORLD_BONUS_MAX = 0.15;
/** Höchstwerte der Endgame-Welt-Boni (alle 5 Schätze in Gold). */
export const ENDGAME_BONUS_MAX = {
  /** Welt 4, Quantum-Napf: Lagergröße des Fressnapfs. */
  treatCap: 0.2,
  /** Welt 4, Quantum-Napf: zusätzliche Leckerlis zu Kampfbeginn. */
  startTreats: 300,
  /** Welt 5, Phönix-Halsband: kürzere Spawn-Cooldowns aller Hunde. */
  cooldown: 0.15,
  /** Welt 6, Kosmischer Sternenknochen: mehr Krit-Schaden. */
  critDamage: 0.25,
  /** Welt 6, Kosmischer Sternenknochen: längeres Einfrieren und Verlangsamen durch Hunde und Aufsätze. */
  statusDuration: 0.25,
} as const;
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
export function rollTreasure(
  random: () => number,
  guaranteed: boolean,
  findChance: number = TREASURE_FIND_CHANCE,
): TreasureQuality | null {
  if (!guaranteed && random() >= findChance) return null;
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
 * Stärke des Welt-Bonus von 0 bis 1: erst aktiv, wenn alle 5 Schätze der Welt gefunden sind,
 * dann die durchschnittliche Kraft der Schätze (Bronze 33 %, Silber 66 %, Gold 100 %).
 */
export function worldBonusPower(treasures: TreasureCollection, world: WorldNumber): number {
  const stages = worldStages(world);
  let power = 0;
  for (const stage of stages) {
    const quality = treasures[stage.id];
    if (quality === undefined) return 0;
    power += TREASURE_QUALITIES[quality].power;
  }
  return stages.length === 0 ? 0 : power / stages.length;
}

function percent(value: number): string {
  return `${(value * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 })} %`;
}

/** Text eines Welt-Bonus bei der gegebenen Stärke (1 = alle Schätze in Gold). */
export function describeWorldBonus(world: WorldDef, power: number): string {
  switch (world.bonus) {
    case 'regen':
    case 'dogHp':
    case 'dogAtk':
      return `+${percent(WORLD_BONUS_MAX * power)} ${world.bonusLabel}`;
    case 'treatCap':
      return `${world.bonusLabel}: +${percent(ENDGAME_BONUS_MAX.treatCap * power)} Max-Leckerlis, +${Math.round(ENDGAME_BONUS_MAX.startTreats * power)} Start-Leckerlis`;
    case 'cooldown':
      return `${world.bonusLabel}: −${percent(ENDGAME_BONUS_MAX.cooldown * power)} Hunde-Cooldown`;
    case 'critStatus':
      return `${world.bonusLabel}: +${percent(ENDGAME_BONUS_MAX.critDamage * power)} Krit-Schaden, +${percent(ENDGAME_BONUS_MAX.statusDuration * power)} Frost- & Bremsdauer`;
  }
}

/** Alle Welt-Boni für einen Kampf. Multiplikatoren sind 1 ohne Bonus, startTreats ist ein Zuschlag. */
export interface WorldBonuses {
  regen: number;
  dogHp: number;
  dogAtk: number;
  /** Multiplikator für das Leckerli-Lager des Fressnapfs. */
  treatCap: number;
  /** Zusätzliche Leckerlis zu Kampfbeginn. */
  startTreats: number;
  /** Multiplikator für die Spawn-Cooldowns der Hunde (kleiner = schneller). */
  cooldown: number;
  /** Multiplikator für den Krit-Faktor der Hunde. */
  critDamage: number;
  /** Multiplikator für Einfrier- und Bremsdauer, die Hunde und Aufsätze verursachen. */
  statusDuration: number;
}

export const NO_WORLD_BONUSES: WorldBonuses = {
  regen: 1,
  dogHp: 1,
  dogAtk: 1,
  treatCap: 1,
  startTreats: 0,
  cooldown: 1,
  critDamage: 1,
  statusDuration: 1,
};

export function computeWorldBonuses(treasures: TreasureCollection): WorldBonuses {
  const bonuses: WorldBonuses = { ...NO_WORLD_BONUSES };
  for (const world of WORLDS) {
    const power = worldBonusPower(treasures, world.id);
    if (power <= 0) continue;
    switch (world.bonus) {
      case 'regen':
      case 'dogHp':
      case 'dogAtk':
        bonuses[world.bonus] += WORLD_BONUS_MAX * power;
        break;
      case 'treatCap':
        bonuses.treatCap += ENDGAME_BONUS_MAX.treatCap * power;
        bonuses.startTreats += Math.round(ENDGAME_BONUS_MAX.startTreats * power);
        break;
      case 'cooldown':
        bonuses.cooldown -= ENDGAME_BONUS_MAX.cooldown * power;
        break;
      case 'critStatus':
        bonuses.critDamage += ENDGAME_BONUS_MAX.critDamage * power;
        bonuses.statusDuration += ENDGAME_BONUS_MAX.statusDuration * power;
        break;
    }
  }
  return bonuses;
}

// ---------------------------------------------------------------- Sterne-Schwierigkeit

/** Schwierigkeitsstufe einer Welt: 1★ normal, 2★ und 3★ mit stärkeren Gegnern und Extra-Belohnungen. */
export type StarLevel = 1 | 2 | 3;

export const STAR_LEVELS: ReadonlyArray<StarLevel> = [1, 2, 3];

export interface StarLevelDef {
  /** Multiplikator für HP und Angriff aller Gegner, Bosse eingeschlossen. */
  enemyMultiplier: number;
  /** Zusätzliche Goldene Knochen beim ersten Sieg einer Stage auf dieser Stufe. */
  firstClearBones: number;
  /** Hundemarken beim ersten Sieg einer Stage auf dieser Stufe. */
  firstClearTags: Partial<Record<DogTagKind, number>>;
  /** Kennfarbe für Umschalter und Stage-Knoten. */
  color: string;
}

export const STAR_LEVEL_INFO: Record<StarLevel, StarLevelDef> = {
  1: { enemyMultiplier: 1, firstClearBones: 0, firstClearTags: {}, color: '#ffffff' },
  2: { enemyMultiplier: 1.5, firstClearBones: 150, firstClearTags: { silver: 2, gold: 1 }, color: '#ffd43b' },
  3: { enemyMultiplier: 2.2, firstClearBones: 300, firstClearTags: { rainbow: 1 }, color: '#e599f7' },
};

/** „★★☆"-Darstellung einer Stufe. */
export function starLabel(star: StarLevel): string {
  return '★'.repeat(star) + '☆'.repeat(3 - star);
}

/**
 * Stage in der gewählten Sterne-Stufe: Gegner, Elite-Gegner, gerufene Verstärkung und Bosse
 * bekommen den Multiplikator der Stufe auf HP und Angriff. Für 1★ kommt die Stage unverändert zurück.
 */
export function starStage(stage: StageDef, star: StarLevel): StageDef {
  const multiplier = STAR_LEVEL_INFO[star].enemyMultiplier;
  if (multiplier === 1) return stage;
  return { ...stage, enemyScale: stage.enemyScale * multiplier, bossScale: stage.bossScale * multiplier };
}

// ---------------------------------------------------------------- Wellen-Baukasten

/** Reihenfolge, in der die Gegner einer Welle anrücken: schnelle Nahkämpfer vorn, Fernkämpfer hinten. */
const SPAWN_ORDER: ReadonlyArray<EnemyId> = [
  'wollmaus',
  'strassenkater',
  'cyberkater',
  'ninjakater',
  'samurailuchs',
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

/** Welt 4: kaltes Neonlicht im Labor. */
export const LAB: StageTheme = {
  skyTop: '#04141f',
  skyBottom: '#0b7285',
  hills: '#0c3b4a',
  grass: '#15aabf',
  dirt: '#3d4b55',
  dirtSpots: '#2c3840',
  skyline: 'lab',
  time: 'night',
};

/** Welt 5: glühender Himmel über Lava und Asche. */
export const LAVA: StageTheme = {
  skyTop: '#2b0a0a',
  skyBottom: '#f76707',
  hills: '#5c1a0b',
  grass: '#495057',
  dirt: '#3b2a26',
  dirtSpots: '#e8590c',
  skyline: 'volcano',
  time: 'evening',
};

/** Welt 6: schwarzer Weltraum über grauem Mondstaub. */
export const SPACE: StageTheme = {
  skyTop: '#000000',
  skyBottom: '#1b1f3b',
  hills: '#343a40',
  grass: '#868e96',
  dirt: '#495057',
  dirtSpots: '#373c42',
  skyline: 'moon',
  time: 'night',
};

// ---------------------------------------------------------------- Die 30 Stages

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

  // ======================================================== Welt 4: Cyber-Katzen-Labor
  {
    id: 'w4-1',
    world: 4,
    number: 1,
    name: 'Testgelände Alpha',
    subtitle: 'Die ersten Cyber-Kater drehen ihre Testrunden, Saugroboter räumen hinterher auf. Nur Krits knacken den Stahl.',
    difficulty: 5,
    enemyBaseName: 'Prüfstand-Sauger',
    enemyBaseHp: 14000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    enemyScale: 3.2,
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 2800,
    boneReward: 480,
    treasure: { name: 'Prototyp-Chip', icon: '💾', description: 'Beschriftet mit „CK-01". Noch warm.' },
    theme: LAB,
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        cyberkater: grow(wave, 1, 4, 4),
        saugroboter: wave % 2 === 1 ? grow(wave, 1, 6, 2) : 0,
      }),
  },
  {
    id: 'w4-2',
    world: 4,
    number: 2,
    name: 'Säure-Becken',
    subtitle: 'Über den brodelnden Becken kreisen Tauben. Bei halber Basis-HP wirft der Alchemisten-Perser seine Flaschen.',
    difficulty: 5,
    enemyBaseName: 'Säuretank-Sauger',
    enemyBaseHp: 15000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    enemyScale: 3.3,
    scalingPerWave: 0.045,
    boss: null,
    bossTriggers: [{ below: 0.5, kind: 'alchemist' }],
    bossScale: 1.6,
    xpReward: 3000,
    boneReward: 500,
    treasure: { name: 'Säure-Phiole', icon: '🧪', description: 'Grün, blubbernd und streng verschlossen.' },
    theme: { ...LAB, skyBottom: '#2b8a3e', grass: '#40c057' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        taube: grow(wave, 1, 4, 4),
        brieftraeger: every(wave, 3, 3),
        strassenkater: every(wave, 2, 2),
      }),
  },
  {
    id: 'w4-3',
    world: 4,
    number: 3,
    name: 'Firewall-Brecher',
    subtitle: 'Die Firewall lässt nur 10 Hunde gleichzeitig durch. Cyber-Kater stürmen vor, Briefträger bombardieren mit Datenpaketen.',
    difficulty: 5,
    enemyBaseName: 'Firewall-Sauger',
    enemyBaseHp: 15500,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    enemyScale: 3.1,
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 3200,
    boneReward: 520,
    treasure: { name: 'Firewall-Schlüssel', icon: '🔑', description: 'Passwort: Wuff123. Sehr sicher.' },
    theme: { ...LAB, skyBottom: '#5f3dc4', hills: '#2b1d5c' },
    modifiers: ['MAX_DEPLOY_10'],
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 1, 3, 3),
        cyberkater: grow(wave, 1, 4, 4),
        brieftraeger: wave >= 2 && wave % 2 === 0 ? grow(wave, 1, 6, 3) : 0,
      }),
  },
  {
    id: 'w4-4',
    world: 4,
    number: 4,
    name: 'Klon-Kammer',
    subtitle: 'Aus den Klon-Tanks steigen Ninja-Kater in Serie, dazwischen Samurai-Luchse, die keinen Schritt zurückweichen.',
    difficulty: 5,
    enemyBaseName: 'Klontank-Sauger',
    enemyBaseHp: 16000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    enemyScale: 3,
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 3400,
    boneReward: 540,
    treasure: { name: 'Klon-Reagenzglas', icon: '🧬', description: 'Darin schwimmt ein winziges Schnurrhaar.' },
    theme: { ...LAB, skyBottom: '#1971c2', grass: '#22b8cf' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 1, 3, 3),
        ninjakater: grow(wave, 2, 3, 5),
        samurailuchs: wave % 2 === 0 ? grow(wave, 1, 6, 2) : 0,
      }),
  },
  {
    id: 'w4-5',
    world: 4,
    number: 5,
    name: 'Dr. Meowenstein & Cyber-Kater-Alpha',
    subtitle: 'Doppel-Boss im Hauptlabor: Dr. Meowenstein erscheint bei 70 % Basis-HP, sein Meisterwerk Cyber-Kater-Alpha bei 40 %.',
    difficulty: 5,
    enemyBaseName: 'Hauptlabor-Sauger',
    enemyBaseHp: 18000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    enemyScale: 3,
    scalingPerWave: 0.045,
    boss: null,
    bossTriggers: [
      { below: 0.7, kind: 'alchemist', title: 'Dr. Meowenstein' },
      { below: 0.4, kind: 'cyberkater', title: 'Cyber-Kater-Alpha', elite: true },
    ],
    bossScale: 1.7,
    xpReward: 3800,
    boneReward: 600,
    treasure: { name: 'Quantum-Napf', icon: '🥣', description: 'Fasst mehr, als hineinpasst. Physiker sind ratlos.' },
    theme: { ...LAB, skyTop: '#000b14', skyBottom: '#0c8599' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        cyberkater: grow(wave, 1, 4, 3),
        taube: every(wave, 2, 2),
        saugroboter: every(wave, 3, 2, 2),
      }),
  },

  // ======================================================== Welt 5: Vulkan & Geister-Schlucht
  {
    id: 'w5-1',
    world: 5,
    number: 1,
    name: 'Aschepfad',
    subtitle: 'Auf dem Pfad durch die Asche marschieren Samurai-Luchse, umschwirrt von Wollmaus-Horden.',
    difficulty: 5,
    enemyBaseName: 'Asche-Sauger',
    enemyBaseHp: 18000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.45,
    enemyScale: 3.4,
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 4200,
    boneReward: 620,
    treasure: { name: 'Lava-Kiesel', icon: '🪨', description: 'Glüht noch ein bisschen. Nicht ablecken!' },
    theme: LAVA,
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 3, 2, 7),
        samurailuchs: grow(wave, 1, 5, 3),
      }),
  },
  {
    id: 'w5-2',
    world: 5,
    number: 2,
    name: 'Luftangriff über dem Krater',
    subtitle: 'Laserdrohnen sichern den Luftraum. Bei halber Basis-HP schwebt der Katzen-Zeppelin heran und lässt Bomben regnen.',
    difficulty: 5,
    enemyBaseName: 'Krater-Sauger',
    enemyBaseHp: 19000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    enemyScale: 3.5,
    scalingPerWave: 0.045,
    boss: null,
    bossTriggers: [{ below: 0.5, kind: 'zeppelin' }],
    bossScale: 2,
    xpReward: 4500,
    boneReward: 650,
    treasure: { name: 'Zeppelin-Wimpel', icon: '🎏', description: 'Flatterte am Heck, bis ihn ein Windhund schnappte.' },
    theme: { ...LAVA, skyBottom: '#d9480f', hills: '#7d2a10' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        laserdrohne: grow(wave, 1, 4, 4),
        taube: every(wave, 3, 3),
      }),
  },
  {
    id: 'w5-3',
    world: 5,
    number: 3,
    name: 'Engpass der Verzweiflung',
    subtitle: 'Die Schlucht ist eng: höchstens 10 Hunde gleichzeitig, und Ultra-Seltene bleiben draußen. Nur das Basis-Rudel zählt.',
    difficulty: 5,
    enemyBaseName: 'Schlucht-Sauger',
    enemyBaseHp: 19500,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    enemyScale: 3.3,
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 4800,
    boneReward: 680,
    treasure: { name: 'Rostige Kette', icon: '⛓️', description: 'Hielt einst das Tor der Geister-Schlucht.' },
    theme: { ...LAVA, skyTop: '#1a0f1f', skyBottom: '#862e9c', hills: '#3b1d3f' },
    modifiers: ['MAX_DEPLOY_10', 'NO_UBER'],
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        strassenkater: grow(wave, 1, 4, 3),
        ninjakater: wave % 2 === 0 ? grow(wave, 1, 5, 3) : 0,
        samurailuchs: every(wave, 3, 2, 2),
        blechtonne: every(wave, 4, 4),
        brieftraeger: every(wave, 3, 3),
      }),
  },
  {
    id: 'w5-4',
    world: 5,
    number: 4,
    name: 'Feuersturm',
    subtitle: 'Blech-Mülltonnen glühen in der Hitze, Samurai-Luchse rücken vor. Bei halber Basis-HP mischt der Alchemisten-Perser mit.',
    difficulty: 5,
    enemyBaseName: 'Glutofen-Sauger',
    enemyBaseHp: 20000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    enemyScale: 3.1,
    scalingPerWave: 0.045,
    boss: null,
    bossTriggers: [{ below: 0.5, kind: 'alchemist' }],
    bossScale: 1.8,
    xpReward: 5100,
    boneReward: 710,
    treasure: { name: 'Feuer-Feder', icon: '🔥', description: 'Brennt, ohne zu verbrennen.' },
    theme: { ...LAVA, skyBottom: '#e03131', dirtSpots: '#f03e3e' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        samurailuchs: wave % 2 === 1 ? grow(wave, 1, 6, 2) : 0,
        blechtonne: every(wave, 4, 4),
        cyberkater: every(wave, 4, 2, 2),
      }),
  },
  {
    id: 'w5-5',
    world: 5,
    number: 5,
    name: 'Vulkan-Imperator & Doppel-Zeppelin',
    subtitle: 'Am Kraterrand thront der Vulkan-Imperator (80 % Basis-HP). Bei 50 % greifen zwei Zeppeline gleichzeitig aus der Luft an.',
    difficulty: 5,
    enemyBaseName: 'Vulkan-Sauger Inferno',
    enemyBaseHp: 22000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    enemyScale: 3.4,
    scalingPerWave: 0.045,
    boss: null,
    bossTriggers: [
      { below: 0.8, kind: 'imperator', title: 'Vulkan-Imperator' },
      { below: 0.5, kind: 'zeppelin' },
      { below: 0.5, kind: 'zeppelin' },
    ],
    bossScale: 2.2,
    xpReward: 5600,
    boneReward: 760,
    treasure: { name: 'Phönix-Halsband', icon: '📿', description: 'Wer es trägt, steht schneller wieder auf.' },
    theme: { ...LAVA, skyTop: '#1f0505', skyBottom: '#ff922b', hills: '#6b1f0b' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        ninjakater: wave % 2 === 1 ? grow(wave, 1, 6, 3) : 0,
        samurailuchs: every(wave, 3, 3),
        laserdrohne: wave % 2 === 0 ? grow(wave, 1, 6, 2) : 0,
      }),
  },

  // ======================================================== Welt 6: Katzen-Mondstation
  {
    id: 'w6-1',
    world: 6,
    number: 1,
    name: 'Schwerelosigkeit',
    subtitle: 'Ohne Schwerkraft kommen nur Flieger und Gepanzerte voran. Bei 20 % Basis-HP dockt ein Zeppelin an.',
    difficulty: 5,
    enemyBaseName: 'Andock-Sauger',
    enemyBaseHp: 22000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    enemyScale: 2.9,
    scalingPerWave: 0.045,
    boss: null,
    bossTriggers: [{ below: 0.2, kind: 'zeppelin' }],
    bossScale: 2,
    xpReward: 6000,
    boneReward: 800,
    treasure: { name: 'Mondgestein', icon: '🌑', description: 'Riecht entfernt nach Käse.' },
    theme: SPACE,
    compose: (wave) =>
      buildWave({
        cyberkater: grow(wave, 1, 4, 3),
        taube: grow(wave, 1, 4, 3),
        laserdrohne: grow(wave, 1, 5, 3),
        saugroboter: wave % 2 === 0 ? 1 : 0,
        blechtonne: every(wave, 4, 4),
      }),
  },
  {
    id: 'w6-2',
    world: 6,
    number: 2,
    name: 'Reaktorkern',
    subtitle: 'Der Reaktor läuft heiß: Die Wellen kommen doppelt so schnell, und Cyber-Kater strömen ohne Pause heraus.',
    difficulty: 5,
    enemyBaseName: 'Reaktor-Sauger',
    enemyBaseHp: 23000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    enemyScale: 3,
    scalingPerWave: 0.03,
    boss: null,
    bossScale: 1,
    xpReward: 6400,
    boneReward: 840,
    treasure: { name: 'Reaktor-Stab', icon: '⚛️', description: 'Leuchtet im Dunkeln. Und im Hellen.' },
    theme: { ...SPACE, skyBottom: '#2b8a3e', dirtSpots: '#37b24d' },
    modifiers: ['FAST_ENEMY_SPAWN'],
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 1, 4, 3),
        cyberkater: grow(wave, 1, 3, 5),
      }),
  },
  {
    id: 'w6-3',
    world: 6,
    number: 3,
    name: 'Sternen-Garde',
    subtitle: 'Alle bisherigen Welt-Bosse treten nacheinander an: bei 80, 65, 50, 35 und 20 % Basis-HP.',
    difficulty: 5,
    enemyBaseName: 'Garde-Sauger',
    enemyBaseHp: 26000,
    firstWaveAt: 2,
    waveInterval: 14,
    spawnGap: 0.55,
    enemyScale: 3.2,
    scalingPerWave: 0.04,
    boss: null,
    bossTriggers: [
      { below: 0.8, kind: 'oberkater' },
      { below: 0.65, kind: 'drspritze' },
      { below: 0.5, kind: 'imperator' },
      { below: 0.35, kind: 'alchemist' },
      { below: 0.2, kind: 'zeppelin' },
    ],
    bossScale: 2,
    xpReward: 6900,
    boneReward: 880,
    treasure: { name: 'Garde-Stern', icon: '⭐', description: 'Das Abzeichen der kaiserlichen Sternen-Garde.' },
    theme: { ...SPACE, skyBottom: '#3b2a6e' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        strassenkater: wave % 2 === 1 ? grow(wave, 1, 5, 3) : 0,
        ninjakater: wave % 2 === 0 ? grow(wave, 1, 6, 2) : 0,
        brieftraeger: every(wave, 4, 4),
      }),
  },
  {
    id: 'w6-4',
    world: 6,
    number: 4,
    name: 'Orbit-Festung',
    subtitle: 'Nur 10 Hunde passen durch die Luftschleuse. Jede zweite Welle endet mit einem Elite-Gegner.',
    difficulty: 5,
    enemyBaseName: 'Orbital-Sauger',
    enemyBaseHp: 25000,
    firstWaveAt: 2,
    waveInterval: 14,
    spawnGap: 0.55,
    enemyScale: 3,
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 7400,
    boneReward: 930,
    treasure: { name: 'Orbit-Antenne', icon: '📡', description: 'Empfängt drei Katzen-Sender und einen Wetterbericht.' },
    theme: { ...SPACE, skyBottom: '#1864ab', hills: '#495057' },
    modifiers: ['MAX_DEPLOY_10'],
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        cyberkater: wave % 2 === 1 ? grow(wave, 1, 6, 2) : 0,
        laserdrohne: wave % 2 === 0 ? grow(wave, 1, 6, 2) : 0,
      }),
    // Jede zweite Welle schließt ein Elite-Gegner ab, reihum Luchs, Cyber-Kater, Panzer, Flieger und Ninja.
    composeElites: (wave) => {
      if (wave % 2 !== 0) return [];
      const elites: EnemyId[] = ['samurailuchs', 'cyberkater', 'blechtonne', 'laserdrohne', 'ninjakater'];
      return [elites[(wave / 2 - 1) % elites.length]];
    },
  },
  {
    id: 'w6-5',
    world: 6,
    number: 5,
    name: 'Thron des Galaktischen Sphinx-Gottes',
    subtitle: 'Das Finale: Der Sphinx-Gott erscheint bei 80 % Basis-HP, schickt alle 8 s Druckwellen und ruft bei 66 % und 33 % seiner HP Verstärkung.',
    difficulty: 5,
    enemyBaseName: 'Sternenthron-Sauger',
    enemyBaseHp: 28000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    enemyScale: 3.2,
    scalingPerWave: 0.045,
    boss: null,
    bossTriggers: [{ below: 0.8, kind: 'sphinxgott' }],
    bossScale: 2.2,
    xpReward: 8000,
    boneReward: 1000,
    treasure: { name: 'Kosmischer Sternenknochen', icon: '🌟', description: 'Aus dem Herzen eines Sterns geschnitzt.' },
    theme: { ...SPACE, skyTop: '#05001a', skyBottom: '#5f3dc4', hills: '#2b2a4c' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        cyberkater: wave % 2 === 1 ? grow(wave, 1, 6, 2) : 0,
        samurailuchs: every(wave, 3, 3),
        laserdrohne: wave % 2 === 0 ? grow(wave, 1, 6, 2) : 0,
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

/**
 * Alle Boss-Auftritte einer Stage, nach Schwelle absteigend sortiert. Stages ohne eigene Trigger
 * schicken Haupt-Boss und Begleiter gemeinsam bei BOSS.triggerHpRatio (70 %).
 */
export function stageBossTriggers(stage: ArenaDef): BossTrigger[] {
  const triggers: BossTrigger[] = stage.bossTriggers
    ? [...stage.bossTriggers]
    : stageLegacyBosses(stage).map((kind) => ({ below: BOSS.triggerHpRatio, kind }));
  return triggers.sort((a, b) => b.below - a.below);
}

function stageLegacyBosses(stage: ArenaDef): EnemyId[] {
  return stage.boss ? [stage.boss, ...(stage.extraBosses ?? [])] : [];
}

/** Alle Bosse einer Stage (jede Art einmal) in der Reihenfolge ihres Auftritts. */
export function stageBosses(stage: ArenaDef): EnemyId[] {
  const kinds: EnemyId[] = [];
  for (const trigger of stageBossTriggers(stage)) if (!kinds.includes(trigger.kind)) kinds.push(trigger.kind);
  return kinds;
}

/** Gegner, die ein Boss im Kampf herbeiruft: regelmäßig (summon) und bei HP-Schwellen (phaseSummons). */
export function bossReinforcements(kind: EnemyId): EnemyId[] {
  const def = ENEMIES[kind];
  const kinds: EnemyId[] = def.summon ? [def.summon.kind] : [];
  for (const phase of def.phaseSummons ?? []) for (const called of phase.kinds) if (!kinds.includes(called)) kinds.push(called);
  return kinds;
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
    bossReinforcements(boss).forEach(add);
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
    for (const phase of ENEMIES[boss].phaseSummons ?? []) for (const called of phase.kinds) count(called, 2);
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
