import { BOSS, DOGS, ENEMIES, isUberRarity } from '../game/config';
import type { DogId, DogTagKind, EnemyId, FloorModifier, StageId, Trait, WorldNumber } from '../game/types';
import type { AlphaSkyline } from '../game/alphaBackdrops';

/**
 * Stage-Datenbank der Kampagne: 12 Welten mit je 5 Stages, die Welt-Schätze und ihre Boni.
 * Welten 1 bis 6 bilden die Erde, Welten 7 bis 12 die Alpha-Dimension (offen ab Alpha-Prestige 1).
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
  /** Silhouette im Mittelgrund der Parallaxe; die Alpha-Welten haben eigene Szenen (alphaBackdrops.ts). */
  skyline: 'trees' | 'city' | 'construction' | 'neon' | 'lab' | 'volcano' | 'moon' | AlphaSkyline;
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
  /** Kratzbaum-Turm: Sonderregel der Etage; fehlt bei allen anderen Kämpfen. */
  floorModifier?: FloorModifier;
  /** Elite-Gegner (Mini-Bosse), die zusätzlich am Ende von Welle n anrücken. */
  composeElites?: (wave: number) => EnemyId[];
  /** Sonderregeln der Stage. */
  modifiers?: ReadonlyArray<StageModifier>;
  /** Vorhut: schnelle Gegner, die schon wenige Sekunden nach Kampfbeginn losrennen; fehlt = keine. */
  vanguard?: VanguardDef;
}

/** Schnelle Vorhut-Gegner, die zu festen Zeitpunkten nach Kampfbeginn auftauchen. */
export interface VanguardDef {
  kinds: ReadonlyArray<EnemyId>;
  /** Sekunden nach Kampfbeginn, je Gegner einer (gleiche Länge wie kinds). */
  at: ReadonlyArray<number>;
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
  /** XP für den ersten Sieg; jeder weitere Sieg bringt REWARD_RULES.repeatXpShare davon. */
  xpReward: number;
  /** Goldene Knochen für den ersten 1★-Sieg; jeder weitere Sieg bringt REWARD_RULES.repeatBoneShare davon. */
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
 * Alpha-Dimension: 'crystals' = Pharao-Napf (mehr Alpha-Kristalle), 'statusResist' = Poseidon-Halsband (kürzeres
 * Einfrieren und Verlangsamen der Hunde), 'speed' = Himmelsflügel (Lauf- und Angriffstempo), 'critChance' = Quanten-Chip
 * (Krit-Chance für Krit-Hunde), 'slayer' = Unterwelt-Knochen (Schaden gegen Bosse und Katzen), 'hpAtk' = Urknall-Relikt.
 */
export type WorldBonusKind =
  | 'regen'
  | 'dogHp'
  | 'dogAtk'
  | 'treatCap'
  | 'cooldown'
  | 'critStatus'
  | 'crystals'
  | 'statusResist'
  | 'speed'
  | 'critChance'
  | 'slayer'
  | 'hpAtk';

/** Erste Welt der Alpha-Dimension. */
export const ALPHA_FIRST_WORLD: WorldNumber = 7;
/** Ab dieser Prestige-Stufe ist die Alpha-Dimension offen; sie bleibt es bei jeder weiteren Wiedergeburt. */
export const ALPHA_UNLOCK_PRESTIGE = 1;

/** Ob die Welt zur Alpha-Dimension gehört (Welten 7 bis 12). */
export function isAlphaWorld(world: WorldNumber): boolean {
  return world >= ALPHA_FIRST_WORLD;
}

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
  {
    id: 7,
    name: 'Antike Katzen-Pyramiden',
    subtitle: 'Glühender Wüstensand, Hieroglyphen und Grabkammern voller Mumien-Kater, die nicht liegen bleiben wollen.',
    bonus: 'crystals',
    bonusLabel: 'Pharao-Napf',
    color: '#f59f00',
  },
  {
    id: 8,
    name: 'Tiefsee-Katzen-Atlantis',
    subtitle: 'Versunkene Säulen, aufsteigende Luftblasen und die Tentakel der Kraken-Katze.',
    bonus: 'statusResist',
    bonusLabel: 'Poseidon-Halsband',
    color: '#1c7ed6',
  },
  {
    id: 9,
    name: 'Himmels-Wolkenreich',
    subtitle: 'Goldener Himmel, schwebende Tempel und ein Erzengel-Kater, der seine Armee immer wieder heilt.',
    bonus: 'speed',
    bonusLabel: 'Himmelsflügel',
    color: '#fcc419',
  },
  {
    id: 10,
    name: 'Cyber-Matrix-Kern',
    subtitle: 'Ein dunkles Neon-Gitter voller Datenströme, bewacht vom Omega-Mecha-Löwen.',
    bonus: 'critChance',
    bonusLabel: 'Quanten-Chip',
    color: '#37b24d',
  },
  {
    id: 11,
    name: 'Schatten-Unterwelt',
    subtitle: 'Violett-schwarze Geisterwelt im Fackelschein: das Revier des Dämonen-Luchses.',
    bonus: 'slayer',
    bonusLabel: 'Unterwelt-Knochen',
    color: '#9c36b5',
  },
  {
    id: 12,
    name: 'Alpha-Kosmos',
    subtitle: 'Ein galaktischer Sternennebel und der Thron der Ur-Katzen-Göttin Bastet-Omega.',
    bonus: 'hpAtk',
    bonusLabel: 'Urknall-Relikt',
    color: '#d6336c',
  },
];

/** Die sechs Welten der Erde (1 bis 6). */
export const EARTH_WORLDS: ReadonlyArray<WorldDef> = WORLDS.filter((world) => !isAlphaWorld(world.id));
/** Die sechs Welten der Alpha-Dimension (7 bis 12). */
export const ALPHA_WORLDS: ReadonlyArray<WorldDef> = WORLDS.filter((world) => isAlphaWorld(world.id));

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
/** Höchstwerte der Alpha-Welt-Boni (alle 5 Schätze in Gold). */
export const ALPHA_BONUS_MAX = {
  /** Welt 7, Pharao-Napf: mehr Alpha-Kristalle bei der nächsten Wiedergeburt. */
  crystals: 0.15,
  /** Welt 8, Poseidon-Halsband: kürzeres Einfrieren und Verlangsamen der eigenen Hunde. */
  statusResist: 0.3,
  /** Welt 9, Himmelsflügel: Lauf- und Angriffstempo aller Hunde. */
  speed: 0.12,
  /** Welt 10, Quanten-Chip: zusätzliche Krit-Chance für Hunde mit Krit. */
  critChance: 0.08,
  /** Welt 11, Unterwelt-Knochen: mehr Schaden gegen Bosse und Katzen. */
  slayer: 0.2,
  /** Welt 12, Urknall-Relikt: HP und Angriff aller Hunde. */
  hpAtk: 0.25,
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
    case 'crystals':
      return `${world.bonusLabel}: +${percent(ALPHA_BONUS_MAX.crystals * power)} Alpha-Kristalle bei der nächsten Wiedergeburt`;
    case 'statusResist':
      return `${world.bonusLabel}: −${percent(ALPHA_BONUS_MAX.statusResist * power)} Frost- & Bremsdauer auf eigenen Hunden`;
    case 'speed':
      return `${world.bonusLabel}: +${percent(ALPHA_BONUS_MAX.speed * power)} Lauf- & Angriffstempo aller Hunde`;
    case 'critChance':
      return `${world.bonusLabel}: +${percent(ALPHA_BONUS_MAX.critChance * power)} Krit-Chance für Hunde mit Krit`;
    case 'slayer':
      return `${world.bonusLabel}: +${percent(ALPHA_BONUS_MAX.slayer * power)} Schaden gegen Bosse & Katzen`;
    case 'hpAtk':
      return `${world.bonusLabel}: +${percent(ALPHA_BONUS_MAX.hpAtk * power)} HP & Angriff aller Hunde`;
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
  /** Multiplikator für die Alpha-Kristalle der nächsten Wiedergeburt (Pharao-Napf). */
  crystals: number;
  /** Multiplikator für Einfrier- und Bremsdauer, die die eigenen Hunde erleiden (kleiner = kürzer). */
  statusResist: number;
  /** Multiplikator für Lauf- und Angriffstempo der Hunde. */
  speed: number;
  /** Zusätzliche Krit-Chance (0 bis 1) für Hunde, die schon Krit haben. */
  critChance: number;
  /** Schadens-Multiplikator der Hunde gegen Bosse und Katzen. */
  slayer: number;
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
  crystals: 1,
  statusResist: 1,
  speed: 1,
  critChance: 0,
  slayer: 1,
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
      case 'crystals':
        bonuses.crystals += ALPHA_BONUS_MAX.crystals * power;
        break;
      case 'statusResist':
        bonuses.statusResist -= ALPHA_BONUS_MAX.statusResist * power;
        break;
      case 'speed':
        bonuses.speed += ALPHA_BONUS_MAX.speed * power;
        break;
      case 'critChance':
        bonuses.critChance += ALPHA_BONUS_MAX.critChance * power;
        break;
      case 'slayer':
        bonuses.slayer += ALPHA_BONUS_MAX.slayer * power;
        break;
      case 'hpAtk':
        bonuses.dogHp += ALPHA_BONUS_MAX.hpAtk * power;
        bonuses.dogAtk += ALPHA_BONUS_MAX.hpAtk * power;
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
  /** Multiplikator auf die Welt-Stärke (Magnification) für HP und Angriff aller Gegner, Bosse eingeschlossen. */
  enemyMultiplier: number;
  /** Faktor für Wellen-Abstand und Spawn-Lücken; 0,8 = Gegner rücken um 25 % schneller an. */
  spawnTempo: number;
  /** Goldene Knochen beim ersten Sieg einer Stage auf dieser Stufe (1★: die Stage-Belohnung). */
  firstClearBones: number;
  /** Hundemarken beim ersten Sieg einer Stage auf dieser Stufe. */
  firstClearTags: Partial<Record<DogTagKind, number>>;
  /** Kennfarbe für Umschalter und Stage-Knoten. */
  color: string;
}

export const STAR_LEVEL_INFO: Record<StarLevel, StarLevelDef> = {
  1: { enemyMultiplier: 1, spawnTempo: 1, firstClearBones: 0, firstClearTags: {}, color: '#ffffff' },
  2: { enemyMultiplier: 1.8, spawnTempo: 0.8, firstClearBones: 60, firstClearTags: { silver: 2, gold: 1 }, color: '#ffd43b' },
  3: { enemyMultiplier: 2.8, spawnTempo: 0.8, firstClearBones: 100, firstClearTags: { rainbow: 1 }, color: '#e599f7' },
};

/**
 * Zusätzliche Hundemarken für den ersten Sieg einer Alpha-Stage (Welten 7 bis 12) je Sterne-Stufe:
 * Gold- und Regenbogen-Marken für die True Forms ab Level 35.
 */
export const ALPHA_FIRST_CLEAR_TAGS: Record<StarLevel, Partial<Record<DogTagKind, number>>> = {
  1: { gold: 1 },
  2: { gold: 2, rainbow: 1 },
  3: { gold: 2, rainbow: 2 },
};

/** Alle Hundemarken für den ersten Sieg einer Stage auf einer Sterne-Stufe (Sterne-Stufe plus Alpha-Zuschlag). */
export function stageFirstClearTags(stage: Pick<StageDef, 'world'>, star: StarLevel): Partial<Record<DogTagKind, number>> {
  const tags: Partial<Record<DogTagKind, number>> = { ...STAR_LEVEL_INFO[star].firstClearTags };
  if (!isAlphaWorld(stage.world)) return tags;
  for (const [kind, count] of Object.entries(ALPHA_FIRST_CLEAR_TAGS[star]) as Array<[DogTagKind, number]>) {
    tags[kind] = (tags[kind] ?? 0) + count;
  }
  return tags;
}

/** Belohnungsregeln der Kampagne: Wiederholungen und Niederlagen bringen nur einen Teil. */
export const REWARD_RULES = {
  /** Anteil der Stage-XP für jeden weiteren Sieg einer schon geschafften Stage. */
  repeatXpShare: 0.5,
  /** Anteil der Stage-Knochen für jeden weiteren Sieg. */
  repeatBoneShare: 0.3,
  /** Trostpreis bei einer Niederlage: dieser Anteil der Wiederholungs-XP, mal verursachtem Basis-Schaden. */
  lossXpShare: 0.3,
} as const;

/**
 * Stärke-Multiplikator (Magnification) je Welt für HP und Angriff aller Gegner auf 1★:
 * Stage 1 der Welt bekommt den ersten Wert, Stage 5 den zweiten, dazwischen linear.
 */
export const WORLD_MAGNIFICATION: Record<WorldNumber, readonly [number, number]> = {
  1: [1, 1.5],
  2: [1.7, 2.5],
  3: [2.8, 4],
  4: [4.5, 6.5],
  5: [7, 10],
  6: [11, 16],
  7: [18, 22],
  8: [24, 29],
  9: [31, 37],
  10: [40, 48],
  11: [52, 62],
  12: [68, 85],
};

/** Magnification einer Stage auf 1★ (1 = 100 %). */
export function stageMagnification(stage: Pick<StageDef, 'world' | 'number'>): number {
  const [from, to] = WORLD_MAGNIFICATION[stage.world];
  return from + ((to - from) * (stage.number - 1)) / 4;
}

/** Magnification einer Stage in der gewählten Sterne-Stufe. */
export function starMagnification(stage: StageDef, star: StarLevel): number {
  return stage.enemyScale * STAR_LEVEL_INFO[star].enemyMultiplier;
}

/** Ab dieser Stage (1-basiert über alle Welten) schickt jede Kampagnen-Stage eine Vorhut. */
export const VANGUARD_FROM_STAGE = 3;

/** Sekunden nach Kampfbeginn, zu denen die Vorhut-Gegner losrennen (zwischen 2 und 4 s). */
const VANGUARD_TIMES: ReadonlyArray<number> = [2, 2.7, 3.4, 4];

/** Schnellster normaler Gegner einer Stage (ohne Bosse); für Vorhut und Eskorte. */
export function fastestStageEnemy(stage: ArenaDef): EnemyId | null {
  const pool = stageEnemies(stage).filter((kind) => !ENEMIES[kind].traits.includes('BOSS'));
  if (pool.length === 0) return null;
  return [...pool].sort((a, b) => ENEMIES[b].speed - ENEMIES[a].speed)[0];
}

/**
 * Vorhut ab Stage 3: Die schnellsten Gegner der Stage rennen schon nach 2 bis 4 Sekunden los.
 * Welt 1 schickt zwei, ab Welt 2 drei, ab Welt 4 vier. Wer zuerst nur den Fressnapf levelt, verliert Hütten-HP.
 */
export function stageVanguard(stage: StageDef): VanguardDef | undefined {
  if (STAGE_IDS.indexOf(stage.id) + 1 < VANGUARD_FROM_STAGE) return undefined;
  const kind = fastestStageEnemy(stage) ?? 'strassenkater';
  const count = stage.world >= 4 ? 4 : stage.world >= 2 ? 3 : 2;
  const at = VANGUARD_TIMES.slice(0, count);
  return { kinds: at.map(() => kind), at };
}

/** „★★☆"-Darstellung einer Stufe. */
export function starLabel(star: StarLevel): string {
  return '★'.repeat(star) + '☆'.repeat(3 - star);
}

/**
 * Kampf-Version einer Stage in der gewählten Sterne-Stufe: Alle Gegner bekommen die Magnification
 * der Welt (mal Sterne-Multiplikator) auf HP und Angriff, Bosse zusätzlich ihren eigenen Boss-Faktor.
 * Ab 2★ rücken die Wellen um 25 % schneller an; ab Stage 3 läuft eine Vorhut voraus.
 */
export function starStage(stage: StageDef, star: StarLevel): StageDef {
  const magnification = starMagnification(stage, star);
  const tempo = STAR_LEVEL_INFO[star].spawnTempo;
  return {
    ...stage,
    enemyScale: magnification,
    bossScale: stage.bossScale * magnification,
    waveInterval: stage.waveInterval * tempo,
    spawnGap: stage.spawnGap * tempo,
    vanguard: stageVanguard(stage),
  };
}

// ---------------------------------------------------------------- Radar-Warnungen

export type RadarWarningId = 'area' | 'toxic' | 'metal' | 'omni' | 'pushback' | 'revive' | 'healAura' | 'suddenDeath';

export const RADAR_WARNINGS: Record<RadarWarningId, { label: string; description: string }> = {
  area: { label: '⚠️ Flächenschaden', description: 'Trifft alle Hunde in Reichweite gleichzeitig. Billige Blocker fallen reihenweise.' },
  toxic: { label: '⚠️ Prozent-Schaden', description: 'Gift kostet bei jedem Treffer 15 bis 20 % der maximalen HP, egal wie stark der Hund ist.' },
  metal: { label: '⚠️ Metall-Panzerung', description: 'Ohne Krit kommt nur 1 Schaden durch. Krit-Hunde mitnehmen!' },
  omni: { label: '⚠️ Fern-Druckwelle', description: 'Trifft auch Fernkämpfer weit hinter der eigentlichen Reichweite.' },
  pushback: { label: '⚠️ Rückstoß', description: 'Stößt getroffene Hunde Richtung Hundehütte zurück.' },
  revive: { label: '⚠️ Wiederauferstehung', description: 'Mumien-Kater stehen nach 2,5 s mit halben HP noch einmal auf.' },
  healAura: { label: '⚠️ Heil-Aura', description: 'Heilt alle 5 s alle Katzen in der Nähe. Den Heiler zuerst ausschalten!' },
  suddenDeath: { label: '💀 Sensenmann ab 3:00', description: 'Nach 3 Minuten erscheint der unbesiegbare Sensenmann-Kater und beendet den Kampf.' },
};

/** Ob die Stage Elite-Katzen schickt; die stoßen getroffene Hunde zurück. */
function hasEliteCats(stage: ArenaDef): boolean {
  const elites = stage.composeElites;
  if (!elites) return false;
  for (let wave = 1; wave <= RADAR_WAVES; wave++) {
    if (elites(wave).some((kind) => ENEMIES[kind].traits.includes('FELINE'))) return true;
  }
  return false;
}

/** Gefahren-Hinweise fürs Gegner-Radar: was die Gegner dieser Stage können. */
export function stageWarnings(stage: ArenaDef, suddenDeath: boolean): RadarWarningId[] {
  const kinds = stageEnemies(stage);
  const has = (test: (kind: EnemyId) => boolean) => kinds.some(test);
  const ability = (kind: EnemyId, type: string) => ENEMIES[kind].abilities.some((entry) => entry.type === type);
  const warnings: RadarWarningId[] = [];
  if (has((kind) => ENEMIES[kind].areaAttack)) warnings.push('area');
  if (has((kind) => ability(kind, 'TOXIC'))) warnings.push('toxic');
  if (has((kind) => ENEMIES[kind].traits.includes('ARMORED'))) warnings.push('metal');
  if (has((kind) => ability(kind, 'OMNI_STRIKE'))) warnings.push('omni');
  if (has((kind) => ability(kind, 'PUSHBACK')) || hasEliteCats(stage)) warnings.push('pushback');
  if (has((kind) => ability(kind, 'REVIVE'))) warnings.push('revive');
  if (has((kind) => ability(kind, 'HEAL_AURA'))) warnings.push('healAura');
  if (suddenDeath) warnings.push('suddenDeath');
  return warnings;
}

// ---------------------------------------------------------------- Wellen-Baukasten

/** Reihenfolge, in der die Gegner einer Welle anrücken: schnelle Nahkämpfer vorn, Fernkämpfer hinten. */
const SPAWN_ORDER: ReadonlyArray<EnemyId> = [
  'wollmaus',
  'strassenkater',
  'cyberkater',
  'ninjakater',
  'samurailuchs',
  'mumienkater',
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

/** Welt 7: Wüstensonne über Sanddünen und Pyramiden. */
export const PYRAMIDS: StageTheme = {
  skyTop: '#f08c00',
  skyBottom: '#ffe8a3',
  hills: '#e8b04b',
  grass: '#d4a24c',
  dirt: '#c08a3e',
  dirtSpots: '#a5732c',
  skyline: 'pyramids',
  time: 'day',
};

/** Welt 8: tiefblaues Wasser über versunkenen Ruinen. */
export const ATLANTIS: StageTheme = {
  skyTop: '#021b3a',
  skyBottom: '#1c7ed6',
  hills: '#0b4f6c',
  grass: '#12b886',
  dirt: '#3b5b6b',
  dirtSpots: '#2b4756',
  skyline: 'atlantis',
  time: 'night',
};

/** Welt 9: goldener Himmel über weißen Wolken. */
export const HEAVEN: StageTheme = {
  skyTop: '#ffd43b',
  skyBottom: '#fff9db',
  hills: '#ffffff',
  grass: '#ffec99',
  dirt: '#f1e4c3',
  dirtSpots: '#e3cf9e',
  skyline: 'heaven',
  time: 'day',
};

/** Welt 10: schwarzes Datengitter mit grünem Neon. */
export const MATRIX: StageTheme = {
  skyTop: '#000000',
  skyBottom: '#0b3d0b',
  hills: '#0a2a12',
  grass: '#2f9e44',
  dirt: '#1a1f1c',
  dirtSpots: '#40c057',
  skyline: 'matrix',
  time: 'night',
};

/** Welt 11: violett-schwarze Geisterwelt mit Fackelglut. */
export const UNDERWORLD: StageTheme = {
  skyTop: '#120018',
  skyBottom: '#5f1e7a',
  hills: '#2a0f3a',
  grass: '#3b1f4f',
  dirt: '#2b1a33',
  dirtSpots: '#e8590c',
  skyline: 'underworld',
  time: 'night',
};

/** Welt 12: galaktischer Sternennebel. */
export const COSMOS: StageTheme = {
  skyTop: '#05001a',
  skyBottom: '#862e9c',
  hills: '#2b2a4c',
  grass: '#5f3dc4',
  dirt: '#3b2f5c',
  dirtSpots: '#e599f7',
  skyline: 'cosmos',
  time: 'night',
};

// ---------------------------------------------------------------- Die 60 Stages

/** Stage-Entwürfe ohne Gegner-Stärke; die kommt aus WORLD_MAGNIFICATION. */
const STAGE_BLUEPRINTS: ReadonlyArray<Omit<StageDef, 'enemyScale'>> = [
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
    scalingPerWave: 0.03,
    boss: null,
    bossScale: 1,
    xpReward: 90,
    boneReward: 25,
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
    scalingPerWave: 0.03,
    boss: null,
    bossScale: 1,
    xpReward: 130,
    boneReward: 26,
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
    scalingPerWave: 0.035,
    boss: null,
    bossScale: 1,
    xpReward: 180,
    boneReward: 27,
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
    scalingPerWave: 0.035,
    boss: null,
    bossScale: 1,
    xpReward: 230,
    boneReward: 28,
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
    scalingPerWave: 0.04,
    boss: 'oberkater',
    bossScale: 1.3,
    xpReward: 300,
    boneReward: 28,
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
    scalingPerWave: 0.04,
    boss: null,
    bossScale: 1,
    xpReward: 360,
    boneReward: 29,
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
    scalingPerWave: 0.04,
    boss: null,
    bossScale: 1,
    xpReward: 420,
    boneReward: 30,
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
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 480,
    boneReward: 31,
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
    scalingPerWave: 0.045,
    boss: 'drspritze',
    bossScale: 2.3,
    xpReward: 540,
    boneReward: 32,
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
    scalingPerWave: 0.045,
    boss: 'drspritze',
    extraBosses: ['oberkater'],
    bossScale: 1.45,
    xpReward: 660,
    boneReward: 33,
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
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 780,
    boneReward: 34,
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
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 900,
    boneReward: 34,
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
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 1020,
    boneReward: 35,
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
    scalingPerWave: 0.045,
    boss: 'drspritze',
    bossScale: 2.5,
    xpReward: 1200,
    boneReward: 36,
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
    scalingPerWave: 0.045,
    boss: 'imperator',
    bossScale: 2.4,
    xpReward: 1500,
    boneReward: 37,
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
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 1680,
    boneReward: 38,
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
    scalingPerWave: 0.045,
    boss: null,
    bossTriggers: [{ below: 0.5, kind: 'alchemist' }],
    bossScale: 1.6,
    xpReward: 1800,
    boneReward: 39,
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
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 1920,
    boneReward: 40,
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
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 2040,
    boneReward: 41,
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
    scalingPerWave: 0.045,
    boss: null,
    bossTriggers: [
      { below: 0.7, kind: 'alchemist', title: 'Dr. Meowenstein' },
      { below: 0.4, kind: 'cyberkater', title: 'Cyber-Kater-Alpha', elite: true },
    ],
    bossScale: 1.7,
    xpReward: 2280,
    boneReward: 41,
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
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 2520,
    boneReward: 42,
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
    scalingPerWave: 0.045,
    boss: null,
    bossTriggers: [{ below: 0.5, kind: 'zeppelin' }],
    bossScale: 2,
    xpReward: 2700,
    boneReward: 43,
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
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 2880,
    boneReward: 44,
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
    scalingPerWave: 0.045,
    boss: null,
    bossTriggers: [{ below: 0.5, kind: 'alchemist' }],
    bossScale: 1.8,
    xpReward: 3060,
    boneReward: 45,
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
    scalingPerWave: 0.045,
    boss: null,
    bossTriggers: [
      { below: 0.8, kind: 'imperator', title: 'Vulkan-Imperator' },
      { below: 0.5, kind: 'zeppelin' },
      { below: 0.5, kind: 'zeppelin' },
    ],
    bossScale: 2.2,
    xpReward: 3360,
    boneReward: 46,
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
    scalingPerWave: 0.045,
    boss: null,
    bossTriggers: [{ below: 0.2, kind: 'zeppelin' }],
    bossScale: 2,
    xpReward: 3600,
    boneReward: 47,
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
    scalingPerWave: 0.03,
    boss: null,
    bossScale: 1,
    xpReward: 3840,
    boneReward: 47,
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
    xpReward: 4140,
    boneReward: 48,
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
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 4440,
    boneReward: 49,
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
    scalingPerWave: 0.045,
    boss: null,
    bossTriggers: [{ below: 0.8, kind: 'sphinxgott' }],
    bossScale: 2.2,
    xpReward: 4800,
    boneReward: 50,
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

  // ======================================================== Welt 7: Antike Katzen-Pyramiden (Alpha-Dimension)
  {
    id: 'w7-1',
    world: 7,
    number: 1,
    name: 'Wüstentor',
    subtitle: 'Die ersten Mumien-Kater schlurfen aus dem Sand. Wer sie umhaut, sieht sie gleich noch einmal.',
    difficulty: 5,
    enemyBaseName: 'Sandstein-Sauger',
    enemyBaseHp: 30000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 5100,
    boneReward: 52,
    treasure: { name: 'Skarabäus-Amulett', icon: '🪲', description: 'Krabbelt nachts heimlich in die Futterschüssel.' },
    theme: PYRAMIDS,
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        strassenkater: wave % 2 === 1 ? grow(wave, 1, 5, 3) : 0,
        mumienkater: grow(wave, 1, 4, 3),
      }),
  },
  {
    id: 'w7-2',
    world: 7,
    number: 2,
    name: 'Sandsturm-Allee',
    subtitle: 'Der Sandsturm treibt die Wellen doppelt so schnell heran, Ninja-Kater springen aus den Dünen.',
    difficulty: 5,
    enemyBaseName: 'Dünen-Sauger',
    enemyBaseHp: 31000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    scalingPerWave: 0.03,
    boss: null,
    bossScale: 1,
    xpReward: 5400,
    boneReward: 53,
    treasure: { name: 'Sanduhr des Ra', icon: '⏳', description: 'Läuft nur, wenn niemand hinschaut.' },
    theme: { ...PYRAMIDS, skyTop: '#d9480f', skyBottom: '#ffc078' },
    modifiers: ['FAST_ENEMY_SPAWN'],
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 1, 4, 3),
        ninjakater: grow(wave, 1, 4, 3),
        mumienkater: wave % 2 === 0 ? grow(wave, 1, 6, 2) : 0,
        taube: every(wave, 3, 2),
      }),
  },
  {
    id: 'w7-3',
    world: 7,
    number: 3,
    name: 'Hieroglyphen-Halle',
    subtitle: 'Bei 60 % Basis-HP erhebt sich die Hohepriester-Mumie als Elite-Gegner aus ihrem Sarkophag.',
    difficulty: 5,
    enemyBaseName: 'Tempel-Sauger',
    enemyBaseHp: 32000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    scalingPerWave: 0.045,
    boss: null,
    bossTriggers: [{ below: 0.6, kind: 'mumienkater', title: 'Hohepriester-Mumie', elite: true }],
    bossScale: 1.6,
    xpReward: 5700,
    boneReward: 54,
    treasure: { name: 'Papyrus-Rolle', icon: '📜', description: 'Ein uraltes Rezept für Thunfisch-Pastete.' },
    theme: { ...PYRAMIDS, skyTop: '#e67700', hills: '#c99a3c' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        mumienkater: grow(wave, 1, 4, 3),
        blechtonne: every(wave, 4, 4),
        brieftraeger: every(wave, 3, 3),
      }),
  },
  {
    id: 'w7-4',
    world: 7,
    number: 4,
    name: 'Labyrinth der Sphinx',
    subtitle: 'Die Sphinx lässt keine Ultra-Seltenen ein. Jede dritte Welle endet mit einer Elite-Mumie.',
    difficulty: 5,
    enemyBaseName: 'Sphinx-Sauger',
    enemyBaseHp: 33000,
    firstWaveAt: 2,
    waveInterval: 14,
    spawnGap: 0.55,
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 6000,
    boneReward: 55,
    treasure: { name: 'Goldene Katzenstatue', icon: '🐈', description: 'Blinzelt, sobald man ihr den Rücken zudreht.' },
    theme: { ...PYRAMIDS, skyTop: '#a61e4d', skyBottom: '#ffd8a8' },
    modifiers: ['NO_UBER'],
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        samurailuchs: every(wave, 3, 2),
        mumienkater: grow(wave, 1, 5, 3),
        blechtonne: wave % 2 === 0 ? 1 : 0,
      }),
    composeElites: (wave) => (wave % 3 === 0 ? ['mumienkater'] : []),
  },
  {
    id: 'w7-5',
    world: 7,
    number: 5,
    name: 'Grabkammer des Pharao-Katers',
    subtitle: 'Der Pharao-Kater erwacht bei 80 % Basis-HP, bei 50 % kommt der Imperator-Kater dazu, bei 25 % steht ein zweiter Pharao auf.',
    difficulty: 5,
    enemyBaseName: 'Pharao-Sauger',
    enemyBaseHp: 34000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    scalingPerWave: 0.045,
    boss: null,
    bossTriggers: [
      { below: 0.8, kind: 'mumienkater', title: 'Pharao-Kater', elite: true },
      { below: 0.5, kind: 'imperator' },
      { below: 0.25, kind: 'mumienkater', title: 'Pharao-Kater (erwacht)', elite: true },
    ],
    bossScale: 2,
    xpReward: 6300,
    boneReward: 56,
    treasure: { name: 'Pharao-Napf', icon: '🏺', description: 'Aus purem Gold und angeblich nie leer.' },
    theme: { ...PYRAMIDS, skyTop: '#5c2b0a', skyBottom: '#f08c00', hills: '#8a5a22' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        mumienkater: grow(wave, 1, 4, 3),
        ninjakater: wave % 2 === 0 ? grow(wave, 1, 6, 2) : 0,
        samurailuchs: every(wave, 4, 4),
      }),
  },

  // ======================================================== Welt 8: Tiefsee-Katzen-Atlantis
  {
    id: 'w8-1',
    world: 8,
    number: 1,
    name: 'Versunkene Hafenmauer',
    subtitle: 'Zwischen den Säulen steigen Luftblasen auf, und Cyber-Kater schwimmen in Schwärmen heran.',
    difficulty: 5,
    enemyBaseName: 'Taucher-Sauger',
    enemyBaseHp: 35000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 6600,
    boneReward: 57,
    treasure: { name: 'Perlmutt-Muschel', icon: '🐚', description: 'Wer hineinhört, hört ein fernes Schnurren.' },
    theme: ATLANTIS,
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        cyberkater: grow(wave, 1, 4, 3),
        mumienkater: every(wave, 3, 2),
        saugroboter: wave % 2 === 0 ? 1 : 0,
      }),
  },
  {
    id: 'w8-2',
    world: 8,
    number: 2,
    name: 'Korallen-Labyrinth',
    subtitle: 'Nur 10 Hunde passen durch die engen Korallengänge, und Samurai-Luchse lauern hinter jeder Biegung.',
    difficulty: 5,
    enemyBaseName: 'Korallen-Sauger',
    enemyBaseHp: 36000,
    firstWaveAt: 2,
    waveInterval: 14,
    spawnGap: 0.55,
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 6900,
    boneReward: 58,
    treasure: { name: 'Krabben-Krone', icon: '🦀', description: 'Zwickt jeden, der sie aufsetzen will.' },
    theme: { ...ATLANTIS, skyBottom: '#0c8599', grass: '#e64980' },
    modifiers: ['MAX_DEPLOY_10'],
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        ninjakater: wave % 2 === 1 ? grow(wave, 1, 5, 3) : 0,
        samurailuchs: every(wave, 3, 2),
        mumienkater: wave % 2 === 0 ? grow(wave, 1, 6, 2) : 0,
      }),
  },
  {
    id: 'w8-3',
    world: 8,
    number: 3,
    name: 'Tempel des Dreizacks',
    subtitle: 'Bei 50 % Basis-HP schießen Tentakel aus dem Tempelboden: Die Kraken-Katze greift zum ersten Mal an.',
    difficulty: 5,
    enemyBaseName: 'Dreizack-Sauger',
    enemyBaseHp: 37000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    scalingPerWave: 0.045,
    boss: null,
    bossTriggers: [{ below: 0.5, kind: 'krakenkatze' }],
    bossScale: 1.6,
    xpReward: 7200,
    boneReward: 59,
    treasure: { name: 'Dreizack-Spitze', icon: '🔱', description: 'Taugt hervorragend als Rückenkratzer.' },
    theme: { ...ATLANTIS, skyTop: '#03263f', hills: '#155e75' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        cyberkater: wave % 2 === 1 ? grow(wave, 1, 5, 3) : 0,
        mumienkater: grow(wave, 1, 5, 2),
        laserdrohne: every(wave, 3, 3),
      }),
  },
  {
    id: 'w8-4',
    world: 8,
    number: 4,
    name: 'Strudel-Graben',
    subtitle: 'Ein Strudel zieht die Wellen doppelt so schnell heran. Jede zweite Welle bringt einen Elite-Gegner.',
    difficulty: 5,
    enemyBaseName: 'Strudel-Sauger',
    enemyBaseHp: 38000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    scalingPerWave: 0.03,
    boss: null,
    bossScale: 1,
    xpReward: 7500,
    boneReward: 60,
    treasure: { name: 'Tiefsee-Laterne', icon: '🏮', description: 'Lockt kleine Fische und große Hunde an.' },
    theme: { ...ATLANTIS, skyTop: '#000814', skyBottom: '#1864ab' },
    modifiers: ['FAST_ENEMY_SPAWN'],
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 1, 4, 3),
        cyberkater: grow(wave, 1, 4, 3),
        laserdrohne: wave % 2 === 0 ? 1 : 0,
      }),
    composeElites: (wave) => {
      if (wave % 2 !== 0) return [];
      const elites: EnemyId[] = ['mumienkater', 'cyberkater', 'samurailuchs'];
      return [elites[(wave / 2 - 1) % elites.length]];
    },
  },
  {
    id: 'w8-5',
    world: 8,
    number: 5,
    name: 'Thron der Kraken-Katze',
    subtitle: 'Die Kraken-Katze erscheint bei 80 % Basis-HP und schlägt alle 4 s mit ihrer Dreifach-Kombo zu. Bei 40 % folgt eine Elite-Mumie.',
    difficulty: 5,
    enemyBaseName: 'Atlantis-Sauger',
    enemyBaseHp: 39000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    scalingPerWave: 0.045,
    boss: null,
    bossTriggers: [
      { below: 0.8, kind: 'krakenkatze' },
      { below: 0.4, kind: 'mumienkater', elite: true },
    ],
    bossScale: 2,
    xpReward: 7800,
    boneReward: 61,
    treasure: { name: 'Poseidon-Halsband', icon: '📿', description: 'Hält jeden Hund trocken, sogar in der Badewanne.' },
    theme: { ...ATLANTIS, skyTop: '#010b1a', skyBottom: '#0b7285', dirtSpots: '#20c997' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        cyberkater: wave % 2 === 1 ? grow(wave, 1, 6, 2) : 0,
        mumienkater: grow(wave, 1, 5, 3),
        samurailuchs: every(wave, 4, 4),
      }),
  },

  // ======================================================== Welt 9: Himmels-Wolkenreich
  {
    id: 'w9-1',
    world: 9,
    number: 1,
    name: 'Wolkentreppe',
    subtitle: 'Über den Wolken kommen fast nur Flieger: Tauben und Laser-Drohnen in dichten Schwärmen.',
    difficulty: 5,
    enemyBaseName: 'Wolken-Sauger',
    enemyBaseHp: 40000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 8100,
    boneReward: 62,
    treasure: { name: 'Wolkenkissen', icon: '☁️', description: 'Das weichste Hundebett diesseits des Regenbogens.' },
    theme: HEAVEN,
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        taube: grow(wave, 1, 4, 3),
        laserdrohne: grow(wave, 1, 5, 3),
        cyberkater: every(wave, 3, 2),
      }),
  },
  {
    id: 'w9-2',
    world: 9,
    number: 2,
    name: 'Regenbogenbrücke',
    subtitle: 'Auf der Brücke sind Ultra-Seltene nicht erlaubt. Mumien und Ninja-Kater wechseln sich ab.',
    difficulty: 5,
    enemyBaseName: 'Regenbogen-Sauger',
    enemyBaseHp: 41000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 8400,
    boneReward: 63,
    treasure: { name: 'Regenbogen-Splitter', icon: '🌈', description: 'Schmeckt nach allen Farben gleichzeitig.' },
    theme: { ...HEAVEN, skyTop: '#74c0fc', skyBottom: '#fcc2d7' },
    modifiers: ['NO_UBER'],
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        ninjakater: wave % 2 === 1 ? grow(wave, 1, 5, 3) : 0,
        mumienkater: wave % 2 === 0 ? grow(wave, 1, 5, 3) : 0,
        taube: every(wave, 3, 3),
      }),
  },
  {
    id: 'w9-3',
    world: 9,
    number: 3,
    name: 'Schwebender Tempel',
    subtitle: 'Bei 50 % Basis-HP schwebt der Seraph-Erzengel-Kater herab und heilt alle 5 s seine Armee.',
    difficulty: 5,
    enemyBaseName: 'Tempel-Sauger',
    enemyBaseHp: 42000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    scalingPerWave: 0.045,
    boss: null,
    bossTriggers: [{ below: 0.5, kind: 'seraphkater' }],
    bossScale: 1.6,
    xpReward: 8700,
    boneReward: 64,
    treasure: { name: 'Sternenstaub-Krug', icon: '💫', description: 'Wer daraus trinkt, bellt eine Woche lang in Reimen.' },
    theme: { ...HEAVEN, skyTop: '#fab005', hills: '#fff3bf' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        taube: wave % 2 === 1 ? grow(wave, 1, 5, 3) : 0,
        samurailuchs: every(wave, 3, 3),
        mumienkater: grow(wave, 1, 6, 2),
      }),
  },
  {
    id: 'w9-4',
    world: 9,
    number: 4,
    name: 'Donnerwolken-Bastion',
    subtitle: 'Gewitter treibt die Wellen doppelt so schnell heran. Jede zweite Welle bringt einen fliegenden Elite-Gegner.',
    difficulty: 5,
    enemyBaseName: 'Gewitter-Sauger',
    enemyBaseHp: 43000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    scalingPerWave: 0.03,
    boss: null,
    bossScale: 1,
    xpReward: 9000,
    boneReward: 65,
    treasure: { name: 'Blitz-Glocke', icon: '🔔', description: 'Läutet einen Herzschlag vor jedem Donner.' },
    theme: { ...HEAVEN, skyTop: '#495057', skyBottom: '#ffe066', hills: '#dee2e6' },
    modifiers: ['FAST_ENEMY_SPAWN'],
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 1, 4, 3),
        taube: grow(wave, 1, 4, 3),
        cyberkater: wave % 2 === 0 ? 1 : 0,
      }),
    composeElites: (wave) => {
      if (wave % 2 !== 0) return [];
      const elites: EnemyId[] = ['laserdrohne', 'taube'];
      return [elites[(wave / 2 - 1) % elites.length]];
    },
  },
  {
    id: 'w9-5',
    world: 9,
    number: 5,
    name: 'Hof des Seraph-Erzengel-Katers',
    subtitle: 'Der Seraph-Erzengel-Kater erscheint bei 80 % Basis-HP. Bei 40 % schwebt ein Katzen-Zeppelin aus den Wolken.',
    difficulty: 5,
    enemyBaseName: 'Himmelsthron-Sauger',
    enemyBaseHp: 44000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    scalingPerWave: 0.045,
    boss: null,
    bossTriggers: [
      { below: 0.8, kind: 'seraphkater' },
      { below: 0.4, kind: 'zeppelin' },
    ],
    bossScale: 2,
    xpReward: 9300,
    boneReward: 66,
    treasure: { name: 'Himmelsflügel', icon: '🕊️', description: 'Federleicht und trotzdem unzerreißbar.' },
    theme: { ...HEAVEN, skyTop: '#f59f00', skyBottom: '#fff4e6', dirtSpots: '#fcc419' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        taube: wave % 2 === 1 ? grow(wave, 1, 6, 2) : 0,
        laserdrohne: wave % 2 === 0 ? grow(wave, 1, 6, 2) : 0,
        mumienkater: grow(wave, 1, 5, 2),
        samurailuchs: every(wave, 4, 4),
      }),
  },

  // ======================================================== Welt 10: Cyber-Matrix-Kern
  {
    id: 'w10-1',
    world: 10,
    number: 1,
    name: 'Firewall',
    subtitle: 'Gepanzerte Blechtonnen und Cyber-Kater bewachen den Eingang ins Datengitter. Krit-Hunde mitnehmen!',
    difficulty: 5,
    enemyBaseName: 'Firewall-Sauger',
    enemyBaseHp: 45000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 9600,
    boneReward: 67,
    treasure: { name: 'Datenkristall', icon: '💠', description: 'Speichert genau ein Foto: den perfekten Ball.' },
    theme: MATRIX,
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        cyberkater: grow(wave, 1, 4, 3),
        blechtonne: every(wave, 2, 2),
        laserdrohne: every(wave, 3, 3),
      }),
  },
  {
    id: 'w10-2',
    world: 10,
    number: 2,
    name: 'Endlosschleife',
    subtitle: 'Die Schleife läuft heiß: Wellen kommen doppelt so schnell, Cyber-Kater werden ohne Pause neu geladen.',
    difficulty: 5,
    enemyBaseName: 'Schleifen-Sauger',
    enemyBaseHp: 46000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    scalingPerWave: 0.03,
    boss: null,
    bossScale: 1,
    xpReward: 9900,
    boneReward: 68,
    treasure: { name: 'Endlos-Kabel', icon: '🔌', description: 'Hat zwei Stecker und kein Ende.' },
    theme: { ...MATRIX, skyBottom: '#087f5b', dirtSpots: '#63e6be' },
    modifiers: ['FAST_ENEMY_SPAWN'],
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 1, 4, 3),
        cyberkater: grow(wave, 1, 3, 5),
        mumienkater: every(wave, 3, 3),
      }),
  },
  {
    id: 'w10-3',
    world: 10,
    number: 3,
    name: 'Prozessor-Arena',
    subtitle: 'Bei 50 % Basis-HP bootet der Omega-Mecha-Löwe: Ohne Krit kommt nur 1 Schaden durch.',
    difficulty: 5,
    enemyBaseName: 'Prozessor-Sauger',
    enemyBaseHp: 47000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    scalingPerWave: 0.045,
    boss: null,
    bossTriggers: [{ below: 0.5, kind: 'omegaloewe' }],
    bossScale: 1.6,
    xpReward: 10200,
    boneReward: 69,
    treasure: { name: 'Overclock-Lüfter', icon: '🌀', description: 'Dreht so schnell, dass er fast abhebt.' },
    theme: { ...MATRIX, skyTop: '#011627', hills: '#0b3d2e' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        cyberkater: wave % 2 === 1 ? grow(wave, 1, 5, 3) : 0,
        blechtonne: wave % 2 === 0 ? 1 : 0,
        laserdrohne: grow(wave, 1, 6, 2),
      }),
  },
  {
    id: 'w10-4',
    world: 10,
    number: 4,
    name: 'Viren-Quarantäne',
    subtitle: 'Nur 10 Hunde passen in die Quarantäne-Zone. Jede zweite Welle endet mit einem gepanzerten oder schnellen Elite-Gegner.',
    difficulty: 5,
    enemyBaseName: 'Quarantäne-Sauger',
    enemyBaseHp: 48000,
    firstWaveAt: 2,
    waveInterval: 14,
    spawnGap: 0.55,
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 10500,
    boneReward: 70,
    treasure: { name: 'Antivirus-Diskette', icon: '💾', description: 'Hilft gegen Viren, Würmer und Flöhe.' },
    theme: { ...MATRIX, skyBottom: '#2b8a3e', grass: '#51cf66' },
    modifiers: ['MAX_DEPLOY_10'],
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        cyberkater: wave % 2 === 1 ? grow(wave, 1, 6, 2) : 0,
        laserdrohne: wave % 2 === 0 ? grow(wave, 1, 6, 2) : 0,
      }),
    composeElites: (wave) => {
      if (wave % 2 !== 0) return [];
      const elites: EnemyId[] = ['blechtonne', 'cyberkater', 'samurailuchs'];
      return [elites[(wave / 2 - 1) % elites.length]];
    },
  },
  {
    id: 'w10-5',
    world: 10,
    number: 5,
    name: 'Kernreaktor des Omega-Löwen',
    subtitle: 'Der Omega-Mecha-Löwe erscheint bei 80 % Basis-HP und feuert Laser auf die Backline. Bei 40 % rollt eine Elite-Blechtonne an.',
    difficulty: 5,
    enemyBaseName: 'Matrix-Kern-Sauger',
    enemyBaseHp: 49000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    scalingPerWave: 0.045,
    boss: null,
    bossTriggers: [
      { below: 0.8, kind: 'omegaloewe' },
      { below: 0.4, kind: 'blechtonne', elite: true },
    ],
    bossScale: 2,
    xpReward: 10800,
    boneReward: 71,
    treasure: { name: 'Quanten-Chip', icon: '🧩', description: 'Ist gleichzeitig an und aus, je nachdem wer fragt.' },
    theme: { ...MATRIX, skyTop: '#000000', skyBottom: '#1b4332', dirtSpots: '#b2f2bb' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        cyberkater: grow(wave, 1, 5, 3),
        blechtonne: every(wave, 3, 3),
        laserdrohne: wave % 2 === 0 ? grow(wave, 1, 6, 2) : 0,
      }),
  },

  // ======================================================== Welt 11: Schatten-Unterwelt
  {
    id: 'w11-1',
    world: 11,
    number: 1,
    name: 'Fluss der Seelen',
    subtitle: 'Am Ufer des Geisterflusses stehen Mumien-Kater wieder auf, und Ninja-Kater schleichen im Nebel.',
    difficulty: 5,
    enemyBaseName: 'Fährmann-Sauger',
    enemyBaseHp: 50000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 11100,
    boneReward: 72,
    treasure: { name: 'Geisterkerze', icon: '🕯️', description: 'Brennt mit kalter, grüner Flamme.' },
    theme: UNDERWORLD,
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        mumienkater: grow(wave, 1, 4, 3),
        ninjakater: wave % 2 === 0 ? grow(wave, 1, 5, 3) : 0,
      }),
  },
  {
    id: 'w11-2',
    world: 11,
    number: 2,
    name: 'Fackel-Katakomben',
    subtitle: 'In den Katakomben sind Ultra-Seltene verboten. Samurai-Luchse lassen sich nicht zurückdrängen.',
    difficulty: 5,
    enemyBaseName: 'Katakomben-Sauger',
    enemyBaseHp: 51000,
    firstWaveAt: 2,
    waveInterval: 14,
    spawnGap: 0.55,
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 11400,
    boneReward: 73,
    treasure: { name: 'Knochen-Fackel', icon: '🔥', description: 'Riecht nach Grillabend, leider nur.' },
    theme: { ...UNDERWORLD, skyBottom: '#862e9c', dirtSpots: '#f76707' },
    modifiers: ['NO_UBER'],
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        samurailuchs: every(wave, 2, 2),
        mumienkater: grow(wave, 1, 5, 3),
        brieftraeger: every(wave, 3, 3),
      }),
  },
  {
    id: 'w11-3',
    world: 11,
    number: 3,
    name: 'Höllenpforte',
    subtitle: 'Bei 50 % Basis-HP bricht der Dämonen-Luchs durch das Tor: unverrückbar und mit 20 % Gift pro Treffer.',
    difficulty: 5,
    enemyBaseName: 'Pforten-Sauger',
    enemyBaseHp: 52000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    scalingPerWave: 0.045,
    boss: null,
    bossTriggers: [{ below: 0.5, kind: 'daemonenluchs' }],
    bossScale: 1.6,
    xpReward: 11700,
    boneReward: 74,
    treasure: { name: 'Kettenglied', icon: '⛓️', description: 'Das letzte Stück der Kette, die den Luchs hielt.' },
    theme: { ...UNDERWORLD, skyTop: '#1a0005', skyBottom: '#a61e4d' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        ninjakater: wave % 2 === 1 ? grow(wave, 1, 5, 3) : 0,
        mumienkater: grow(wave, 1, 5, 2),
        samurailuchs: every(wave, 3, 3),
      }),
  },
  {
    id: 'w11-4',
    world: 11,
    number: 4,
    name: 'Schattenmarkt',
    subtitle: 'Auf dem Schattenmarkt rücken die Wellen doppelt so schnell an. Jede zweite Welle bringt eine Elite-Katze mit Rückstoß.',
    difficulty: 5,
    enemyBaseName: 'Schwarzmarkt-Sauger',
    enemyBaseHp: 53000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    scalingPerWave: 0.03,
    boss: null,
    bossScale: 1,
    xpReward: 12000,
    boneReward: 75,
    treasure: { name: 'Schattenkugel', icon: '🔮', description: 'Zeigt immer nur, wo der Ball gerade nicht ist.' },
    theme: { ...UNDERWORLD, skyBottom: '#3b0764', hills: '#1c0a26' },
    modifiers: ['FAST_ENEMY_SPAWN'],
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 1, 4, 3),
        mumienkater: grow(wave, 1, 4, 3),
        ninjakater: wave % 2 === 0 ? 1 : 0,
      }),
    composeElites: (wave) => {
      if (wave % 2 !== 0) return [];
      const elites: EnemyId[] = ['samurailuchs', 'mumienkater', 'ninjakater'];
      return [elites[(wave / 2 - 1) % elites.length]];
    },
  },
  {
    id: 'w11-5',
    world: 11,
    number: 5,
    name: 'Abgrund des Dämonen-Luchses',
    subtitle: 'Der Dämonen-Luchs erscheint bei 80 % Basis-HP, der Alchemisten-Perser bei 50 %, eine Elite-Mumie bei 25 %.',
    difficulty: 5,
    enemyBaseName: 'Abgrund-Sauger',
    enemyBaseHp: 54000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    scalingPerWave: 0.045,
    boss: null,
    bossTriggers: [
      { below: 0.8, kind: 'daemonenluchs' },
      { below: 0.5, kind: 'alchemist' },
      { below: 0.25, kind: 'mumienkater', elite: true },
    ],
    bossScale: 2,
    xpReward: 12300,
    boneReward: 76,
    treasure: { name: 'Unterwelt-Knochen', icon: '💀', description: 'Glüht violett und knurrt leise zurück.' },
    theme: { ...UNDERWORLD, skyTop: '#000000', skyBottom: '#5f3dc4', dirtSpots: '#ff6b6b' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        mumienkater: grow(wave, 1, 5, 3),
        samurailuchs: every(wave, 3, 3),
        ninjakater: wave % 2 === 0 ? grow(wave, 1, 6, 2) : 0,
      }),
  },

  // ======================================================== Welt 12: Alpha-Kosmos & Thron der Ur-Göttin
  {
    id: 'w12-1',
    world: 12,
    number: 1,
    name: 'Sternennebel',
    subtitle: 'Im Nebel kämpfen Flieger, Cyber-Kater und Mumien Seite an Seite. Bei 30 % Basis-HP schwebt ein Seraph herab.',
    difficulty: 5,
    enemyBaseName: 'Nebel-Sauger',
    enemyBaseHp: 55000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    scalingPerWave: 0.045,
    boss: null,
    bossTriggers: [{ below: 0.3, kind: 'seraphkater' }],
    bossScale: 1.6,
    xpReward: 12600,
    boneReward: 77,
    treasure: { name: 'Nebel-Flasche', icon: '🧪', description: 'Ein Hauch Galaxie, luftdicht verkorkt.' },
    theme: COSMOS,
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        cyberkater: wave % 2 === 1 ? grow(wave, 1, 5, 3) : 0,
        mumienkater: grow(wave, 1, 5, 2),
        laserdrohne: every(wave, 2, 2),
      }),
  },
  {
    id: 'w12-2',
    world: 12,
    number: 2,
    name: 'Schwarzes Loch',
    subtitle: 'Das Schwarze Loch saugt die Wellen doppelt so schnell heran, und nur 10 Hunde entkommen seiner Anziehung.',
    difficulty: 5,
    enemyBaseName: 'Singularitäts-Sauger',
    enemyBaseHp: 56000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    scalingPerWave: 0.03,
    boss: null,
    bossScale: 1,
    xpReward: 12900,
    boneReward: 78,
    treasure: { name: 'Ereignishorizont', icon: '🕳️', description: 'Was hineinfällt, kommt als Quietschball zurück.' },
    theme: { ...COSMOS, skyBottom: '#212529', dirtSpots: '#7950f2' },
    modifiers: ['FAST_ENEMY_SPAWN', 'MAX_DEPLOY_10'],
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 1, 4, 3),
        cyberkater: grow(wave, 1, 4, 3),
        mumienkater: every(wave, 2, 2),
      }),
  },
  {
    id: 'w12-3',
    world: 12,
    number: 3,
    name: 'Pantheon der Ur-Katzen',
    subtitle: 'Die Wächter der Alpha-Dimension treten nacheinander an: bei 80, 60, 40 und 20 % Basis-HP.',
    difficulty: 5,
    enemyBaseName: 'Pantheon-Sauger',
    enemyBaseHp: 58000,
    firstWaveAt: 2,
    waveInterval: 14,
    spawnGap: 0.55,
    scalingPerWave: 0.04,
    boss: null,
    bossTriggers: [
      { below: 0.8, kind: 'krakenkatze' },
      { below: 0.6, kind: 'seraphkater' },
      { below: 0.4, kind: 'omegaloewe' },
      { below: 0.2, kind: 'daemonenluchs' },
    ],
    bossScale: 1.8,
    xpReward: 13200,
    boneReward: 79,
    treasure: { name: 'Götter-Glocke', icon: '🛎️', description: 'Ruft nicht den Kellner, sondern das Universum.' },
    theme: { ...COSMOS, skyTop: '#1a0b2e', skyBottom: '#c2255c' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        mumienkater: wave % 2 === 1 ? grow(wave, 1, 5, 3) : 0,
        ninjakater: wave % 2 === 0 ? grow(wave, 1, 6, 2) : 0,
        brieftraeger: every(wave, 4, 4),
      }),
  },
  {
    id: 'w12-4',
    world: 12,
    number: 4,
    name: 'Supernova-Wall',
    subtitle: 'Hinter dem Supernova-Wall sind Ultra-Seltene verboten. Jede zweite Welle schließt ein Elite-Gegner ab.',
    difficulty: 5,
    enemyBaseName: 'Supernova-Sauger',
    enemyBaseHp: 59000,
    firstWaveAt: 2,
    waveInterval: 14,
    spawnGap: 0.55,
    scalingPerWave: 0.045,
    boss: null,
    bossScale: 1,
    xpReward: 13500,
    boneReward: 80,
    treasure: { name: 'Supernova-Funke', icon: '💥', description: 'Klein, hell und ziemlich ungeduldig.' },
    theme: { ...COSMOS, skyBottom: '#e8590c', hills: '#3b1f4f' },
    modifiers: ['NO_UBER'],
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        cyberkater: wave % 2 === 1 ? grow(wave, 1, 6, 2) : 0,
        mumienkater: wave % 2 === 0 ? grow(wave, 1, 6, 2) : 0,
        laserdrohne: every(wave, 3, 3),
      }),
    composeElites: (wave) => {
      if (wave % 2 !== 0) return [];
      const elites: EnemyId[] = ['mumienkater', 'samurailuchs', 'cyberkater', 'blechtonne', 'laserdrohne'];
      return [elites[(wave / 2 - 1) % elites.length]];
    },
  },
  {
    id: 'w12-5',
    world: 12,
    number: 5,
    name: 'Thron der Ur-Göttin',
    subtitle:
      'Das große Finale: Bastet-Omega erscheint bei 80 % Basis-HP, schickt Druckwellen, heilt sich bei jedem Knockback und ruft bei 75, 50 und 25 % ihrer HP die Wächter der Alpha-Welten.',
    difficulty: 5,
    enemyBaseName: 'Ur-Thron-Sauger',
    enemyBaseHp: 60000,
    firstWaveAt: 2,
    waveInterval: 13,
    spawnGap: 0.5,
    scalingPerWave: 0.045,
    boss: null,
    bossTriggers: [{ below: 0.8, kind: 'bastetomega' }],
    bossScale: 2.4,
    xpReward: 13800,
    boneReward: 81,
    treasure: { name: 'Urknall-Relikt', icon: '🌌', description: 'Der allererste Knochen des Universums.' },
    theme: { ...COSMOS, skyTop: '#000000', skyBottom: '#9c36b5', dirtSpots: '#ffd43b' },
    compose: (wave) =>
      buildWave({
        wollmaus: grow(wave, 2, 3, 4),
        cyberkater: wave % 2 === 1 ? grow(wave, 1, 6, 2) : 0,
        mumienkater: grow(wave, 1, 5, 3),
        samurailuchs: every(wave, 3, 3),
        laserdrohne: wave % 2 === 0 ? grow(wave, 1, 6, 2) : 0,
      }),
  },
];

/** Alle gültigen Stage-IDs in Spielreihenfolge. */

/** Alle Kampagnen-Stages; ihre Gegner-Stärke (1★) ist die Magnification ihrer Welt und Position. */
export const STAGES: ReadonlyArray<StageDef> = STAGE_BLUEPRINTS.map((stage) => ({ ...stage, enemyScale: stageMagnification(stage) }));

export const STAGE_IDS: ReadonlyArray<StageId> = STAGES.map((stage) => stage.id);

/** Stage-IDs der Erde (Welten 1 bis 6) und der Alpha-Dimension (Welten 7 bis 12). */
export const EARTH_STAGE_IDS: ReadonlyArray<StageId> = STAGES.filter((stage) => !isAlphaWorld(stage.world)).map((stage) => stage.id);
export const ALPHA_STAGE_IDS: ReadonlyArray<StageId> = STAGES.filter((stage) => isAlphaWorld(stage.world)).map((stage) => stage.id);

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
