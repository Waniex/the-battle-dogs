import { CRIT_MULTIPLIER } from './combat';
import type {
  AttachmentId,
  CrazedBossId,
  CrazedDogId,
  DogDef,
  DogForm,
  DogId,
  DogTagKind,
  EnemyDef,
  EnemyId,
  Rarity,
  UnitDef,
  UnitKind,
} from './types';

export const WORLD = {
  width: 1200,
  height: 440,
  groundY: 352,
  dogBaseX: 95,
  enemyBaseX: 1105,
  baseHalfWidth: 48,
} as const;

/** Grundwert; Gegner-Basis, Wellen und Skalierung stehen pro Stage in stages.ts. */
export const DOG_BASE_HP = 1000;
export const START_TREATS = 100;

/** So viele Hunde passen höchstens ins Deck. */
export const DECK_SIZE = 5;

/** Fressnapf-Level 1 bis 8: Regeneration pro Sekunde und maximales Lager. */
export const BOWL_LEVELS: ReadonlyArray<{ regen: number; max: number }> = [
  { regen: 14, max: 500 },
  { regen: 18, max: 800 },
  { regen: 23, max: 1100 },
  { regen: 28, max: 1500 },
  { regen: 34, max: 1900 },
  { regen: 40, max: 2400 },
  { regen: 47, max: 3000 },
  { regen: 55, max: 4000 },
];

/** Kosten für das Upgrade von Level n auf n+1 (Index 0 = Level 1 -> 2). */
export const BOWL_UPGRADE_COSTS: ReadonlyArray<number> = [100, 180, 260, 340, 420, 500, 600];

export const DOGS: Record<DogId, DogDef> = {
  dackel: {
    id: 'dackel',
    name: 'Dackel',
    role: 'Blocker',
    rarity: 'starter',
    side: 'dog',
    cost: 50,
    cooldown: 2.5,
    maxHp: 110,
    damage: 12,
    attackRange: 34,
    areaAttack: false,
    speed: 72,
    attackInterval: 0.9,
    attackWindup: 0.3,
    knockbackCount: 3,
    radius: 22,
    shovesOnHit: false,
    knockbackPower: 1,
    projectile: 'none',
    traits: [],
    abilities: [],
  },
  mops: {
    id: 'mops',
    name: 'Mops-Tank',
    role: 'Frontlinie',
    rarity: 'starter',
    side: 'dog',
    cost: 150,
    cooldown: 6,
    maxHp: 560,
    damage: 6,
    attackRange: 30,
    areaAttack: false,
    speed: 32,
    attackInterval: 1.4,
    attackWindup: 0.5,
    knockbackCount: 2,
    radius: 20,
    shovesOnHit: false,
    knockbackPower: 1,
    projectile: 'none',
    traits: [],
    abilities: [{ type: 'RESISTANT', traits: ['FELINE'] }],
  },
  windhund: {
    id: 'windhund',
    name: 'Windhund',
    role: 'Katzenjäger',
    rarity: 'starter',
    side: 'dog',
    cost: 300,
    cooldown: 9,
    maxHp: 170,
    damage: 60,
    attackRange: 40,
    areaAttack: false,
    speed: 150,
    attackInterval: 0.8,
    attackWindup: 0.25,
    knockbackCount: 3,
    radius: 22,
    shovesOnHit: false,
    knockbackPower: 1,
    projectile: 'none',
    traits: [],
    abilities: [{ type: 'MASSIVE_DAMAGE', traits: ['FELINE'] }],
  },
  pudel: {
    id: 'pudel',
    name: 'Pudel-Diva',
    role: 'Fernkampf',
    rarity: 'starter',
    side: 'dog',
    cost: 600,
    cooldown: 12,
    maxHp: 160,
    damage: 48,
    attackRange: 190,
    areaAttack: false,
    speed: 46,
    attackInterval: 1.5,
    attackWindup: 0.5,
    knockbackCount: 3,
    radius: 20,
    shovesOnHit: false,
    knockbackPower: 1,
    projectile: 'sparkle',
    traits: [],
    abilities: [{ type: 'STRONG_AGAINST', traits: ['AIRBORNE'] }],
  },
  bernhardiner: {
    id: 'bernhardiner',
    name: 'Bernhardiner-Titan',
    role: 'Flächen-Tank',
    rarity: 'starter',
    side: 'dog',
    cost: 1200,
    cooldown: 25,
    maxHp: 1500,
    damage: 110,
    attackRange: 62,
    areaAttack: true,
    speed: 26,
    attackInterval: 2.2,
    attackWindup: 0.8,
    knockbackCount: 2,
    radius: 36,
    shovesOnHit: false,
    knockbackPower: 1.3,
    projectile: 'none',
    traits: [],
    abilities: [{ type: 'MASSIVE_DAMAGE', traits: ['BOSS'] }],
  },
  chihuahua: {
    id: 'chihuahua',
    name: 'Chihuahua-Ninja',
    role: 'Panzerbrecher',
    rarity: 'rare',
    side: 'dog',
    cost: 120,
    cooldown: 4,
    maxHp: 95,
    damage: 22,
    attackRange: 32,
    areaAttack: false,
    speed: 110,
    attackInterval: 0.6,
    attackWindup: 0.2,
    knockbackCount: 3,
    radius: 14,
    shovesOnHit: false,
    knockbackPower: 1,
    projectile: 'none',
    traits: [],
    abilities: [{ type: 'CRIT', chance: 0.25 }],
  },
  shiba: {
    id: 'shiba',
    name: 'Shiba-Samurai',
    role: 'Bremser',
    rarity: 'rare',
    side: 'dog',
    cost: 240,
    cooldown: 7,
    maxHp: 260,
    damage: 30,
    attackRange: 46,
    areaAttack: true,
    speed: 60,
    attackInterval: 1.2,
    attackWindup: 0.4,
    knockbackCount: 3,
    radius: 20,
    shovesOnHit: false,
    knockbackPower: 1,
    projectile: 'none',
    traits: [],
    abilities: [{ type: 'SLOW', chance: 0.4, traits: ['FELINE', 'NORMAL'] }],
  },
  dalmatiner: {
    id: 'dalmatiner',
    name: 'Dalmatiner-Feuerwehr',
    role: 'Wasserwerfer',
    rarity: 'super',
    side: 'dog',
    cost: 450,
    cooldown: 10,
    maxHp: 300,
    damage: 36,
    attackRange: 170,
    areaAttack: false,
    speed: 44,
    attackInterval: 1.4,
    attackWindup: 0.45,
    knockbackCount: 3,
    radius: 20,
    shovesOnHit: false,
    knockbackPower: 1,
    projectile: 'water',
    traits: [],
    abilities: [{ type: 'KNOCKBACK', chance: 0.5, traits: ['ARMORED', 'AIRBORNE'] }],
  },
  husky: {
    id: 'husky',
    name: 'Husky-Eismagier',
    role: 'Froster',
    rarity: 'super',
    side: 'dog',
    cost: 500,
    cooldown: 11,
    maxHp: 280,
    damage: 34,
    attackRange: 120,
    areaAttack: false,
    speed: 48,
    attackInterval: 1.5,
    attackWindup: 0.5,
    knockbackCount: 3,
    radius: 20,
    shovesOnHit: false,
    knockbackPower: 1,
    projectile: 'ice',
    traits: [],
    abilities: [{ type: 'FREEZE', chance: 0.4, traits: ['AIRBORNE', 'FELINE'] }],
  },
  cerberus: {
    id: 'cerberus',
    name: 'Cerberus-Welpe',
    role: 'Boss-Killer',
    rarity: 'ultra',
    side: 'dog',
    cost: 1500,
    cooldown: 30,
    maxHp: 1400,
    damage: 130,
    attackRange: 66,
    areaAttack: true,
    speed: 30,
    attackInterval: 2,
    attackWindup: 0.7,
    knockbackCount: 3,
    radius: 34,
    shovesOnHit: false,
    knockbackPower: 1.3,
    projectile: 'none',
    traits: [],
    abilities: [{ type: 'MASSIVE_DAMAGE', traits: ['BOSS', 'FELINE'] }, { type: 'WAVE_IMMUNE' }],
  },
  goldwachhund: {
    id: 'goldwachhund',
    name: 'Goldener Wachhund',
    role: 'Allround-Wächter',
    rarity: 'exclusive',
    side: 'dog',
    cost: 750,
    cooldown: 16,
    maxHp: 820,
    damage: 52,
    attackRange: 48,
    areaAttack: false,
    speed: 46,
    attackInterval: 1.2,
    attackWindup: 0.4,
    knockbackCount: 3,
    radius: 26,
    shovesOnHit: false,
    knockbackPower: 1,
    projectile: 'none',
    traits: [],
    abilities: [{ type: 'CRIT', chance: 0.2 }, { type: 'WAVE_IMMUNE' }],
  },
  // Verrückte Hunde aus den Wochenend-Events: günstig, extrem schnell, hohe Angriffsrate, wenig HP.
  crazed_dackel: {
    id: 'crazed_dackel',
    name: 'Verrückter Dackel',
    role: 'Schatten-Sprinter',
    rarity: 'crazed',
    side: 'dog',
    cost: 75,
    cooldown: 2,
    maxHp: 130,
    damage: 13,
    attackRange: 34,
    areaAttack: false,
    speed: 190,
    attackInterval: 0.35,
    attackWindup: 0.1,
    knockbackCount: 3,
    radius: 22,
    shovesOnHit: false,
    knockbackPower: 1,
    projectile: 'none',
    traits: [],
    abilities: [],
  },
  crazed_mops: {
    id: 'crazed_mops',
    name: 'Verrückter Mops',
    role: 'Schatten-Rammbock',
    rarity: 'crazed',
    side: 'dog',
    cost: 130,
    cooldown: 3.5,
    maxHp: 420,
    damage: 11,
    attackRange: 30,
    areaAttack: true,
    speed: 130,
    attackInterval: 0.45,
    attackWindup: 0.14,
    knockbackCount: 3,
    radius: 20,
    shovesOnHit: false,
    knockbackPower: 1,
    projectile: 'none',
    traits: [],
    abilities: [{ type: 'RESISTANT', traits: ['FELINE'] }],
  },
  crazed_windhund: {
    id: 'crazed_windhund',
    name: 'Verrückter Windhund',
    role: 'Schatten-Jäger',
    rarity: 'crazed',
    side: 'dog',
    cost: 180,
    cooldown: 4.5,
    maxHp: 150,
    damage: 26,
    attackRange: 40,
    areaAttack: false,
    speed: 260,
    attackInterval: 0.3,
    attackWindup: 0.1,
    knockbackCount: 3,
    radius: 22,
    shovesOnHit: false,
    knockbackPower: 1,
    projectile: 'none',
    traits: [],
    abilities: [{ type: 'MASSIVE_DAMAGE', traits: ['FELINE'] }],
  },
};

/** Alle Hunde in Anzeige-Reihenfolge (Zwinger, Upgrade-Menü). */
export const DOG_ORDER: ReadonlyArray<DogId> = [
  'dackel',
  'mops',
  'windhund',
  'pudel',
  'bernhardiner',
  'chihuahua',
  'shiba',
  'dalmatiner',
  'husky',
  'cerberus',
  'goldwachhund',
  'crazed_dackel',
  'crazed_mops',
  'crazed_windhund',
];

/** Normaler Hund, dessen Körper ein Verrückter Hund (und sein Boss) als Schatten-Version trägt. */
export const CRAZED_BASE: Record<CrazedDogId, DogId> = {
  crazed_dackel: 'dackel',
  crazed_mops: 'mops',
  crazed_windhund: 'windhund',
};

/** Rudel-Boss, dessen erster Sieg den jeweiligen Verrückten Hund freischaltet. */
export const CRAZED_BOSS_FOR: Record<CrazedDogId, CrazedBossId> = {
  crazed_dackel: 'crazed_dackel_boss',
  crazed_mops: 'crazed_mops_boss',
  crazed_windhund: 'crazed_windhund_boss',
};

/** Exklusiver Hauptpreis der 7-Tage-Stempelkarte; kommt nicht in Kapseln vor. */
export const DAILY_BONUS_DOG: DogId = 'goldwachhund';

/** Diese Hunde besitzt jeder Spieler von Anfang an. */
export const STARTER_DOGS: ReadonlyArray<DogId> = ['dackel', 'mops', 'windhund'];

export const DEFAULT_DECK: ReadonlyArray<DogId> = ['dackel', 'mops', 'windhund'];

export const ENEMIES: Record<EnemyId, EnemyDef> = {
  wollmaus: {
    id: 'wollmaus',
    name: 'Wollmaus',
    side: 'enemy',
    bounty: 15,
    maxHp: 70,
    damage: 8,
    attackRange: 28,
    areaAttack: false,
    speed: 75,
    attackInterval: 0.8,
    attackWindup: 0.3,
    knockbackCount: 2,
    radius: 15,
    shovesOnHit: false,
    knockbackPower: 1,
    projectile: 'none',
    traits: ['NORMAL'],
    abilities: [],
  },
  strassenkater: {
    id: 'strassenkater',
    name: 'Straßenkater',
    side: 'enemy',
    bounty: 35,
    maxHp: 130,
    damage: 9,
    attackRange: 30,
    areaAttack: false,
    speed: 120,
    attackInterval: 0.45,
    attackWindup: 0.15,
    knockbackCount: 3,
    radius: 18,
    shovesOnHit: false,
    knockbackPower: 1,
    projectile: 'none',
    traits: ['FELINE'],
    abilities: [],
  },
  saugroboter: {
    id: 'saugroboter',
    name: 'Saugroboter',
    side: 'enemy',
    bounty: 90,
    maxHp: 130,
    damage: 22,
    attackRange: 44,
    areaAttack: true,
    speed: 24,
    attackInterval: 1.8,
    attackWindup: 0.7,
    knockbackCount: 1,
    radius: 30,
    shovesOnHit: true,
    knockbackPower: 1.5,
    projectile: 'none',
    traits: ['ARMORED'],
    abilities: [],
  },
  brieftraeger: {
    id: 'brieftraeger',
    name: 'Briefträger',
    side: 'enemy',
    bounty: 60,
    maxHp: 190,
    damage: 20,
    attackRange: 170,
    areaAttack: false,
    speed: 38,
    attackInterval: 1.9,
    attackWindup: 0.6,
    knockbackCount: 3,
    radius: 18,
    shovesOnHit: false,
    knockbackPower: 1,
    projectile: 'letter',
    traits: ['NORMAL'],
    abilities: [],
  },
  taube: {
    id: 'taube',
    name: 'Freche Taube',
    side: 'enemy',
    bounty: 45,
    maxHp: 110,
    damage: 16,
    attackRange: 115,
    areaAttack: false,
    speed: 60,
    attackInterval: 1.2,
    attackWindup: 0.4,
    knockbackCount: 3,
    radius: 16,
    shovesOnHit: false,
    knockbackPower: 1,
    projectile: 'feather',
    traits: ['AIRBORNE'],
    abilities: [],
    hoverHeight: 62,
  },
  drspritze: {
    id: 'drspritze',
    name: 'Tierarzt Dr. Spritze',
    side: 'enemy',
    bounty: 500,
    maxHp: 3000,
    damage: 120,
    attackRange: 84,
    areaAttack: false,
    speed: 22,
    attackInterval: 2.4,
    attackWindup: 0.9,
    knockbackCount: 4,
    radius: 30,
    shovesOnHit: false,
    knockbackPower: 1.4,
    projectile: 'none',
    traits: ['BOSS'],
    abilities: [],
    shockwaveInterval: 9,
  },
  oberkater: {
    id: 'oberkater',
    name: 'Der Ober-Kater',
    side: 'enemy',
    bounty: 400,
    maxHp: 2200,
    damage: 55,
    attackRange: 64,
    areaAttack: true,
    speed: 20,
    attackInterval: 2.2,
    attackWindup: 0.8,
    knockbackCount: 4,
    radius: 40,
    shovesOnHit: false,
    knockbackPower: 1.4,
    projectile: 'none',
    traits: ['FELINE', 'BOSS'],
    abilities: [],
  },
  blechtonne: {
    id: 'blechtonne',
    name: 'Blech-Mülltonne',
    side: 'enemy',
    bounty: 120,
    // Gepanzert und mit dreifachen Roboter-HP: Ohne Krit-Hunde ist sie kaum zu knacken.
    maxHp: 420,
    damage: 30,
    attackRange: 40,
    areaAttack: false,
    speed: 16,
    attackInterval: 2,
    attackWindup: 0.8,
    knockbackCount: 1,
    radius: 28,
    shovesOnHit: true,
    knockbackPower: 1.3,
    projectile: 'none',
    traits: ['ARMORED'],
    abilities: [],
  },
  ninjakater: {
    id: 'ninjakater',
    name: 'Ninja-Kater',
    side: 'enemy',
    bounty: 55,
    maxHp: 150,
    damage: 14,
    attackRange: 32,
    areaAttack: false,
    speed: 170,
    attackInterval: 0.4,
    attackWindup: 0.12,
    knockbackCount: 3,
    radius: 17,
    shovesOnHit: false,
    knockbackPower: 1,
    projectile: 'none',
    traits: ['FELINE'],
    abilities: [{ type: 'EVADE', every: 3 }],
  },
  laserdrohne: {
    id: 'laserdrohne',
    name: 'Laserpointer-Drohne',
    side: 'enemy',
    bounty: 70,
    maxHp: 140,
    damage: 12,
    // Weiter als jeder Nahkämpfer, aber knapp unter der Pudel-Diva (190): Fernkämpfer können sie auskontern.
    attackRange: 175,
    areaAttack: false,
    speed: 50,
    attackInterval: 1.6,
    attackWindup: 0.5,
    knockbackCount: 2,
    radius: 18,
    shovesOnHit: false,
    knockbackPower: 1,
    projectile: 'laser',
    traits: ['AIRBORNE'],
    // Der rote Punkt lenkt ab: Getroffene Hunde laufen kurz nur halb so schnell.
    abilities: [{ type: 'SLOW', chance: 0.35, traits: [] }],
    hoverHeight: 74,
  },
  imperator: {
    id: 'imperator',
    name: 'Imperator-Kater',
    side: 'enemy',
    bounty: 800,
    maxHp: 4200,
    damage: 80,
    attackRange: 72,
    areaAttack: true,
    speed: 18,
    attackInterval: 2.3,
    attackWindup: 0.85,
    knockbackCount: 5,
    radius: 42,
    shovesOnHit: false,
    knockbackPower: 1.5,
    projectile: 'none',
    traits: ['FELINE', 'BOSS'],
    abilities: [],
    shockwaveInterval: 11,
    summon: { kind: 'ninjakater', interval: 14, count: 2 },
  },
  // ---------------------------------------------------------------- Endgame-Gegner (Welt 4 bis 6)
  cyberkater: {
    id: 'cyberkater',
    name: 'Cyber-Kater',
    side: 'enemy',
    bounty: 95,
    // Metallpanzer: Ohne Krit kommt nur 1 Schaden durch. Dafür wenig HP, damit Krit-Hunde ihn zügig knacken.
    maxHp: 130,
    damage: 13,
    attackRange: 30,
    areaAttack: false,
    speed: 215,
    attackInterval: 0.36,
    attackWindup: 0.11,
    knockbackCount: 2,
    radius: 17,
    shovesOnHit: false,
    knockbackPower: 1,
    projectile: 'none',
    traits: ['ARMORED', 'FELINE'],
    abilities: [],
  },
  alchemist: {
    id: 'alchemist',
    name: 'Alchemisten-Perser',
    side: 'enemy',
    bounty: 650,
    maxHp: 3400,
    damage: 60,
    attackRange: 215,
    areaAttack: false,
    speed: 20,
    attackInterval: 2.6,
    attackWindup: 0.9,
    knockbackCount: 4,
    radius: 32,
    shovesOnHit: false,
    knockbackPower: 1.2,
    projectile: 'potion',
    traits: ['BOSS'],
    // Eisflaschen frieren jeden getroffenen Hund im Spritzbereich mit 40 % Chance 1,5 s ein.
    abilities: [{ type: 'FREEZE', chance: 0.4, traits: [] }],
    splashRadius: 60,
  },
  samurailuchs: {
    id: 'samurailuchs',
    name: 'Samurai-Luchs',
    side: 'enemy',
    bounty: 140,
    maxHp: 520,
    damage: 78,
    attackRange: 42,
    areaAttack: false,
    speed: 52,
    attackInterval: 1.7,
    attackWindup: 0.6,
    knockbackCount: 3,
    radius: 22,
    shovesOnHit: false,
    knockbackPower: 1.6,
    projectile: 'none',
    traits: ['FELINE'],
    abilities: [{ type: 'KNOCKBACK_IMMUNE' }],
  },
  zeppelin: {
    id: 'zeppelin',
    name: 'Katzen-Zeppelin',
    side: 'enemy',
    bounty: 750,
    maxHp: 5200,
    damage: 48,
    // Die größte Reichweite im Spiel: Er bombardiert die Hunde lange, bevor sie ihn erreichen.
    attackRange: 280,
    areaAttack: false,
    speed: 12,
    attackInterval: 3,
    attackWindup: 1.1,
    knockbackCount: 4,
    radius: 62,
    shovesOnHit: false,
    knockbackPower: 1,
    projectile: 'bomb',
    traits: ['AIRBORNE', 'BOSS'],
    abilities: [{ type: 'SLOW', chance: 0.7, traits: [] }],
    hoverHeight: 92,
    splashRadius: 85,
  },
  sphinxgott: {
    id: 'sphinxgott',
    name: 'Galaktischer Sphinx-Gott',
    side: 'enemy',
    bounty: 1600,
    maxHp: 7600,
    damage: 85,
    attackRange: 110,
    areaAttack: true,
    speed: 14,
    attackInterval: 2.5,
    attackWindup: 0.9,
    knockbackCount: 6,
    radius: 48,
    shovesOnHit: false,
    knockbackPower: 1.6,
    projectile: 'laser',
    traits: ['BOSS', 'AIRBORNE'],
    abilities: [],
    hoverHeight: 34,
    shockwaveInterval: 8,
    phaseSummons: [
      { below: 0.66, kinds: ['cyberkater', 'cyberkater', 'samurailuchs'] },
      { below: 0.33, kinds: ['samurailuchs', 'samurailuchs', 'cyberkater', 'cyberkater'] },
    ],
  },
  // Verrückte Rudel-Bosse: anders als die schwerfälligen Stage-Bosse rasend schnell und mit Dauerfeuer.
  crazed_dackel_boss: {
    id: 'crazed_dackel_boss',
    name: 'Verrückter Dackel',
    side: 'enemy',
    bounty: 600,
    maxHp: 2400,
    damage: 34,
    attackRange: 36,
    areaAttack: false,
    speed: 130,
    attackInterval: 0.4,
    attackWindup: 0.12,
    knockbackCount: 6,
    radius: 26,
    shovesOnHit: false,
    knockbackPower: 1.2,
    projectile: 'none',
    traits: ['BOSS'],
    abilities: [{ type: 'EVADE', every: 4 }],
  },
  crazed_mops_boss: {
    id: 'crazed_mops_boss',
    name: 'Verrückter Mops',
    side: 'enemy',
    bounty: 600,
    maxHp: 4200,
    damage: 26,
    attackRange: 34,
    areaAttack: true,
    speed: 95,
    attackInterval: 0.5,
    attackWindup: 0.15,
    knockbackCount: 6,
    radius: 28,
    shovesOnHit: true,
    knockbackPower: 1.3,
    projectile: 'none',
    traits: ['BOSS'],
    abilities: [],
  },
  crazed_windhund_boss: {
    id: 'crazed_windhund_boss',
    name: 'Verrückter Windhund',
    side: 'enemy',
    bounty: 600,
    maxHp: 2100,
    damage: 48,
    attackRange: 44,
    areaAttack: false,
    speed: 200,
    attackInterval: 0.32,
    attackWindup: 0.1,
    knockbackCount: 6,
    radius: 26,
    shovesOnHit: false,
    knockbackPower: 1.2,
    projectile: 'none',
    traits: ['BOSS'],
    abilities: [{ type: 'EVADE', every: 3 }],
  },
};

export function getUnitDef(kind: UnitKind): UnitDef {
  return kind in DOGS ? DOGS[kind as DogId] : ENEMIES[kind as EnemyId];
}

/** Ab diesem Gesamtlevel steht die Evolutionsform zur Wahl. */
export const EVOLUTION_LEVEL = 10;

export interface EvolutionDef {
  name: string;
  hpMultiplier: number;
  damageMultiplier: number;
  /** Was die Evolutionsform zusätzlich zu den Grundwerten ändert. */
  overrides: Partial<Pick<DogDef, 'abilities' | 'attackInterval' | 'attackWindup' | 'areaAttack' | 'role'>>;
  /** Kurzbeschreibung für das Upgrade-Menü. */
  summary: string;
}

export const EVOLUTIONS: Record<DogId, EvolutionDef> = {
  dackel: {
    name: 'Hotdog-Dackel',
    hpMultiplier: 1.3,
    damageMultiplier: 1.25,
    overrides: {},
    summary: 'Brötchen-Rüstung: +30 % HP, +25 % Schaden',
  },
  mops: {
    name: 'Ritter-Mops',
    hpMultiplier: 1.25,
    damageMultiplier: 1.25,
    overrides: { abilities: [{ type: 'RESISTANT', traits: ['FELINE', 'NORMAL'] }] },
    summary: 'Blecheimer-Helm: resistent gegen Katze und Normal',
  },
  windhund: {
    name: 'Cyber-Windhund',
    hpMultiplier: 1.25,
    damageMultiplier: 1.25,
    overrides: { attackInterval: 0.55, attackWindup: 0.18 },
    summary: 'Neon-Visier: greift deutlich schneller an',
  },
  pudel: {
    name: 'Rockstar-Pudel',
    hpMultiplier: 1.25,
    damageMultiplier: 1.25,
    overrides: {
      areaAttack: true,
      abilities: [
        { type: 'MASSIVE_DAMAGE', traits: ['AIRBORNE'] },
        { type: 'STRONG_AGAINST', traits: ['AIRBORNE'] },
      ],
    },
    summary: 'E-Gitarre: Flächenangriff, 3× Schaden gegen Fliegend',
  },
  bernhardiner: {
    name: 'Alpen-Kaiser',
    hpMultiplier: 1.25,
    damageMultiplier: 1.25,
    overrides: { abilities: [{ type: 'MASSIVE_DAMAGE', traits: ['BOSS'] }, { type: 'WAVE_IMMUNE' }] },
    summary: 'Goldkrone: immun gegen Boss-Druckwellen',
  },
  chihuahua: {
    name: 'Schatten-Chihuahua',
    hpMultiplier: 1.25,
    damageMultiplier: 1.25,
    overrides: { abilities: [{ type: 'CRIT', chance: 0.35 }] },
    summary: 'Schattenform: 35 % Krit',
  },
  shiba: {
    name: 'Shogun-Shiba',
    hpMultiplier: 1.25,
    damageMultiplier: 1.25,
    overrides: { abilities: [{ type: 'SLOW', chance: 0.6, traits: ['FELINE', 'NORMAL'] }] },
    summary: 'Goldener Helmschmuck: 60 % Verlangsamen',
  },
  dalmatiner: {
    name: 'Inferno-Dalmatiner',
    hpMultiplier: 1.25,
    damageMultiplier: 1.25,
    overrides: { areaAttack: true },
    summary: 'Flammenhelm: Flächenangriff mit Rückstoß',
  },
  husky: {
    name: 'Arktis-Alpha-Husky',
    hpMultiplier: 1.25,
    damageMultiplier: 1.25,
    overrides: { areaAttack: true },
    summary: 'Eiskrone: friert alle Ziele in Reichweite ein',
  },
  cerberus: {
    name: 'Höllenhund-Kaiser',
    hpMultiplier: 1.4,
    damageMultiplier: 1.4,
    overrides: {},
    summary: 'Flammenkrone: +40 % HP und Schaden',
  },
  goldwachhund: {
    name: 'Platin-Wachhund',
    hpMultiplier: 1.3,
    damageMultiplier: 1.25,
    overrides: { abilities: [{ type: 'CRIT', chance: 0.3 }, { type: 'WAVE_IMMUNE' }], areaAttack: true },
    summary: 'Platin-Rüstung: Flächenangriff, 30 % Krit',
  },
  crazed_dackel: {
    name: 'Albtraum-Dackel',
    hpMultiplier: 1.25,
    damageMultiplier: 1.25,
    overrides: { abilities: [{ type: 'CRIT', chance: 0.15 }] },
    summary: 'Schattenzähne: 15 % Krit',
  },
  crazed_mops: {
    name: 'Albtraum-Mops',
    hpMultiplier: 1.3,
    damageMultiplier: 1.25,
    overrides: { abilities: [{ type: 'RESISTANT', traits: ['FELINE', 'NORMAL'] }] },
    summary: 'Schattenpanzer: resistent gegen Katze und Normal',
  },
  crazed_windhund: {
    name: 'Albtraum-Windhund',
    hpMultiplier: 1.25,
    damageMultiplier: 1.25,
    overrides: { attackInterval: 0.24, attackWindup: 0.08 },
    summary: 'Schattensprint: greift noch schneller an',
  },
};

/** Ab diesem Gesamtlevel (Level plus Bonus-Level) kann die True Form freigeschaltet werden. */
export const TRUE_FORM_LEVEL = 20;

/** Die True Form baut auf der Evolution auf: noch einmal so viel mehr HP und Schaden. */
export const TRUE_FORM_STAT_MULTIPLIER = 1.25;

export interface TrueFormDef {
  name: string;
  /** Ersetzt bzw. ergänzt die Werte der Evolutionsform. */
  overrides: Partial<Pick<DogDef, 'abilities' | 'attackInterval' | 'attackWindup' | 'areaAttack'>>;
  summary: string;
  /** Leuchtfarbe der kosmischen Rüstung, Flügel und Aura. */
  color: string;
}

export const TRUE_FORMS: Record<DogId, TrueFormDef> = {
  dackel: {
    name: 'Sternen-Dackel',
    overrides: { areaAttack: true, abilities: [{ type: 'WAVE_IMMUNE' }] },
    summary: 'Sternenpanzer: Flächenangriff, immun gegen Boss-Druckwellen',
    color: '#ffd43b',
  },
  mops: {
    name: 'Paladin-Mops',
    overrides: {
      abilities: [{ type: 'RESISTANT', traits: ['FELINE', 'NORMAL', 'AIRBORNE'] }, { type: 'WAVE_IMMUNE' }],
    },
    summary: 'Himmelsschild: resistent gegen Katze, Normal und Fliegend, immun gegen Druckwellen',
    color: '#74c0fc',
  },
  windhund: {
    name: 'Kometen-Windhund',
    overrides: {
      attackInterval: 0.45,
      attackWindup: 0.15,
      abilities: [{ type: 'MASSIVE_DAMAGE', traits: ['FELINE'] }, { type: 'CRIT', chance: 0.2 }],
    },
    summary: 'Kometenschweif: noch schnellere Angriffe, 20 % Krit',
    color: '#22d3ee',
  },
  pudel: {
    name: 'Galaxie-Pudel',
    overrides: {
      abilities: [
        { type: 'MASSIVE_DAMAGE', traits: ['AIRBORNE'] },
        { type: 'STRONG_AGAINST', traits: ['AIRBORNE'] },
        { type: 'CRIT', chance: 0.15 },
      ],
    },
    summary: 'Sternen-Gitarre: 3× gegen Fliegend, 15 % Krit',
    color: '#f783ac',
  },
  bernhardiner: {
    name: 'Gletscher-Gott',
    overrides: {
      abilities: [{ type: 'MASSIVE_DAMAGE', traits: ['BOSS'] }, { type: 'WAVE_IMMUNE' }, { type: 'CRIT', chance: 0.2 }],
    },
    summary: 'Eisthron: 3× gegen Bosse, immun gegen Druckwellen, 20 % Krit',
    color: '#a5d8ff',
  },
  chihuahua: {
    name: 'Phantom-Chihuahua',
    overrides: { areaAttack: true, abilities: [{ type: 'CRIT', chance: 0.5 }] },
    summary: 'Phantomklingen: Flächenangriff, 50 % Krit',
    color: '#b197fc',
  },
  shiba: {
    name: 'Kaiser-Shiba',
    overrides: { abilities: [{ type: 'SLOW', chance: 0.75, traits: ['FELINE', 'NORMAL', 'AIRBORNE'] }] },
    summary: 'Kaiserbanner: 75 % Verlangsamen, jetzt auch gegen Fliegend',
    color: '#ff922b',
  },
  dalmatiner: {
    name: 'Phönix-Dalmatiner',
    overrides: { abilities: [{ type: 'KNOCKBACK', chance: 0.7, traits: ['ARMORED', 'AIRBORNE', 'NORMAL'] }] },
    summary: 'Phönixflügel: 70 % Rückstoß gegen Gepanzert, Fliegend und Normal',
    color: '#ff6b35',
  },
  husky: {
    name: 'Polarlicht-Husky',
    overrides: { abilities: [{ type: 'FREEZE', chance: 0.6, traits: ['AIRBORNE', 'FELINE', 'NORMAL'] }] },
    summary: 'Nordlichtkrone: 60 % Einfrieren, jetzt auch gegen Normal',
    color: '#63e6be',
  },
  cerberus: {
    name: 'Unterwelt-Cerberus',
    overrides: {
      abilities: [
        { type: 'MASSIVE_DAMAGE', traits: ['BOSS', 'FELINE'] },
        { type: 'WAVE_IMMUNE' },
        { type: 'CRIT', chance: 0.2 },
      ],
    },
    summary: 'Seelenfeuer: 3× gegen Bosse und Katzen, 20 % Krit',
    color: '#e03131',
  },
  goldwachhund: {
    name: 'Himmels-Wachhund',
    overrides: { abilities: [{ type: 'CRIT', chance: 0.4 }, { type: 'WAVE_IMMUNE' }] },
    summary: 'Himmelsrüstung: Flächenangriff, 40 % Krit',
    color: '#fff3bf',
  },
  crazed_dackel: {
    name: 'Abgrund-Dackel',
    overrides: { areaAttack: true, abilities: [{ type: 'CRIT', chance: 0.25 }] },
    summary: 'Leerenbiss: Flächenangriff, 25 % Krit',
    color: '#9775fa',
  },
  crazed_mops: {
    name: 'Abgrund-Mops',
    overrides: {
      abilities: [{ type: 'RESISTANT', traits: ['FELINE', 'NORMAL', 'AIRBORNE'] }, { type: 'WAVE_IMMUNE' }],
    },
    summary: 'Leerenpanzer: resistent gegen Katze, Normal und Fliegend, immun gegen Druckwellen',
    color: '#845ef7',
  },
  crazed_windhund: {
    name: 'Abgrund-Windhund',
    overrides: { abilities: [{ type: 'MASSIVE_DAMAGE', traits: ['FELINE', 'BOSS'] }] },
    summary: 'Leerenjagd: 3× gegen Katzen und Bosse',
    color: '#b197fc',
  },
};

/** Hundemarken, die das Freischalten der True Form kostet, nach Seltenheit des Hundes. */
export const TRUE_FORM_TAG_COST: Record<Rarity, Partial<Record<DogTagKind, number>>> = {
  starter: { bronze: 5, silver: 2 },
  rare: { silver: 4, gold: 1 },
  super: { silver: 3, gold: 2 },
  ultra: { gold: 3, rainbow: 1 },
  exclusive: { gold: 2, rainbow: 1 },
  crazed: { silver: 3, gold: 1 },
};

export const DOG_TAG_ORDER: ReadonlyArray<DogTagKind> = ['bronze', 'silver', 'gold', 'rainbow'];

export const DOG_TAG_INFO: Record<DogTagKind, { name: string; color: string }> = {
  bronze: { name: 'Bronze-Marke', color: '#d9480f' },
  silver: { name: 'Silber-Marke', color: '#868e96' },
  gold: { name: 'Gold-Marke', color: '#f59f00' },
  rainbow: { name: 'Regenbogen-Marke', color: '#cc5de8' },
};

/** Liefert die Werte eines Hundes in der gewünschten Form. */
export function getDogDef(id: DogId, form: DogForm): DogDef {
  const base = DOGS[id];
  if (form === 'normal') return base;
  const evolution = EVOLUTIONS[id];
  const evolved: DogDef = {
    ...base,
    ...evolution.overrides,
    name: evolution.name,
    maxHp: Math.round(base.maxHp * evolution.hpMultiplier),
    damage: Math.round(base.damage * evolution.damageMultiplier),
    evolved: true,
  };
  if (form === 'evolved') return evolved;
  const trueForm = TRUE_FORMS[id];
  return {
    ...evolved,
    ...trueForm.overrides,
    name: trueForm.name,
    maxHp: Math.round(evolved.maxHp * TRUE_FORM_STAT_MULTIPLIER),
    damage: Math.round(evolved.damage * TRUE_FORM_STAT_MULTIPLIER),
    trueForm: true,
  };
}

// ---------------------------------------------------------------- Hundehütten-Aufsätze

/** So weit lassen sich die Aufsätze mit XP ausbauen. */
export const MAX_ATTACHMENT_LEVEL = 10;

export const ATTACHMENT_ORDER: ReadonlyArray<AttachmentId> = ['bell', 'hydrant', 'catnip', 'mortar'];

export interface AttachmentDef {
  id: AttachmentId;
  name: string;
  icon: string;
  /** Sekunden, bis der Aufsatz nach dem Kampfstart bzw. dem letzten Schuss wieder bereit ist. */
  chargeSeconds: number;
  /** Kurzbeschreibung für Zwinger und Vorbereitung. */
  summary: string;
  /** Grund-XP-Kosten für den Ausbau, wachsen mit dem Level. */
  upgradeBaseCost: number;
}

export const ATTACHMENTS: Record<AttachmentId, AttachmentDef> = {
  bell: {
    id: 'bell',
    name: 'Mega-Bell-Kanone',
    icon: '📢',
    chargeSeconds: 30,
    summary: 'Schallwelle über die ganze Lane: Schaden und Rückstoß für alle Gegner.',
    upgradeBaseCost: 60,
  },
  hydrant: {
    id: 'hydrant',
    name: 'Hydranten-Werfer',
    icon: '🚒',
    chargeSeconds: 36,
    summary: 'Eiskalter Wasserstrahl: friert alle Gegner ein und löscht Boss-Druckwellen.',
    upgradeBaseCost: 70,
  },
  catnip: {
    id: 'catnip',
    name: 'Katzenminze-Katapult',
    icon: '🌿',
    chargeSeconds: 32,
    summary: 'Katzenminze-Regen: alle Gegner werden langsamer und machen weniger Schaden.',
    upgradeBaseCost: 70,
  },
  mortar: {
    id: 'mortar',
    name: 'Knochen-Mörser',
    icon: '🦴',
    chargeSeconds: 24,
    summary: 'Schwerer Knochen auf den vordersten Gegner: garantierter Krit, durchschlägt Panzerung.',
    upgradeBaseCost: 65,
  },
};

/** Stärke-Faktor eines Aufsatzes: +15 % pro Level. */
export function attachmentPower(level: number): number {
  return 1 + 0.15 * (level - 1);
}

/** Mega-Bell-Kanone: Schallwelle mit Schaden und Rückstoß. */
export function bellStats(level: number) {
  return { damage: Math.round(130 * attachmentPower(level)), knockbackDistance: 120, waveSpeed: 900 };
}

/** Hydranten-Werfer: langsamere Wasserwelle, wenig Schaden, langes Einfrieren. */
export function hydrantStats(level: number) {
  return { damage: Math.round(40 * attachmentPower(level)), freezeSeconds: 2.5 + 0.1 * (level - 1), waveSpeed: 700 };
}

/** Katzenminze-Katapult: Verlangsamen und Schaden senken für alle Gegner. */
export function catnipStats(level: number) {
  return { slowSeconds: 5 + 0.25 * (level - 1), weaken: Math.min(0.45, 0.3 + 0.015 * (level - 1)), flight: 0.55 };
}

/** Knochen-Mörser: Grundschaden vor dem garantierten Krit, Flugzeit des Knochens. */
export function mortarStats(level: number) {
  return { damage: Math.round(350 * attachmentPower(level)), flight: 0.7 };
}

/** Kurztext der Wirkung auf einem Level, z. B. für den Zwinger. */
export function describeAttachment(id: AttachmentId, level: number): string {
  switch (id) {
    case 'bell':
      return `${bellStats(level).damage} Schaden an allen Gegnern, Rückstoß`;
    case 'hydrant': {
      const stats = hydrantStats(level);
      return `${stats.freezeSeconds.toFixed(1).replace('.', ',')} s Einfrieren, ${stats.damage} Schaden`;
    }
    case 'catnip': {
      const stats = catnipStats(level);
      return `${stats.slowSeconds.toFixed(2).replace(/\.?0+$/, '').replace('.', ',')} s langsam, −${Math.round(stats.weaken * 100)} % Gegner-Schaden`;
    }
    case 'mortar':
      return `${mortarStats(level).damage * CRIT_MULTIPLIER} Krit-Schaden am vordersten Gegner`;
  }
}

/**
 * Der Boss der Stage erscheint einmalig, sobald die Gegner-Basis unter diesen HP-Anteil fällt.
 * Welcher Boss kommt, steht pro Stage in stages.ts.
 */
export const BOSS = {
  triggerHpRatio: 0.7,
  shockwaveDamage: 25,
  /** Rückstoß der Auftritts-Druckwelle. */
  shockwaveKnockback: 170,
  /** Rückstoß wiederkehrender Druckwellen (Dr. Spritze). */
  repeatKnockback: 110,
  shockwaveSpeed: 800,
} as const;

/** Elite-Gegner (Mini-Bosse der Leibgarde): Stärke, Belohnung und Zeichengröße relativ zum Normalwert. */
export const ELITE = {
  statScale: 2.6,
  bountyScale: 3,
  drawScale: 1.3,
} as const;
