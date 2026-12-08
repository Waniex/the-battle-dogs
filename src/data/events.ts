import { CRAZED_BOSS_FOR, DOGS } from '../game/config';
import type { CrazedDogId, DogTagKind, EnemyId } from '../game/types';
import { DAY, EVENING, NIGHT, buildWave, every, grow, type ArenaDef, type StageTheme } from './stages';

/**
 * Event-Kalender: Jeder Wochentag hat sein eigenes Event.
 * Mo + Do Knochenjagd, Di + Fr Marken-Prüfung, Mi Dojo-Boost, Sa + So Verrückte Rudel-Bosse.
 * Reine Daten und Kalender-Logik ohne DOM-Zugriff.
 */

export type EventKind = 'boneHunt' | 'tagTrial' | 'dojoBoost' | 'crazedBoss';

/** Wochentag wie bei Date.getDay(): 0 = Sonntag bis 6 = Samstag. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const WEEKDAY_NAMES: Record<Weekday, string> = {
  0: 'Sonntag',
  1: 'Montag',
  2: 'Dienstag',
  3: 'Mittwoch',
  4: 'Donnerstag',
  5: 'Freitag',
  6: 'Samstag',
};

/** Kalender in der Anzeige-Reihenfolge Montag bis Sonntag. */
export const WEEK_ORDER: ReadonlyArray<Weekday> = [1, 2, 3, 4, 5, 6, 0];

export const WEEKDAY_EVENTS: Record<Weekday, EventKind> = {
  0: 'crazedBoss',
  1: 'boneHunt',
  2: 'tagTrial',
  3: 'dojoBoost',
  4: 'boneHunt',
  5: 'tagTrial',
  6: 'crazedBoss',
};

export interface EventInfo {
  name: string;
  icon: string;
  /** Kurzbeschreibung für Kalender und Kopfzeile. */
  summary: string;
  color: string;
}

export const EVENT_INFO: Record<EventKind, EventInfo> = {
  boneHunt: {
    name: 'Knochenjagd',
    icon: '🦴',
    summary: 'Drei Schwierigkeitsstufen mit dreifacher XP-Ausbeute.',
    color: '#fab005',
  },
  tagTrial: {
    name: 'Marken-Prüfung',
    icon: '🏅',
    summary: 'Drei Prüfungen mit garantierten Hundemarken für die True Form.',
    color: '#4dabf7',
  },
  dojoBoost: {
    name: 'Dojo-Boost',
    icon: '🥋',
    summary: 'Doppelte Goldene Knochen für jeden Dojo-Durchgang.',
    color: '#e64980',
  },
  crazedBoss: {
    name: 'Verrückte Rudel-Bosse',
    icon: '🌑',
    summary: 'Ein besessener Schatten-Hund greift an. Der erste Sieg schaltet ihn als Einheit frei.',
    color: '#7048e8',
  },
};

/** XP-Faktor der Knochenjagd. */
export const BONE_HUNT_XP_FACTOR = 3;
/** Knochen-Faktor des Dojo-Boosts am Mittwoch. */
export const DOJO_BOOST_FACTOR = 2;

export type EventTier = 1 | 2 | 3;

export const TIER_NAMES: Record<EventTier, string> = { 1: 'Leicht', 2: 'Mittel', 3: 'Schwer' };

/** Bonus-Marke, die zusätzlich zu den garantierten Marken mit einer gewissen Chance fällt. */
export interface BonusTagDrop {
  kind: DogTagKind;
  chance: number;
}

/** Ein Event-Kampf: Schauplatz plus Belohnung. */
export interface EventStageDef extends ArenaDef {
  id: string;
  kind: Exclude<EventKind, 'dojoBoost'>;
  /** Stufe 1 bis 3; Rudel-Bosse haben nur eine Stufe. */
  tier: EventTier;
  subtitle: string;
  /** 1 bis 5 Pfoten. */
  difficulty: 1 | 2 | 3 | 4 | 5;
  /** XP für einen Sieg, Event-Faktoren bereits eingerechnet. */
  xpReward: number;
  boneReward: number;
  /** Hundemarken, die jeder Sieg garantiert. */
  tagDrops: Partial<Record<DogTagKind, number>>;
  bonusTag?: BonusTagDrop;
  /** Verrückter Hund, den der erste Sieg freischaltet. */
  crazedDog?: CrazedDogId;
}

// ---------------------------------------------------------------- Knochenjagd

const BONE_HUNT_THEME: StageTheme = { ...DAY, skyTop: '#ffd43b', skyBottom: '#fff9db', hills: '#d8f5a2' };

export const BONE_HUNT_STAGES: ReadonlyArray<EventStageDef> = [
  {
    id: 'bonehunt-1',
    kind: 'boneHunt',
    tier: 1,
    name: 'Knochenjagd: Buddelwiese',
    subtitle: 'Wollmäuse und Straßenkater haben die Knochen-Vorräte geplündert. Hol sie zurück!',
    difficulty: 2,
    enemyBaseName: 'Buddel-Sauger',
    enemyBaseHp: 3000,
    firstWaveAt: 2,
    waveInterval: 15,
    spawnGap: 0.65,
    enemyScale: 0.95,
    scalingPerWave: 0.035,
    boss: null,
    bossScale: 1,
    xpReward: 300 * BONE_HUNT_XP_FACTOR,
    boneReward: 60,
    tagDrops: {},
    theme: BONE_HUNT_THEME,
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 1, 2, 5),
        strassenkater: every(wave, 2),
        brieftraeger: every(wave, 4, 4),
      }),
  },
  {
    id: 'bonehunt-2',
    kind: 'boneHunt',
    tier: 2,
    name: 'Knochenjagd: Schrottplatz',
    subtitle: 'Zwischen Autowracks bewachen Saugroboter und Tauben einen riesigen Knochenberg.',
    difficulty: 3,
    enemyBaseName: 'Schrott-Sauger',
    enemyBaseHp: 5500,
    firstWaveAt: 2,
    waveInterval: 14,
    spawnGap: 0.6,
    enemyScale: 1.7,
    scalingPerWave: 0.04,
    boss: null,
    bossScale: 1,
    xpReward: 700 * BONE_HUNT_XP_FACTOR,
    boneReward: 120,
    tagDrops: {},
    theme: { ...EVENING, skyTop: '#e8590c', skyBottom: '#ffd8a8', skyline: 'construction' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 5),
        strassenkater: grow(wave, 0, 3, 3),
        taube: every(wave, 3, 3),
        saugroboter: every(wave, 4, 2, 2),
        brieftraeger: every(wave, 3, 2, 2),
      }),
  },
  {
    id: 'bonehunt-3',
    kind: 'boneHunt',
    tier: 3,
    name: 'Knochenjagd: Goldene Gruft',
    subtitle: 'Tief in der Neon-Stadt liegt der Goldknochen-Schatz. Ninja-Kater und Drohnen schlafen nie.',
    difficulty: 5,
    enemyBaseName: 'Gruft-Sauger',
    enemyBaseHp: 10000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.55,
    enemyScale: 2.7,
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 1500 * BONE_HUNT_XP_FACTOR,
    boneReward: 200,
    tagDrops: {},
    theme: { ...NIGHT, skyBottom: '#5c3d00', hills: '#3d2e12' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        ninjakater: wave % 2 === 1 ? grow(wave, 1, 6, 3) : 0,
        laserdrohne: wave % 2 === 0 ? grow(wave, 1, 6, 2) : 0,
        blechtonne: every(wave, 4, 4),
        brieftraeger: every(wave, 3, 3),
      }),
  },
];

// ---------------------------------------------------------------- Marken-Prüfung

const TAG_TRIAL_THEME: StageTheme = { ...DAY, skyTop: '#4dabf7', skyBottom: '#d0ebff', skyline: 'city' };

export const TAG_TRIAL_STAGES: ReadonlyArray<EventStageDef> = [
  {
    id: 'tagtrial-1',
    kind: 'tagTrial',
    tier: 1,
    name: 'Marken-Prüfung: Bronze',
    subtitle: 'Die Grundprüfung der Hundeschule. Wer besteht, bekommt Bronze-Marken, mit Glück auch Silber.',
    difficulty: 2,
    enemyBaseName: 'Prüfungs-Sauger',
    enemyBaseHp: 3200,
    firstWaveAt: 2,
    waveInterval: 15,
    spawnGap: 0.65,
    enemyScale: 1,
    scalingPerWave: 0.035,
    boss: null,
    bossScale: 1,
    xpReward: 150,
    boneReward: 40,
    tagDrops: { bronze: 3 },
    bonusTag: { kind: 'silver', chance: 0.5 },
    theme: TAG_TRIAL_THEME,
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 1, 2, 4),
        strassenkater: grow(wave, 0, 3, 3),
        taube: every(wave, 4, 4),
      }),
  },
  {
    id: 'tagtrial-2',
    kind: 'tagTrial',
    tier: 2,
    name: 'Marken-Prüfung: Silber',
    subtitle: 'Alle drei Wellen rückt ein Prüfer als Elite-Gegner an. Garantiert Silber-Marken, mit Glück Gold.',
    difficulty: 3,
    enemyBaseName: 'Prüfer-Sauger',
    enemyBaseHp: 6000,
    firstWaveAt: 2,
    waveInterval: 14,
    spawnGap: 0.6,
    enemyScale: 1.6,
    scalingPerWave: 0.04,
    boss: null,
    bossScale: 1,
    xpReward: 350,
    boneReward: 80,
    tagDrops: { bronze: 2, silver: 2 },
    bonusTag: { kind: 'gold', chance: 0.35 },
    theme: { ...EVENING, skyTop: '#1c7ed6', skyBottom: '#ffc078', skyline: 'city' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 5),
        strassenkater: every(wave, 2, 1, 1),
        taube: every(wave, 3, 2, 2),
        saugroboter: every(wave, 4, 4),
      }),
    composeElites: (wave) => {
      if (wave % 3 !== 0) return [];
      const examiners: EnemyId[] = ['brieftraeger', 'saugroboter', 'strassenkater'];
      return [examiners[(wave / 3 - 1) % examiners.length]];
    },
  },
  {
    id: 'tagtrial-3',
    kind: 'tagTrial',
    tier: 3,
    name: 'Marken-Prüfung: Meister',
    subtitle: 'Die Abschlussprüfung beim Ober-Kater persönlich. Garantiert Gold-Marken, mit Glück eine Regenbogen-Marke.',
    difficulty: 5,
    enemyBaseName: 'Meister-Sauger',
    enemyBaseHp: 11000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.55,
    enemyScale: 2.1,
    scalingPerWave: 0.045,
    boss: 'oberkater',
    bossScale: 2.4,
    xpReward: 700,
    boneReward: 140,
    tagDrops: { silver: 2, gold: 1 },
    bonusTag: { kind: 'rainbow', chance: 0.2 },
    theme: { ...NIGHT, skyTop: '#0b2a4a', skyBottom: '#1971c2', hills: '#1c3d5a' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        ninjakater: every(wave, 2, 2),
        laserdrohne: every(wave, 3, 3),
        blechtonne: every(wave, 4, 4),
        brieftraeger: every(wave, 2, 1, 1),
      }),
    composeElites: (wave) => {
      if (wave % 3 !== 0) return [];
      const examiners: EnemyId[] = ['ninjakater', 'blechtonne', 'laserdrohne'];
      return [examiners[(wave / 3 - 1) % examiners.length]];
    },
  },
];

// ---------------------------------------------------------------- Verrückte Rudel-Bosse

/** Rotation der Wochenend-Bosse, eine pro Kalenderwoche. */
export const CRAZED_ROTATION: ReadonlyArray<CrazedDogId> = ['crazed_dackel', 'crazed_mops', 'crazed_windhund'];

const CRAZED_THEME: StageTheme = {
  skyTop: '#05010f',
  skyBottom: '#3c1361',
  hills: '#1f0b33',
  grass: '#3b2a5c',
  dirt: '#2b2238',
  dirtSpots: '#1e1828',
  skyline: 'trees',
  time: 'night',
};

const CRAZED_TEXT: Record<CrazedDogId, { arena: string; subtitle: string }> = {
  crazed_dackel: {
    arena: 'Schattenbau',
    subtitle: 'Ein Dackel aus purem Schatten rast durch die Reihen und beißt schneller zu, als man blinzeln kann.',
  },
  crazed_mops: {
    arena: 'Nebelgrube',
    subtitle: 'Der besessene Mops walzt mit Flächenangriffen ganze Hunde-Reihen zurück. Halte Abstand!',
  },
  crazed_windhund: {
    arena: 'Mondrennbahn',
    subtitle: 'Kein Gegner ist schneller als der Schatten-Windhund. Er weicht jedem dritten Treffer aus.',
  },
};

/** Boss-Stärke je Rudel-Boss, per Simulation so abgestimmt, dass alle drei etwa gleich schwer sind. */
const CRAZED_BOSS_SCALE: Record<CrazedDogId, number> = {
  crazed_dackel: 2.8,
  crazed_mops: 2.3,
  crazed_windhund: 1.6,
};

/** Boss-Arena des Wochenendes für einen Verrückten Hund. */
export function crazedBossStage(dog: CrazedDogId): EventStageDef {
  const text = CRAZED_TEXT[dog];
  const boss = CRAZED_BOSS_FOR[dog];
  return {
    id: `crazed-${dog}`,
    kind: 'crazedBoss',
    tier: 1,
    name: `Rudel-Boss: ${text.arena}`,
    subtitle: text.subtitle,
    difficulty: 4,
    enemyBaseName: 'Schatten-Sauger',
    enemyBaseHp: 6500,
    firstWaveAt: 2,
    waveInterval: 14,
    spawnGap: 0.6,
    enemyScale: 1.8,
    scalingPerWave: 0.04,
    // Der Rudel-Boss erscheint, sobald der Schatten-Sauger unter 70 % fällt.
    boss,
    bossScale: CRAZED_BOSS_SCALE[dog],
    xpReward: 900,
    boneReward: 180,
    tagDrops: { gold: 1 },
    crazedDog: dog,
    theme: CRAZED_THEME,
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 2, 6),
        strassenkater: grow(wave, 0, 3, 3),
        taube: every(wave, 3, 3),
        brieftraeger: every(wave, 4, 2, 2),
      }),
  };
}

// ---------------------------------------------------------------- Kalender

export function weekdayOf(date: Date): Weekday {
  return date.getDay() as Weekday;
}

/** ISO-Kalenderwoche (1 bis 53) eines Datums in Ortszeit. */
export function isoWeek(date: Date): number {
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  // Donnerstag derselben Woche bestimmt das ISO-Jahr.
  day.setDate(day.getDate() + 3 - ((day.getDay() + 6) % 7));
  const firstThursday = new Date(day.getFullYear(), 0, 4);
  firstThursday.setDate(firstThursday.getDate() + 3 - ((firstThursday.getDay() + 6) % 7));
  return 1 + Math.round((day.getTime() - firstThursday.getTime()) / (7 * 24 * 3600 * 1000));
}

/** Rudel-Boss der Woche, in der `date` liegt; Samstag und Sonntag derselben ISO-Woche teilen sich den Boss. */
export function crazedDogOfWeek(date: Date): CrazedDogId {
  return CRAZED_ROTATION[isoWeek(date) % CRAZED_ROTATION.length];
}

/** Alle Kämpfe, die an einem Wochentag angeboten werden; am Mittwoch keine (Dojo-Boost). */
export function eventStagesFor(weekday: Weekday, date: Date): EventStageDef[] {
  switch (WEEKDAY_EVENTS[weekday]) {
    case 'boneHunt':
      return [...BONE_HUNT_STAGES];
    case 'tagTrial':
      return [...TAG_TRIAL_STAGES];
    case 'crazedBoss':
      return [crazedBossStage(crazedDogOfWeek(date))];
    case 'dojoBoost':
      return [];
  }
}

/** Knochen-Faktor des Dojos am angegebenen Wochentag. */
export function dojoBoneFactor(weekday: Weekday): number {
  return WEEKDAY_EVENTS[weekday] === 'dojoBoost' ? DOJO_BOOST_FACTOR : 1;
}

/** Name des Verrückten Hundes für Texte, z. B. „Schatten-Dackel". */
export function crazedDogName(dog: CrazedDogId): string {
  return DOGS[dog].name;
}
