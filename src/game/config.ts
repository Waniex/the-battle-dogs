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
  // Banner 1 – Elementar-Wächter: Konter gegen Fliegend und Gepanzert.
  donnerterrier: {
    id: 'donnerterrier',
    name: 'Donner-Terrier',
    role: 'Blitz-Flugabwehr',
    rarity: 'rare',
    side: 'dog',
    cost: 260,
    cooldown: 7,
    maxHp: 180,
    damage: 28,
    attackRange: 150,
    areaAttack: false,
    speed: 56,
    attackInterval: 1.3,
    attackWindup: 0.4,
    knockbackCount: 3,
    radius: 18,
    shovesOnHit: false,
    knockbackPower: 1,
    projectile: 'sparkle',
    traits: [],
    abilities: [
      { type: 'STRONG_AGAINST', traits: ['AIRBORNE'] },
      { type: 'KNOCKBACK', chance: 0.3, traits: ['AIRBORNE'] },
    ],
  },
  felsdogge: {
    id: 'felsdogge',
    name: 'Fels-Dogge',
    role: 'Panzerknacker',
    rarity: 'super',
    side: 'dog',
    cost: 600,
    cooldown: 12,
    maxHp: 900,
    damage: 48,
    attackRange: 40,
    areaAttack: false,
    speed: 38,
    attackInterval: 1.4,
    attackWindup: 0.45,
    knockbackCount: 3,
    radius: 28,
    shovesOnHit: false,
    knockbackPower: 1.1,
    projectile: 'none',
    traits: [],
    abilities: [
      { type: 'CRIT', chance: 0.3 },
      { type: 'MASSIVE_DAMAGE', traits: ['ARMORED'] },
      { type: 'RESISTANT', traits: ['ARMORED'] },
    ],
  },
  sturmspitz: {
    id: 'sturmspitz',
    name: 'Sturm-Spitz',
    role: 'Sturm-Elementar',
    rarity: 'ultra',
    side: 'dog',
    cost: 1400,
    cooldown: 26,
    maxHp: 900,
    damage: 90,
    attackRange: 200,
    areaAttack: true,
    speed: 36,
    attackInterval: 1.8,
    attackWindup: 0.6,
    knockbackCount: 3,
    radius: 26,
    shovesOnHit: false,
    knockbackPower: 1.2,
    projectile: 'feather',
    traits: [],
    abilities: [
      { type: 'MASSIVE_DAMAGE', traits: ['AIRBORNE'] },
      { type: 'CRIT', chance: 0.25 },
      { type: 'KNOCKBACK', chance: 0.5, traits: ['AIRBORNE', 'ARMORED'] },
    ],
  },
  // Banner 2 – Urzeit-Bestien: roher Flächenschaden und Boss-Killer.
  saebelzahn: {
    id: 'saebelzahn',
    name: 'Säbelzahn-Boxer',
    role: 'Urzeit-Raufbold',
    rarity: 'rare',
    side: 'dog',
    cost: 280,
    cooldown: 8,
    maxHp: 320,
    damage: 34,
    attackRange: 44,
    areaAttack: true,
    speed: 62,
    attackInterval: 1.1,
    attackWindup: 0.35,
    knockbackCount: 3,
    radius: 22,
    shovesOnHit: false,
    knockbackPower: 1,
    projectile: 'none',
    traits: [],
    abilities: [{ type: 'STRONG_AGAINST', traits: ['NORMAL', 'FELINE'] }],
  },
  mammut: {
    id: 'mammut',
    name: 'Mammut-Neufundländer',
    role: 'Eiszeit-Koloss',
    rarity: 'super',
    side: 'dog',
    cost: 700,
    cooldown: 16,
    maxHp: 1500,
    damage: 45,
    attackRange: 52,
    areaAttack: true,
    speed: 28,
    attackInterval: 1.8,
    attackWindup: 0.6,
    knockbackCount: 3,
    radius: 32,
    shovesOnHit: false,
    knockbackPower: 1.2,
    projectile: 'none',
    traits: [],
    abilities: [{ type: 'MASSIVE_DAMAGE', traits: ['BOSS'] }, { type: 'WAVE_IMMUNE' }],
  },
  raptor: {
    id: 'raptor',
    name: 'Raptor-Terrier',
    role: 'Rudel-Jäger',
    rarity: 'super',
    side: 'dog',
    cost: 420,
    cooldown: 6,
    maxHp: 220,
    damage: 30,
    attackRange: 34,
    areaAttack: false,
    speed: 150,
    attackInterval: 0.5,
    attackWindup: 0.15,
    knockbackCount: 3,
    radius: 18,
    shovesOnHit: false,
    knockbackPower: 1,
    projectile: 'none',
    traits: [],
    abilities: [{ type: 'CRIT', chance: 0.3 }, { type: 'STRONG_AGAINST', traits: ['BOSS'] }],
  },
  trex: {
    id: 'trex',
    name: 'T-Rex-Bulldogge',
    role: 'Urzeit-König',
    rarity: 'ultra',
    side: 'dog',
    cost: 1600,
    cooldown: 30,
    maxHp: 1800,
    damage: 150,
    attackRange: 70,
    areaAttack: true,
    speed: 28,
    attackInterval: 2.1,
    attackWindup: 0.7,
    knockbackCount: 3,
    radius: 36,
    shovesOnHit: false,
    knockbackPower: 1.4,
    projectile: 'none',
    traits: [],
    abilities: [{ type: 'MASSIVE_DAMAGE', traits: ['BOSS'] }, { type: 'WAVE_IMMUNE' }, { type: 'CRIT', chance: 0.15 }],
  },
  // Banner 3 – Cyber- & Götter-Rudel mit den beiden Legend-Seltenen.
  cyberpinscher: {
    id: 'cyberpinscher',
    name: 'Cyber-Pinscher',
    role: 'Laser-Scharfschütze',
    rarity: 'super',
    side: 'dog',
    cost: 520,
    cooldown: 11,
    maxHp: 260,
    damage: 40,
    attackRange: 180,
    areaAttack: false,
    speed: 50,
    attackInterval: 1.2,
    attackWindup: 0.35,
    knockbackCount: 3,
    radius: 20,
    shovesOnHit: false,
    knockbackPower: 1,
    projectile: 'laser',
    traits: [],
    abilities: [{ type: 'CRIT', chance: 0.2 }, { type: 'STRONG_AGAINST', traits: ['ARMORED', 'FELINE'] }],
  },
  anubis: {
    id: 'anubis',
    name: 'Kosmischer Anubis-Wächter',
    role: 'Kosmischer Strahl',
    rarity: 'legend',
    side: 'dog',
    cost: 2400,
    cooldown: 40,
    maxHp: 1600,
    damage: 160,
    attackRange: 240,
    areaAttack: false,
    speed: 30,
    attackInterval: 2.2,
    attackWindup: 0.7,
    knockbackCount: 3,
    radius: 30,
    shovesOnHit: false,
    knockbackPower: 1.2,
    projectile: 'laser',
    traits: [],
    abilities: [
      { type: 'FREEZE', chance: 1, traits: ['BOSS', 'FELINE'] },
      { type: 'MASSIVE_DAMAGE', traits: ['BOSS', 'FELINE'] },
      { type: 'WAVE_IMMUNE' },
    ],
  },
  fenrir: {
    id: 'fenrir',
    name: 'Mecha-Fenrir der Weltenfresser',
    role: 'Weltenfresser',
    rarity: 'legend',
    side: 'dog',
    cost: 2200,
    cooldown: 34,
    maxHp: 1500,
    damage: 90,
    attackRange: 46,
    areaAttack: false,
    speed: 140,
    attackInterval: 0.4,
    attackWindup: 0.12,
    knockbackCount: 3,
    radius: 30,
    shovesOnHit: false,
    knockbackPower: 1.2,
    projectile: 'none',
    traits: [],
    abilities: [{ type: 'CRIT', chance: 0.6 }, { type: 'STATUS_IMMUNE' }],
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
  'donnerterrier',
  'felsdogge',
  'sturmspitz',
  'saebelzahn',
  'mammut',
  'raptor',
  'trex',
  'cyberpinscher',
  'anubis',
  'fenrir',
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

/** Ultra- und Legend-Seltene gelten als „Uber"-Hunde (Stage-Regel NO_UBER, Live-Ticker). */
export function isUberRarity(rarity: Rarity): boolean {
  return rarity === 'ultra' || rarity === 'legend';
}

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
    areaAttack: true,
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
    // Fern-Druckwelle: trifft auch Fernkämpfer bis 150 Einheiten hinter der eigentlichen Reichweite.
    abilities: [{ type: 'OMNI_STRIKE', reach: 150 }],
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
    areaAttack: true,
    speed: 20,
    attackInterval: 2.6,
    attackWindup: 0.9,
    knockbackCount: 4,
    radius: 32,
    shovesOnHit: false,
    knockbackPower: 1.2,
    projectile: 'potion',
    traits: ['BOSS'],
    // Eisflaschen frieren mit 40 % Chance 1,5 s ein, Giftflaschen fressen 15 % der maximalen HP.
    abilities: [
      { type: 'FREEZE', chance: 0.4, traits: [] },
      { type: 'TOXIC', share: 0.15 },
    ],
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
    areaAttack: true,
    speed: 52,
    attackInterval: 1.7,
    attackWindup: 0.6,
    knockbackCount: 3,
    radius: 22,
    shovesOnHit: false,
    knockbackPower: 1.6,
    projectile: 'none',
    traits: ['FELINE'],
    // Klingen-Wirbel: trifft alle Hunde in Reichweite und drängt sie zurück.
    abilities: [{ type: 'KNOCKBACK_IMMUNE' }, { type: 'PUSHBACK', distance: 55 }],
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
    areaAttack: true,
    speed: 12,
    attackInterval: 3,
    attackWindup: 1.1,
    knockbackCount: 4,
    radius: 62,
    shovesOnHit: false,
    knockbackPower: 1,
    projectile: 'bomb',
    traits: ['AIRBORNE', 'BOSS'],
    abilities: [
      { type: 'SLOW', chance: 0.7, traits: [] },
      { type: 'TOXIC', share: 0.15 },
    ],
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
    abilities: [
      { type: 'OMNI_STRIKE', reach: 150 },
      { type: 'TOXIC', share: 0.15 },
    ],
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
    areaAttack: true,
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
    areaAttack: true,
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
  // Sudden Death: erscheint, wenn ein Kampagnen-Kampf länger als 3 Minuten dauert, und beendet ihn.
  sensenkater: {
    id: 'sensenkater',
    name: 'Schatten-Sensenmann-Kater',
    side: 'enemy',
    bounty: 0,
    maxHp: 1,
    damage: 99_999,
    attackRange: 46,
    areaAttack: true,
    speed: 320,
    attackInterval: 0.5,
    attackWindup: 0.15,
    knockbackCount: 1,
    radius: 24,
    shovesOnHit: false,
    knockbackPower: 1,
    projectile: 'none',
    traits: ['FELINE'],
    abilities: [{ type: 'UNTOUCHABLE' }, { type: 'STATUS_IMMUNE' }, { type: 'KNOCKBACK_IMMUNE' }, { type: 'WAVE_IMMUNE' }],
  },
  // ======================================================== Alpha-Dimension (Welten 7 bis 12, v11)
  // Welt 7: wickelt sich beim ersten Tod ein und steht nach 2,5 s mit halben HP wieder auf.
  mumienkater: {
    id: 'mumienkater',
    name: 'Mumien-Kater',
    side: 'enemy',
    bounty: 160,
    maxHp: 380,
    damage: 34,
    attackRange: 40,
    areaAttack: false,
    speed: 40,
    attackInterval: 1.4,
    attackWindup: 0.5,
    knockbackCount: 3,
    radius: 22,
    shovesOnHit: false,
    knockbackPower: 1,
    projectile: 'none',
    traits: ['FELINE'],
    abilities: [{ type: 'REVIVE', delay: 2.5, share: 0.5 }],
  },
  // Welt 8: Dreifach-Kombo alle 4 s: Flächenschlag, Bremsen und Rückstoß in einem Tentakel-Hieb.
  krakenkatze: {
    id: 'krakenkatze',
    name: 'Kraken-Katze',
    side: 'enemy',
    bounty: 1400,
    maxHp: 6800,
    damage: 95,
    attackRange: 120,
    areaAttack: true,
    speed: 12,
    attackInterval: 4,
    attackWindup: 1.2,
    knockbackCount: 6,
    radius: 50,
    shovesOnHit: false,
    knockbackPower: 1.8,
    projectile: 'water',
    traits: ['BOSS'],
    abilities: [
      { type: 'SLOW', chance: 1, traits: [] },
      { type: 'KNOCKBACK', chance: 1, traits: [] },
    ],
  },
  // Welt 9: schwebender Engels-Kater, heilt alle 5 s alle Katzen in 250 Einheiten Umkreis um 10 % ihrer Max-HP.
  seraphkater: {
    id: 'seraphkater',
    name: 'Seraph-Erzengel-Kater',
    side: 'enemy',
    bounty: 1400,
    maxHp: 5600,
    damage: 70,
    attackRange: 160,
    areaAttack: true,
    speed: 16,
    attackInterval: 2.2,
    attackWindup: 0.7,
    knockbackCount: 5,
    radius: 40,
    shovesOnHit: false,
    knockbackPower: 1.2,
    projectile: 'sparkle',
    traits: ['AIRBORNE', 'BOSS'],
    abilities: [{ type: 'HEAL_AURA', interval: 5, radius: 250, share: 0.1 }],
    hoverHeight: 40,
  },
  // Welt 10: schwer gepanzerter Löwen-Mech; ohne Krit kommt nur 1 Schaden durch, Laser treffen die Backline.
  omegaloewe: {
    id: 'omegaloewe',
    name: 'Omega-Mecha-Löwe',
    side: 'enemy',
    bounty: 1600,
    maxHp: 8200,
    damage: 110,
    attackRange: 90,
    areaAttack: true,
    speed: 13,
    attackInterval: 2.8,
    attackWindup: 1,
    knockbackCount: 6,
    radius: 52,
    shovesOnHit: false,
    knockbackPower: 1.5,
    projectile: 'laser',
    traits: ['ARMORED', 'BOSS'],
    abilities: [{ type: 'OMNI_STRIKE', reach: 180 }],
  },
  // Welt 11: Unterwelt-Bestie, lässt sich nicht zurückschleudern und vergiftet mit 20 % der Max-HP pro Treffer.
  daemonenluchs: {
    id: 'daemonenluchs',
    name: 'Dämonen-Luchs',
    side: 'enemy',
    bounty: 1500,
    maxHp: 7400,
    damage: 120,
    attackRange: 50,
    areaAttack: true,
    speed: 30,
    attackInterval: 1.9,
    attackWindup: 0.6,
    knockbackCount: 5,
    radius: 40,
    shovesOnHit: false,
    knockbackPower: 1.6,
    projectile: 'none',
    traits: ['FELINE', 'BOSS'],
    abilities: [{ type: 'KNOCKBACK_IMMUNE' }, { type: 'TOXIC', share: 0.2 }],
  },
  // Welt 12, Final-Boss: Druckwellen, Heilung bei jedem Knockback und Mini-Bosse der Welten 7 bis 11 bei 75, 50 und 25 % HP.
  bastetomega: {
    id: 'bastetomega',
    name: 'Ur-Katzen-Göttin Bastet-Omega',
    side: 'enemy',
    bounty: 3000,
    maxHp: 12000,
    damage: 130,
    attackRange: 130,
    areaAttack: true,
    speed: 12,
    attackInterval: 2.6,
    attackWindup: 0.9,
    knockbackCount: 8,
    radius: 56,
    shovesOnHit: false,
    knockbackPower: 1.8,
    projectile: 'laser',
    traits: ['BOSS', 'AIRBORNE'],
    abilities: [{ type: 'KNOCKBACK_HEAL', share: 0.03 }],
    hoverHeight: 38,
    shockwaveInterval: 7,
    phaseSummons: [
      { below: 0.75, kinds: ['mumienkater', 'mumienkater', 'krakenkatze'] },
      { below: 0.5, kinds: ['seraphkater', 'omegaloewe'] },
      { below: 0.25, kinds: ['daemonenluchs', 'mumienkater', 'mumienkater'] },
    ],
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
  donnerterrier: {
    name: 'Gewitter-Terrier',
    hpMultiplier: 1.25,
    damageMultiplier: 1.3,
    overrides: { areaAttack: true },
    summary: 'Gewitterwolke: Kettenblitz trifft alle Ziele in Reichweite',
  },
  felsdogge: {
    name: 'Granit-Dogge',
    hpMultiplier: 1.3,
    damageMultiplier: 1.25,
    overrides: {
      abilities: [
        { type: 'CRIT', chance: 0.4 },
        { type: 'MASSIVE_DAMAGE', traits: ['ARMORED'] },
        { type: 'RESISTANT', traits: ['ARMORED'] },
      ],
    },
    summary: 'Granitpanzer: 40 % Krit gegen Panzerung',
  },
  sturmspitz: {
    name: 'Orkan-Spitz',
    hpMultiplier: 1.25,
    damageMultiplier: 1.3,
    overrides: {
      abilities: [
        { type: 'MASSIVE_DAMAGE', traits: ['AIRBORNE'] },
        { type: 'CRIT', chance: 0.3 },
        { type: 'KNOCKBACK', chance: 0.7, traits: ['AIRBORNE', 'ARMORED'] },
      ],
    },
    summary: 'Orkanmähne: 70 % Rückstoß gegen Fliegend und Gepanzert',
  },
  saebelzahn: {
    name: 'Eiszeit-Säbelzahn',
    hpMultiplier: 1.3,
    damageMultiplier: 1.25,
    overrides: {
      abilities: [
        { type: 'STRONG_AGAINST', traits: ['NORMAL', 'FELINE'] },
        { type: 'SLOW', chance: 0.3, traits: ['NORMAL', 'FELINE'] },
      ],
    },
    summary: 'Eiszähne: bremst Katzen und Normale mit 30 %',
  },
  mammut: {
    name: 'Gletscher-Mammut',
    hpMultiplier: 1.35,
    damageMultiplier: 1.25,
    overrides: {},
    summary: 'Stoßzähne aus Gletschereis: +35 % HP',
  },
  raptor: {
    name: 'Velociraptor-Terrier',
    hpMultiplier: 1.25,
    damageMultiplier: 1.25,
    overrides: { attackInterval: 0.4, attackWindup: 0.12 },
    summary: 'Sichelkrallen: greift noch schneller an',
  },
  trex: {
    name: 'Vulkan-Rex',
    hpMultiplier: 1.3,
    damageMultiplier: 1.3,
    overrides: {},
    summary: 'Lavapanzer: +30 % HP und Schaden',
  },
  cyberpinscher: {
    name: 'Neon-Pinscher',
    hpMultiplier: 1.25,
    damageMultiplier: 1.25,
    overrides: {
      abilities: [{ type: 'CRIT', chance: 0.35 }, { type: 'STRONG_AGAINST', traits: ['ARMORED', 'FELINE'] }],
    },
    summary: 'Zielcomputer: 35 % Krit',
  },
  anubis: {
    name: 'Pharao-Anubis',
    hpMultiplier: 1.3,
    damageMultiplier: 1.3,
    overrides: { areaAttack: true },
    summary: 'Sonnenscheibe: der Strahl trifft alle Ziele in Reichweite',
  },
  fenrir: {
    name: 'Ragnarök-Fenrir',
    hpMultiplier: 1.3,
    damageMultiplier: 1.25,
    overrides: { abilities: [{ type: 'CRIT', chance: 0.7 }, { type: 'STATUS_IMMUNE' }] },
    summary: 'Runenkiefer: 70 % Krit',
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
export const TRUE_FORM_LEVEL = 35;

/**
 * Frühere Freischalt-Grenze (bis v8). True Forms, die ein Spielstand damals schon freigeschaltet hat,
 * bleiben nutzbar; Arena-Teams aus dieser Zeit gelten deshalb ab diesem Level als gültig.
 */
export const LEGACY_TRUE_FORM_LEVEL = 20;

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
  donnerterrier: {
    name: 'Zeus-Terrier',
    overrides: {
      abilities: [
        { type: 'MASSIVE_DAMAGE', traits: ['AIRBORNE'] },
        { type: 'KNOCKBACK', chance: 0.5, traits: ['AIRBORNE'] },
      ],
    },
    summary: 'Göttlicher Donner: 3× gegen Fliegend, 50 % Rückstoß',
    color: '#ffe066',
  },
  felsdogge: {
    name: 'Titan-Dogge',
    overrides: {
      abilities: [
        { type: 'CRIT', chance: 0.5 },
        { type: 'MASSIVE_DAMAGE', traits: ['ARMORED'] },
        { type: 'RESISTANT', traits: ['ARMORED', 'NORMAL'] },
        { type: 'WAVE_IMMUNE' },
      ],
    },
    summary: 'Titanenfels: 50 % Krit, resistent gegen Gepanzert und Normal',
    color: '#ced4da',
  },
  sturmspitz: {
    name: 'Himmelssturm-Spitz',
    overrides: {
      abilities: [
        { type: 'MASSIVE_DAMAGE', traits: ['AIRBORNE', 'ARMORED'] },
        { type: 'CRIT', chance: 0.35 },
        { type: 'KNOCKBACK', chance: 0.7, traits: ['AIRBORNE', 'ARMORED'] },
      ],
    },
    summary: 'Himmelssturm: 3× gegen Fliegend und Gepanzert',
    color: '#99e9f2',
  },
  saebelzahn: {
    name: 'Ur-Säbelzahn',
    overrides: {
      abilities: [
        { type: 'MASSIVE_DAMAGE', traits: ['FELINE'] },
        { type: 'SLOW', chance: 0.5, traits: ['NORMAL', 'FELINE'] },
      ],
    },
    summary: 'Urzeit-Instinkt: 3× gegen Katzen, 50 % Verlangsamen',
    color: '#ffa94d',
  },
  mammut: {
    name: 'Ur-Mammut',
    overrides: {
      abilities: [
        { type: 'MASSIVE_DAMAGE', traits: ['BOSS'] },
        { type: 'WAVE_IMMUNE' },
        { type: 'RESISTANT', traits: ['BOSS'] },
      ],
    },
    summary: 'Urkraft: resistent gegen Bosse',
    color: '#a5d8ff',
  },
  raptor: {
    name: 'Sternen-Raptor',
    overrides: {
      abilities: [{ type: 'CRIT', chance: 0.45 }, { type: 'MASSIVE_DAMAGE', traits: ['BOSS'] }],
    },
    summary: 'Sternenkrallen: 45 % Krit, 3× gegen Bosse',
    color: '#8ce99a',
  },
  trex: {
    name: 'Meteor-Rex',
    overrides: {
      abilities: [
        { type: 'MASSIVE_DAMAGE', traits: ['BOSS', 'ARMORED'] },
        { type: 'WAVE_IMMUNE' },
        { type: 'CRIT', chance: 0.25 },
      ],
    },
    summary: 'Meteorbrüllen: 3× gegen Bosse und Gepanzert, 25 % Krit',
    color: '#ff6b6b',
  },
  cyberpinscher: {
    name: 'Quanten-Pinscher',
    overrides: {
      areaAttack: true,
      abilities: [{ type: 'CRIT', chance: 0.4 }, { type: 'STRONG_AGAINST', traits: ['ARMORED', 'FELINE', 'AIRBORNE'] }],
    },
    summary: 'Quantenlaser: Flächenangriff, stark gegen Gepanzert, Katze und Fliegend',
    color: '#4dabf7',
  },
  anubis: {
    name: 'Ewiger Anubis',
    overrides: {
      abilities: [
        { type: 'FREEZE', chance: 1, traits: ['BOSS', 'FELINE', 'AIRBORNE'] },
        { type: 'MASSIVE_DAMAGE', traits: ['BOSS', 'FELINE'] },
        { type: 'WAVE_IMMUNE' },
        { type: 'CRIT', chance: 0.2 },
      ],
    },
    summary: 'Ewigkeitsstrahl: friert jetzt auch Fliegend ein, 20 % Krit',
    color: '#748ffc',
  },
  fenrir: {
    name: 'Götterdämmerungs-Fenrir',
    overrides: {
      areaAttack: true,
      abilities: [{ type: 'CRIT', chance: 0.8 }, { type: 'STATUS_IMMUNE' }, { type: 'WAVE_IMMUNE' }],
    },
    summary: 'Weltenbiss: Flächenangriff, 80 % Krit, immun gegen Druckwellen',
    color: '#22d3ee',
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
  legend: { gold: 4, rainbow: 2 },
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
  /** Elite-Katzen stoßen jeden getroffenen Hund so weit zurück. */
  felinePushback: 80,
} as const;

/** Höchstzahl eigener Hunde gleichzeitig auf dem Feld: Qualität statt Masse. */
export const MAX_PLAYER_UNITS = 15;

/** Eskalation: Nach `after` Sekunden Kampagnen-Kampf erscheint der Schatten-Sensenmann-Kater. */
export const SUDDEN_DEATH = {
  after: 180,
  /** Ab hier warnt der Kampf vor dem Sensenmann. */
  warnAt: 150,
  kind: 'sensenkater',
} as const;

/** Schutzwelle, die mit jedem Boss-Auftritt per Basis-HP-Schwelle anrückt. */
export const BOSS_ESCORT = {
  /** Schnelle Angreifer aus dem Gegner-Pool der Stage. */
  fast: 3,
  /** Gepanzerte Blocker. */
  armored: 2,
  /** Sekunden zwischen zwei Begleitern. */
  gap: 0.35,
  /** Blocker, falls die Stage keinen gepanzerten Gegner kennt. */
  fallbackArmored: 'blechtonne',
  /** Angreifer, falls die Stage keinen schnellen Gegner kennt. */
  fallbackFast: 'strassenkater',
} as const;
