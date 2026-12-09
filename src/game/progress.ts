import {
  ATTACHMENTS,
  ATTACHMENT_ORDER,
  DECK_SIZE,
  DEFAULT_DECK,
  DOGS,
  DOG_ORDER,
  ENEMIES,
  DOG_TAG_ORDER,
  EVOLUTION_LEVEL,
  MAX_ATTACHMENT_LEVEL,
  STARTER_DOGS,
  TRUE_FORM_LEVEL,
  TRUE_FORM_TAG_COST,
} from './config';
import { DAILY_DAYS, isValidDateString } from './daily';
import { kennelNameError, normalizeKennelName, sanitizeKennelName } from './kennel';
import { DOJO_RANKS, dojoRankForScore, type DojoRank, type DojoRankId } from './dojo';
import {
  ALPHA_FIRST_WORLD,
  ALPHA_UNLOCK_PRESTIGE,
  LEGACY_STAGE_MAP,
  REWARD_RULES,
  STAGES,
  STAGE_IDS,
  STAR_LEVEL_INFO,
  TREASURE_FIND_CHANCE,
  computeWorldBonuses,
  starMagnification,
  isAlphaWorld,
  getStage,
  isStageId,
  stageFirstClearTags,
  rollTreasure,
  stageEnemies,
  worldStages,
  type ArenaDef,
  type StageDef,
  type StarLevel,
  type TreasureCollection,
  type TreasureQuality,
  type WorldBonuses,
} from '../data/stages';
import type { EventStageDef } from '../data/events';
import { ARENA, arenaWinBones, nextLocalRating, type ArenaDefenseEntry, type ArenaResult } from './arena';
import { isSeasonId, mergeSeasonRecord, type SeasonRecord, type SeasonReward } from './season';
import {
  CLAN,
  addWeeklyPoints,
  chestReward,
  clanNameError,
  clanTagError,
  isClanColor,
  normalizeClanName,
  normalizeClanTag,
  sanitizeLocalClan,
  type ChestTier,
  type LocalClan,
} from './clan';
import type { AttachmentId, CrazedDogId, DogForm, DogId, DogTagKind, EnemyId, GameMode, StageId, WorldNumber } from './types';
import { isLoreId, type LoreId } from '../data/lore';
import { COMIC_ORDER, COMIC_TRIGGER_STAGE, type ComicId } from '../data/comics';
import { TOWER_FLOOR_COUNT, isTowerMonthId } from '../data/towerFloors';
import { boosterCost, isBoosterAvailable, type BoosterId } from './boosters';
import { FEATURE_ORDER, earnedFeatures, isFeatureUnlocked, type FeatureId } from './features';
import { DEFAULT_HOUSE_SKIN, HOUSE_SKINS, HOUSE_SKIN_ORDER, isHouseSkinId, type HouseSkinId } from './houseSkins';
import {
  PRESTIGE,
  PRESTIGE_UPGRADE_ORDER,
  createPrestigeUpgrades,
  crystalYield,
  dogLevelCapFor,
  newGamePlusMultiplier,
  prestigeEffects,
  prestigeUpgradeCost,
  sanitizePrestigeLevel,
  type CrystalYield,
  type PrestigeUpgradeId,
  type PrestigeUpgrades,
} from './prestige';
import {
  MAX_TECH_LEVEL,
  RANK_STEP,
  SHRINE_DONATIONS,
  SHRINE_MAX_LEVEL,
  TECH_ORDER,
  rankBonePacks,
  rankBonuses,
  shrineLevelFor,
  shrineTagBonus,
  techUpgradeCost,
  tieredUpgradeCost,
  treasureNoseBonus,
  xpCollarMultiplier,
  type RankMilestone,
  type TechId,
} from './economy';

/**
 * Meta-Fortschritt zwischen den Kämpfen: XP, Goldene Knochen, Hunde-Besitz, Level,
 * Formen, Deck und geschaffte Stages. Reine Datenlogik ohne DOM-Zugriff;
 * das Speichern übernimmt src/storage.ts, das Kapsel-Ziehen src/game/gacha.ts.
 */

/** So viele Bonus-Level aus Duplikaten kann ein Hund höchstens sammeln. */
export const MAX_PLUS_LEVEL = 10;
/** Startgeschenk neuer Spielstände: reicht für zwei Einzelziehungen zum Reinschnuppern. */
export const START_BONES = 300;

/** Hunde-Level oder eine Technologie im Labor. */
export type UpgradeKey = DogId | TechId;

export interface UpgradeLevels {
  dogs: Record<DogId, number>;
  /** Hundehütten-Panzerung (Hütten-HP), Stufe 1 bis MAX_TECH_LEVEL. */
  house: number;
  /** Fressnapf-Turbo (Leckerli-Regeneration), Stufe 1 bis MAX_TECH_LEVEL. */
  regen: number;
  /** Leckerli-Silo, Stufe 0 bis MAX_TECH_LEVEL. */
  silo: number;
  /** Wissenschafts-Halsband, Stufe 0 bis MAX_TECH_LEVEL. */
  xpCollar: number;
  /** Schatz-Spürnase, Stufe 0 bis MAX_TECH_LEVEL. */
  treasureNose: number;
  /** Turm-Kühlung, Stufe 0 bis MAX_TECH_LEVEL. */
  towerCooling: number;
}

export interface Progress {
  xp: number;
  /** Goldene Knochen, die Währung für Kapseln. */
  bones: number;
  upgrades: UpgradeLevels;
  /** Bonus-Level aus Duplikaten; zählen für Werte und Evolution mit. */
  plusLevels: Record<DogId, number>;
  /** Hunde, die der Spieler besitzt. */
  owned: DogId[];
  /** Noch nicht eingelöste Duplikate je Hund. */
  spares: Record<DogId, number>;
  /** Auf 1★ geschaffte Stages (der Name stammt aus der Zeit vor den Sterne-Stufen und bleibt für alte Stände). */
  clearedStages: StageId[];
  /** Auf 2★ geschaffte Stages. */
  clearedStagesStar2: StageId[];
  /** Auf 3★ geschaffte Stages. */
  clearedStagesStar3: StageId[];
  /**
   * Ausgerüstete Hunde des aktiven Deck-Presets in Slot-Reihenfolge, 1 bis DECK_SIZE Stück. Bleibt als eigenes Feld
   * erhalten, damit ältere Spielversionen und alle Kampf-Modi das Deck unverändert lesen; jede Änderung schreibt
   * gleichzeitig in deckPresets[activePresetIndex].
   */
  deck: DogId[];
  /** Ab v13: drei speicherbare Decks mit eigenen Namen. */
  deckPresets: DeckPreset[];
  /** Ab v13: Index des aktiven Deck-Presets (0 bis 2). */
  activePresetIndex: number;
  /** Ab v13: Bereiche, für die das Freischalt-Banner schon gezeigt wurde. */
  featuresAnnounced: FeatureId[];
  /** Gewählte Form je Hund; 'evolved' wirkt erst ab EVOLUTION_LEVEL. */
  forms: Record<DogId, DogForm>;
  /** Bester Punktestand im Hundeschul-Dojo. */
  dojoHighscore: number;
  /** Dojo-Ränge, deren einmalige Prämie schon ausgezahlt wurde. */
  dojoRanks: DojoRankId[];
  /** Dojo-Bestenliste: die besten Durchgänge, absteigend nach Punkten. */
  dojoRuns: DojoRun[];
  /** Tag der letzten abgeholten Tagesbelohnung (YYYY-MM-DD), leer = noch nie. */
  lastClaimDate: string;
  /** Zuletzt gestempelter Tag der 7-Tage-Karte (1 bis 7), 0 = noch keiner. */
  dailyStep: number;
  /** Gefundene Welt-Schätze je Stage mit ihrer besten Qualität. */
  treasures: TreasureCollection;
  /** Öffentlicher Zwinger-Name für die globale Bestenliste; '' = noch nicht gewählt. */
  kennelName: string;
  /** Gesammelte Hundemarken je Art. */
  dogTags: Record<DogTagKind, number>;
  /** Hunde, deren True Form bereits mit Hundemarken freigeschaltet wurde. */
  trueForms: DogId[];
  /** Freigeschaltete Verrückte Hunde aus den Wochenend-Events. */
  crazedDogs: CrazedDogId[];
  /** Hütten-Aufsatz, mit dem der Spieler in den Kampf zieht. */
  selectedAttachment: AttachmentId;
  /** Ausbaustufe jedes Hütten-Aufsatzes (1 bis MAX_ATTACHMENT_LEVEL). */
  attachmentLevels: Record<AttachmentId, number>;
  /** Arena-Wertung; online bestätigt der Server jede Änderung, offline zählt der lokale Wert. */
  arenaRating: number;
  arenaWins: number;
  arenaLosses: number;
  /** Verteidigungs-Team in Spawn-Reihenfolge (leer = noch keins aufgestellt). */
  arenaDefense: DogId[];
  /** Beste Saison-Durchgänge der letzten Wochen, neueste zuerst. */
  seasonRecords: SeasonRecord[];
  /** Saisons, deren Platzierungs-Belohnung schon ausgezahlt wurde. */
  seasonClaims: string[];
  /** Gerächte Demo-Angriffe aus dem Offline-Verteidigungs-Log. */
  arenaAvenged: string[];
  /** Rudel im Offline-Modus (gegründet oder Demo-Rudel); online gilt das Rudel auf dem Server. */
  localClan: LocalClan | null;
  /** Wochen, deren Sonntags-Truhe schon geöffnet wurde. */
  clanChestClaims: string[];
  /** Höchster Zwinger-Rang-Meilenstein, dessen Knochenpaket schon ausgezahlt wurde. */
  rankRewardsPaid: number;
  /** Insgesamt am XP-Opferschrein gespendete XP. */
  shrineXp: number;
  /** Gekaufte Hundehütten-Skins; die Standard-Hütte ist immer dabei. */
  houseSkins: HouseSkinId[];
  /** Ausgerüsteter Hütten-Skin. */
  houseSkin: HouseSkinId;
  /** Anzahl der Alpha-Wiedergeburten (New Game+), 0 = noch keine. */
  prestigeLevel: number;
  /** Unverbrauchte Alpha-Kristalle für den Prestige-Skillbaum. */
  alphaCrystals: number;
  /** Stufen der dauerhaften Prestige-Upgrades (0 bis PRESTIGE.maxUpgradeLevel), überstehen jede Wiedergeburt. */
  prestigeUpgrades: PrestigeUpgrades;
  /**
   * True-Form-Rechte aus früheren Durchläufen: Diese Hunde bekommen ihre True Form ohne neue Hundemarken
   * zurück, sobald sie wieder das Gesamtlevel TRUE_FORM_LEVEL erreichen.
   */
  trueFormRights: DogId[];
  /** Ab v14: Gegner, die dem Spieler schon einmal begegnet sind (schaltet ihre Lexikon-Akte frei). */
  encounteredEnemies: EnemyId[];
  /** Ab v14: Lexikon-Einträge, deren Knochen-Belohnung schon abgeholt wurde. */
  claimedLoreIds: LoreId[];
  /** Ab v14: Story-Comics, die schon gezeigt wurden (starten dann nicht mehr von selbst). */
  seenComics: ComicId[];
  /** Ab v14: Kalendermonat (YYYY-MM) des aktuellen Kratzbaum-Turm-Durchgangs; '' = noch nie betreten. */
  towerMonthId: string;
  /** Ab v14: Etage, auf der der Turm in diesem Monat weitergeht (1 bis 50). */
  towerCurrentFloor: number;
  /** Ab v14: true, sobald im aktuellen Durchgang auch Etage 50 bezwungen ist. */
  towerFinished: boolean;
  /** Ab v14: ausgezahlte Turm-Meilensteine als „YYYY-MM:Etage“; je Kalendermonat zahlt jeder Meilenstein einmal. */
  towerMilestonesPaid: string[];
  /** Ab v14: Monate, in denen alle 50 Etagen bezwungen wurden (Turm-Bezwinger-Abzeichen). */
  towerConquests: string[];
}

/** Höchster speicherbarer Dojo-Punktestand: passt in die Integer-Spalten der Bestenlisten. */
export const MAX_DOJO_SCORE = 2_000_000_000;

/** Ein speicherbares Deck mit Namen. */
export interface DeckPreset {
  name: string;
  dogs: DogId[];
}

export const DECK_PRESET_COUNT = 3;
export const DECK_PRESET_NAME_MAX = 20;
export const DEFAULT_PRESET_NAMES: ReadonlyArray<string> = ['Allrounder', 'Anti-Metall', 'Dojo / Boss'];

/** Drei Presets, alle mit demselben Startdeck. */
function presetsFromDeck(deck: ReadonlyArray<DogId>): DeckPreset[] {
  return DEFAULT_PRESET_NAMES.map((name) => ({ name, dogs: [...deck] }));
}

/** Alle Verrückten Hunde, die es geben kann. */
export const CRAZED_DOG_IDS: ReadonlyArray<CrazedDogId> = ['crazed_dackel', 'crazed_mops', 'crazed_windhund'];

export function isCrazedDog(id: DogId): id is CrazedDogId {
  return (CRAZED_DOG_IDS as ReadonlyArray<DogId>).includes(id);
}

/** So viele Durchgänge merkt sich die Dojo-Bestenliste. */
export const DOJO_RUNS_KEPT = 5;

/** Ein Eintrag der Dojo-Bestenliste. */
export interface DojoRun {
  score: number;
  wave: number;
  rank: DojoRankId;
  /** Das Deck dieses Durchgangs in Slot-Reihenfolge. */
  deck: DogId[];
  /** Zeitpunkt als ISO-Text. */
  date: string;
}

/** Dojo-Zeugnis: Ergebnis und Belohnung eines Durchgangs. */
export interface DojoReport {
  run: DojoRun;
  /** Platz in der Bestenliste (1-basiert), oder null, wenn es nicht für die Liste reicht. */
  place: number | null;
  score: number;
  wave: number;
  rank: DojoRank;
  newHighscore: boolean;
  /** Bestwert vor diesem Durchgang. */
  previousHighscore: number;
  /** Ränge, die mit diesem Durchgang zum ersten Mal erreicht wurden. */
  newRanks: DojoRank[];
  xp: number;
  /** Knochen insgesamt, einschließlich der einmaligen Rang-Prämien und des Dojo-Boosts. */
  bones: number;
  /** Knochen-Faktor dieses Durchgangs: 2 am Dojo-Boost-Mittwoch, sonst 1. */
  boneFactor: number;
}

/** Was die Engine für einen Kampf wissen muss. */
export interface BattleSetup {
  mode: GameMode;
  /** Kampagnen-Stage oder die Dojo-Arena. */
  stage: ArenaDef;
  /** Wirksame Level: bei Hunden Level plus Bonus-Level. */
  upgrades: UpgradeLevels;
  deck: DogId[];
  /** Form, in der jeder Hund tatsächlich antritt. */
  forms: Record<DogId, DogForm>;
  /** Dauerhafte Welt-Boni aus den gesammelten Schätzen. */
  bonuses: WorldBonuses;
  /** Hütten-Aufsatz für diesen Kampf mit seiner Ausbaustufe. */
  attachment: { id: AttachmentId; level: number };
  /** Arena: Verteidigungs-Team des Gegners in Spawn-Reihenfolge. */
  arenaDefense?: ReadonlyArray<ArenaDefenseEntry>;
  /** Für diesen Kampf gekaufte Kampf-Booster. */
  boosters?: ReadonlyArray<BoosterId>;
  /** Design der eigenen Hütte; fehlt = Standard-Hundehütte. */
  houseSkin?: HouseSkinId;
  /**
   * New Game+: Prestige-Stufe des Spielers, nur bei Kampagnen-Stages gesetzt. Jede Stufe gibt allen Gegnern
   * und Bossen der Stage +20 % HP und Angriff; fehlt oder 0 = keine Verstärkung.
   */
  newGamePlus?: number;
  /** Ob die kostenlose Auto-Rudel-CPU in diesem Kampf eingeschaltet werden darf (ab Stage 1-3). */
  autoPilotAvailable?: boolean;
}

/** Ein Schatz-Fund nach einem Sieg. */
export interface TreasureFind {
  stage: StageId;
  quality: TreasureQuality;
  /** Qualität, die vorher schon im Besitz war; null = erster Fund dieses Schatzes. */
  previous: TreasureQuality | null;
  /** true, wenn der Fund besser ist als der bisherige und ihn ersetzt. */
  improved: boolean;
}

export interface BattleReward {
  xp: number;
  bones: number;
  firstClear: boolean;
  /** Basis-Hund, den dieser Sieg freigeschaltet hat. */
  unlockedDog: DogId | null;
  /** Gefundener Welt-Schatz oder null. */
  treasure: TreasureFind | null;
  /** Hundemarken aus Event-Kämpfen; leer in der Kampagne. */
  dogTags: Partial<Record<DogTagKind, number>>;
}

const DOG_BASE_COST: Record<DogId, number> = {
  dackel: 30,
  mops: 40,
  windhund: 50,
  chihuahua: 45,
  pudel: 65,
  bernhardiner: 80,
  shiba: 55,
  dalmatiner: 75,
  husky: 75,
  cerberus: 110,
  goldwachhund: 90,
  donnerterrier: 55,
  felsdogge: 80,
  sturmspitz: 105,
  saebelzahn: 55,
  mammut: 85,
  raptor: 75,
  trex: 115,
  cyberpinscher: 80,
  anubis: 130,
  fenrir: 130,
  crazed_dackel: 45,
  crazed_mops: 55,
  crazed_windhund: 65,
};

function dogRecord<T>(value: (id: DogId) => T): Record<DogId, T> {
  const record = {} as Record<DogId, T>;
  for (const id of DOG_ORDER) record[id] = value(id);
  return record;
}

export function createDefaultUpgrades(): UpgradeLevels {
  return { dogs: dogRecord(() => 1), house: 1, regen: 1, silo: 0, xpCollar: 0, treasureNose: 0, towerCooling: 0 };
}

export function createDefaultForms(): Record<DogId, DogForm> {
  return dogRecord(() => 'normal' as DogForm);
}

function tagRecord(value: (kind: DogTagKind) => number): Record<DogTagKind, number> {
  const record = {} as Record<DogTagKind, number>;
  for (const kind of DOG_TAG_ORDER) record[kind] = value(kind);
  return record;
}

function attachmentRecord(value: (id: AttachmentId) => number): Record<AttachmentId, number> {
  const record = {} as Record<AttachmentId, number>;
  for (const id of ATTACHMENT_ORDER) record[id] = value(id);
  return record;
}

export function createDefaultProgress(): Progress {
  return {
    xp: 0,
    bones: START_BONES,
    upgrades: createDefaultUpgrades(),
    plusLevels: dogRecord(() => 0),
    owned: [...STARTER_DOGS],
    spares: dogRecord(() => 0),
    clearedStages: [],
    clearedStagesStar2: [],
    clearedStagesStar3: [],
    deck: [...DEFAULT_DECK],
    deckPresets: presetsFromDeck(DEFAULT_DECK),
    activePresetIndex: 0,
    featuresAnnounced: [],
    forms: createDefaultForms(),
    dojoHighscore: 0,
    dojoRanks: [],
    dojoRuns: [],
    lastClaimDate: '',
    dailyStep: 0,
    treasures: {},
    kennelName: '',
    dogTags: tagRecord(() => 0),
    trueForms: [],
    crazedDogs: [],
    selectedAttachment: 'bell',
    attachmentLevels: attachmentRecord(() => 1),
    arenaRating: ARENA.startRating,
    arenaWins: 0,
    arenaLosses: 0,
    arenaDefense: [],
    seasonRecords: [],
    seasonClaims: [],
    arenaAvenged: [],
    localClan: null,
    clanChestClaims: [],
    rankRewardsPaid: 0,
    shrineXp: 0,
    houseSkins: [DEFAULT_HOUSE_SKIN],
    houseSkin: DEFAULT_HOUSE_SKIN,
    prestigeLevel: 0,
    alphaCrystals: 0,
    prestigeUpgrades: createPrestigeUpgrades(),
    trueFormRights: [],
    encounteredEnemies: [],
    claimedLoreIds: [],
    seenComics: [],
    towerMonthId: '',
    towerCurrentFloor: 1,
    towerFinished: false,
    towerMilestonesPaid: [],
    towerConquests: [],
  };
}

/** Setzt den Zwinger-Namen; null, wenn er ungültig ist. */
export function setKennelName(progress: Progress, raw: string): Progress | null {
  const name = normalizeKennelName(raw);
  if (kennelNameError(name) !== null) return null;
  return { ...progress, kennelName: name };
}

/**
 * Welt-Boni aus den Schätzen plus die dauerhaften Boni der erreichten Zwinger-Rang-Meilensteine
 * und des ausgerüsteten Hütten-Skins.
 */
export function battleBonuses(progress: Progress): WorldBonuses {
  const world = computeWorldBonuses(progress.treasures);
  const rank = rankBonuses(kennelRank(progress));
  const skin = HOUSE_SKINS[progress.houseSkin];
  const alpha = prestigeEffects(progress.prestigeUpgrades);
  return {
    ...world,
    regen: world.regen + alpha.regen,
    startTreats: world.startTreats + rank.startTreats + alpha.startTreats,
    dogHp: world.dogHp + rank.dogHp + alpha.dogPower,
    dogAtk: world.dogAtk + rank.dogAtk + alpha.dogPower,
    critDamage: world.critDamage + skin.critDamage,
    cooldown: world.cooldown * (1 - skin.cooldown),
  };
}

// ---------------------------------------------------------------- Hütten-Design

/** Kauft einen Hütten-Skin und rüstet ihn gleich aus; null, wenn er schon gehört oder die Knochen fehlen. */
export function buyHouseSkin(progress: Progress, id: HouseSkinId): Progress | null {
  if (progress.houseSkins.includes(id)) return null;
  const cost = HOUSE_SKINS[id].cost;
  if (progress.bones < cost) return null;
  return { ...progress, bones: progress.bones - cost, houseSkins: [...progress.houseSkins, id], houseSkin: id };
}

/** Rüstet einen gekauften Hütten-Skin aus; null, wenn er nicht im Besitz ist. */
export function selectHouseSkin(progress: Progress, id: HouseSkinId): Progress | null {
  if (!progress.houseSkins.includes(id)) return null;
  return { ...progress, houseSkin: id };
}

// ---------------------------------------------------------------- Zwinger-Rang

/** Zwinger-Rang: Summe der Gesamtlevel aller eigenen Hunde. */
export function kennelRank(progress: Progress): number {
  return progress.owned.reduce((sum, id) => sum + totalDogLevel(progress, id), 0);
}

/**
 * Die kostenlose Auto-Rudel-CPU ist frei, sobald Stage 1-3 geschafft ist, oder im Test-Modus „Alle Menüs sofort
 * entsperren“. Nach einer Wiedergeburt bleibt sie frei, obwohl die Kampagne von vorn beginnt.
 */
export function isAutoPilotUnlocked(progress: Progress, unlockAll = false): boolean {
  return isFeatureUnlocked(progress, 'autoPilot', unlockAll);
}

/** Ergebnis der automatischen Meilenstein-Auszahlung. */
export interface RankPayout {
  progress: Progress;
  /** Neu ausgezahlte Knochenpakete (leer, wenn nichts fällig war). */
  packs: RankMilestone[];
}

/** Zahlt alle fälligen Knochenpakete der Zwinger-Rang-Meilensteine aus; jedes Paket genau einmal. */
export function payRankRewards(progress: Progress): RankPayout {
  const rank = kennelRank(progress);
  const packs = rankBonePacks(progress.rankRewardsPaid, rank);
  if (packs.length === 0) return { progress, packs };
  return {
    progress: {
      ...progress,
      bones: progress.bones + packs.reduce((sum, pack) => sum + pack.amount, 0),
      rankRewardsPaid: packs[packs.length - 1].rank,
    },
    packs,
  };
}

// ---------------------------------------------------------------- XP-Opferschrein

export function shrineLevel(progress: Progress): number {
  return shrineLevelFor(progress.shrineXp);
}

/** Spendet XP am Schrein; null, wenn die XP fehlen, die Stufe unbekannt ist oder der Schrein schon voll ist. */
export function donateToShrine(progress: Progress, amount: number): Progress | null {
  if (!SHRINE_DONATIONS.includes(amount) || progress.xp < amount) return null;
  if (shrineLevel(progress) >= SHRINE_MAX_LEVEL) return null;
  return { ...progress, xp: progress.xp - amount, shrineXp: progress.shrineXp + amount };
}

// ---------------------------------------------------------------- Kampf-Booster

/**
 * Bezahlt die Booster für den nächsten Kampf. Liefert null, wenn ein Booster doppelt gewählt ist,
 * in diesem Kampf nicht wirken kann oder die Goldenen Knochen nicht reichen.
 */
export function buyBoosters(progress: Progress, boosters: ReadonlyArray<BoosterId>, stageBattle: boolean): Progress | null {
  if (new Set(boosters).size !== boosters.length) return null;
  if (boosters.some((id) => !isBoosterAvailable(id, stageBattle))) return null;
  const cost = boosterCost(boosters);
  if (progress.bones < cost) return null;
  return { ...progress, bones: progress.bones - cost };
}

/** XP-Faktor aus dem Wissenschafts-Halsband. */
/** XP-Multiplikator aus XP-Halsband, Hütten-Skin und der Alpha-Weisheit des Prestige-Skillbaums. */
export function xpFactor(progress: Progress): number {
  const base = xpCollarMultiplier(progress.upgrades.xpCollar) + HOUSE_SKINS[progress.houseSkin].xp;
  return base * prestigeEffects(progress.prestigeUpgrades).xp;
}

/** Knochen aus Stages und Dojo mit dem Knochen-Instinkt des Prestige-Skillbaums. */
function scaleBones(progress: Progress, bones: number): number {
  return Math.round(bones * prestigeEffects(progress.prestigeUpgrades).bones);
}

/**
 * Fundchance für Welt-Schätze bei Wiederholungs-Siegen, erhöht durch die Schatz-Spürnase und den
 * Schatz-Magneten des Prestige-Skillbaums (höchstens 100 %).
 */
export function treasureFindChance(progress: Progress): number {
  const magnet = prestigeEffects(progress.prestigeUpgrades).treasureChance;
  return Math.min(1, TREASURE_FIND_CHANCE + treasureNoseBonus(progress.upgrades.treasureNose) + magnet);
}

export function scaleXp(progress: Progress, xp: number): number {
  return Math.round(xp * xpFactor(progress));
}

// ---------------------------------------------------------------- Level und Werte

/** Bis zu diesem Gesamtlevel steigen HP und Schaden voll, danach nur noch halb so stark. */
export const SOFT_CAP_LEVEL = 30;
/** Zuwachs je Level bis zum Soft-Cap (+10 %). */
export const FULL_LEVEL_GAIN = 0.1;
/** Zuwachs je Level ab Level 31 (+5 %). */
export const SOFT_LEVEL_GAIN = 0.05;

/**
 * HP und Schaden eines Hundes: +10 % pro Level bis Level 30, ab Level 31 nur noch +5 % pro Level.
 * Der große Sprung jenseits von Level 30 kommt damit von der True Form ab Level 35.
 */
export function dogStatMultiplier(level: number): number {
  const full = Math.min(level, SOFT_CAP_LEVEL) - 1;
  const reduced = Math.max(0, level - SOFT_CAP_LEVEL);
  return 1 + FULL_LEVEL_GAIN * full + SOFT_LEVEL_GAIN * reduced;
}

export function isTechKey(key: UpgradeKey): key is TechId {
  return (TECH_ORDER as ReadonlyArray<string>).includes(key);
}

/** Gekauftes Hunde-Level bzw. Stufe einer Technologie. */
export function getUpgradeLevel(upgrades: UpgradeLevels, key: UpgradeKey): number {
  return isTechKey(key) ? upgrades[key] : upgrades.dogs[key];
}

/** Gesamtlevel eines Hundes: gekauftes Level plus Bonus-Level. */
/** Höchstes Gesamtlevel eines Hundes in diesem Spielstand: 50, plus 5 je Prestige-Stufe. */
export function dogLevelCap(progress: Pick<Progress, 'prestigeLevel'>): number {
  return dogLevelCapFor(progress.prestigeLevel);
}

export function totalDogLevel(progress: Progress, id: DogId): number {
  return progress.upgrades.dogs[id] + progress.plusLevels[id];
}

/** Level, mit denen die Engine rechnet: bei Hunden das Gesamtlevel. */
export function battleUpgrades(progress: Progress): UpgradeLevels {
  return {
    dogs: dogRecord((id) => totalDogLevel(progress, id)),
    house: progress.upgrades.house,
    regen: progress.upgrades.regen,
    silo: progress.upgrades.silo,
    xpCollar: progress.upgrades.xpCollar,
    treasureNose: progress.upgrades.treasureNose,
    towerCooling: progress.upgrades.towerCooling,
  };
}

/**
 * XP-Kosten für das nächste Level eines Hundes bzw. die nächste Stufe einer Technologie; null am Maximum.
 * Hunde zahlen nach ihrem Gesamtlevel: Bonus-Level aus Duplikaten überspringen die günstigen Stufen,
 * und bei Level 50 ist Schluss.
 */
export function upgradeCost(progress: Progress, key: UpgradeKey): number | null {
  if (isTechKey(key)) return techUpgradeCost(key, progress.upgrades[key]);
  const total = totalDogLevel(progress, key);
  if (total >= dogLevelCap(progress)) return null;
  return tieredUpgradeCost(DOG_BASE_COST[key], total);
}

/** Kauft ein Upgrade und liefert den neuen Fortschritt, oder null, wenn es nicht geht. */
export function purchaseUpgrade(progress: Progress, key: UpgradeKey): Progress | null {
  if (!isTechKey(key) && !progress.owned.includes(key)) return null;
  const cost = upgradeCost(progress, key);
  if (cost === null || progress.xp < cost) return null;
  const upgrades: UpgradeLevels = { ...progress.upgrades, dogs: { ...progress.upgrades.dogs } };
  if (isTechKey(key)) upgrades[key] += 1;
  else upgrades.dogs[key] += 1;
  return { ...progress, xp: progress.xp - cost, upgrades };
}

// ---------------------------------------------------------------- Evolution

export function isEvolutionUnlocked(progress: Progress, id: DogId): boolean {
  return totalDogLevel(progress, id) >= EVOLUTION_LEVEL;
}

/** Der Hund hat das Gesamtlevel für die True Form erreicht (unabhängig von den Hundemarken). */
export function isTrueFormLevelReached(progress: Progress, id: DogId): boolean {
  return totalDogLevel(progress, id) >= TRUE_FORM_LEVEL;
}

/**
 * Die True Form ist freigeschaltet und steht zur Wahl. Neue True Forms gibt es nur ab Gesamtlevel 35
 * (unlockTrueForm prüft das); früher unter Level 35 freigeschaltete bleiben ihrem Spielstand erhalten.
 * Nach einer Alpha-Wiedergeburt kehrt eine True Form mit Recht aus dem Vorlauf ab Level 35 von selbst zurück.
 */
export function isTrueFormUnlocked(progress: Progress, id: DogId): boolean {
  if (progress.trueForms.includes(id)) return true;
  return hasTrueFormRight(progress, id) && isTrueFormLevelReached(progress, id);
}

/** Der Hund hat seine True Form in einem früheren Durchlauf schon freigeschaltet. */
export function hasTrueFormRight(progress: Progress, id: DogId): boolean {
  return progress.trueFormRights.includes(id);
}

/** Hundemarken, die das Freischalten der True Form dieses Hundes kostet. */
export function trueFormCost(id: DogId): Partial<Record<DogTagKind, number>> {
  return TRUE_FORM_TAG_COST[DOGS[id].rarity];
}

/** Ob der Spieler genug Hundemarken für die True Form dieses Hundes hat. */
export function hasTagsForTrueForm(progress: Progress, id: DogId): boolean {
  const cost = trueFormCost(id);
  return DOG_TAG_ORDER.every((kind) => progress.dogTags[kind] >= (cost[kind] ?? 0));
}

/**
 * Schaltet die True Form frei, zieht die Hundemarken ab und wählt sie direkt aus.
 * Liefert null, wenn der Hund fehlt, das Level nicht reicht, die Marken fehlen oder sie schon frei ist.
 */
export function unlockTrueForm(progress: Progress, id: DogId): Progress | null {
  if (!progress.owned.includes(id) || isTrueFormUnlocked(progress, id) || hasTrueFormRight(progress, id)) return null;
  if (!isTrueFormLevelReached(progress, id) || !hasTagsForTrueForm(progress, id)) return null;
  const cost = trueFormCost(id);
  return {
    ...progress,
    dogTags: tagRecord((kind) => progress.dogTags[kind] - (cost[kind] ?? 0)),
    trueForms: [...progress.trueForms, id],
    forms: { ...progress.forms, [id]: 'true' },
  };
}

/** Ob eine Form für diesen Hund gerade wählbar ist. */
export function isFormAvailable(progress: Progress, id: DogId, form: DogForm): boolean {
  if (form === 'evolved') return isEvolutionUnlocked(progress, id);
  if (form === 'true') return isTrueFormUnlocked(progress, id);
  return true;
}

/** Form, in der ein Hund antritt: die gewählte, sofern sie freigeschaltet ist, sonst die nächstniedrigere. */
export function activeForm(progress: Progress, id: DogId): DogForm {
  const chosen = progress.forms[id];
  if (chosen === 'true' && isTrueFormUnlocked(progress, id)) return 'true';
  if ((chosen === 'true' || chosen === 'evolved') && isEvolutionUnlocked(progress, id)) return 'evolved';
  return 'normal';
}

export function activeForms(progress: Progress): Record<DogId, DogForm> {
  return dogRecord((id) => activeForm(progress, id));
}

/** Wechselt die Form eines Hundes; null, solange die Form nicht freigeschaltet ist. */
export function setDogForm(progress: Progress, id: DogId, form: DogForm): Progress | null {
  if (!isFormAvailable(progress, id, form)) return null;
  return { ...progress, forms: { ...progress.forms, [id]: form } };
}

// ---------------------------------------------------------------- Hundehütten-Aufsätze

/** XP-Kosten für den Ausbau eines Aufsatzes von level auf level + 1; null beim Maximal-Level. */
export function attachmentUpgradeCost(id: AttachmentId, level: number): number | null {
  if (level >= MAX_ATTACHMENT_LEVEL) return null;
  return Math.round((ATTACHMENTS[id].upgradeBaseCost * Math.pow(level, 1.2)) / 10) * 10;
}

/** Baut einen Aufsatz aus; null, wenn das Maximum erreicht ist oder die XP fehlen. */
export function purchaseAttachmentUpgrade(progress: Progress, id: AttachmentId): Progress | null {
  const level = progress.attachmentLevels[id];
  const cost = attachmentUpgradeCost(id, level);
  if (cost === null || progress.xp < cost) return null;
  return {
    ...progress,
    xp: progress.xp - cost,
    attachmentLevels: { ...progress.attachmentLevels, [id]: level + 1 },
  };
}

export function selectAttachment(progress: Progress, id: AttachmentId): Progress {
  return { ...progress, selectedAttachment: id };
}

/** Aufsatz und Ausbaustufe, mit denen der nächste Kampf läuft. */
export function battleAttachment(progress: Progress): BattleSetup['attachment'] {
  const id = progress.selectedAttachment;
  return { id, level: progress.attachmentLevels[id] };
}

// ---------------------------------------------------------------- Hundemarken

/** Schreibt Hundemarken gut (z. B. aus der Marken-Prüfung). */
export function addDogTags(progress: Progress, gained: Partial<Record<DogTagKind, number>>): Progress {
  return { ...progress, dogTags: tagRecord((kind) => progress.dogTags[kind] + Math.max(0, gained[kind] ?? 0)) };
}

// ---------------------------------------------------------------- Deck

/**
 * Nimmt einen Hund ins Deck oder setzt ihn auf die Bank.
 * Liefert null, wenn das Deck voll ist, der Hund fehlt oder der letzte Hund entfernt würde.
 */
export function toggleDeckDog(progress: Progress, id: DogId): Progress | null {
  if (progress.deck.includes(id)) {
    if (progress.deck.length <= 1) return null;
    return withActiveDeck(progress, progress.deck.filter((dog) => dog !== id));
  }
  if (!progress.owned.includes(id) || progress.deck.length >= DECK_SIZE) return null;
  return withActiveDeck(progress, [...progress.deck, id]);
}

/** Setzt das Deck und speichert es zugleich im aktiven Preset. */
function withActiveDeck(progress: Progress, deck: DogId[]): Progress {
  const deckPresets = progress.deckPresets.map((preset, index) =>
    index === progress.activePresetIndex ? { ...preset, dogs: [...deck] } : preset,
  );
  return { ...progress, deck, deckPresets };
}

/** Wechselt auf ein anderes Deck-Preset; das bisherige bleibt so gespeichert, wie es ist. */
export function selectDeckPreset(progress: Progress, index: number): Progress | null {
  const preset = progress.deckPresets[index];
  if (!preset || preset.dogs.length === 0) return null;
  if (index === progress.activePresetIndex) return progress;
  return { ...progress, activePresetIndex: index, deck: [...preset.dogs] };
}

/** Name eines Presets: ohne Steuerzeichen, getrimmt, höchstens DECK_PRESET_NAME_MAX Zeichen; leer = Standardname. */
export function sanitizePresetName(raw: unknown, index: number): string {
  const fallback = DEFAULT_PRESET_NAMES[index] ?? `Deck ${index + 1}`;
  if (typeof raw !== 'string') return fallback;
  const name = Array.from(raw.replace(/\s+/g, ' ').replace(/[\u0000-\u001f\u007f]/g, '').trim())
    .slice(0, DECK_PRESET_NAME_MAX)
    .join('')
    .trim();
  return name || fallback;
}

/** Benennt ein Deck-Preset um. */
export function renameDeckPreset(progress: Progress, index: number, name: string): Progress | null {
  if (!progress.deckPresets[index]) return null;
  const deckPresets = progress.deckPresets.map((preset, position) =>
    position === index ? { ...preset, name: sanitizePresetName(name, index) } : preset,
  );
  return { ...progress, deckPresets };
}

/**
 * Ersetzt das ganze Deck (z. B. durch die Empfehlung) oder ändert die Reihenfolge.
 * Liefert null, wenn das Deck leer, zu groß, doppelt belegt ist oder fremde Hunde enthält.
 */
export function setDeck(progress: Progress, deck: ReadonlyArray<DogId>): Progress | null {
  if (deck.length === 0 || deck.length > DECK_SIZE) return null;
  if (new Set(deck).size !== deck.length) return null;
  if (deck.some((id) => !progress.owned.includes(id))) return null;
  return withActiveDeck(progress, [...deck]);
}

/** Schiebt einen Hund im Deck um eine Position nach vorn oder hinten (bestimmt seine Taste 1 bis 5). */
export function moveDeckDog(progress: Progress, id: DogId, direction: -1 | 1): Progress | null {
  const index = progress.deck.indexOf(id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= progress.deck.length) return null;
  const deck = [...progress.deck];
  [deck[index], deck[target]] = [deck[target], deck[index]];
  return withActiveDeck(progress, deck);
}

// ---------------------------------------------------------------- Duplikate

/** XP, die ein Duplikat beim Eintauschen bringt. */
export function duplicateXp(id: DogId): number {
  const rarity = DOGS[id].rarity;
  return rarity === 'legend' ? 2500 : rarity === 'ultra' ? 1000 : rarity === 'super' ? 400 : 150;
}

/** Ob ein Duplikat noch als Bonus-Level eingelöst werden kann (höchstens +10 und Gesamtlevel 50). */
export function canRedeemLevel(progress: Progress, id: DogId): boolean {
  return progress.plusLevels[id] < MAX_PLUS_LEVEL && totalDogLevel(progress, id) < dogLevelCap(progress);
}

/**
 * Löst ein Duplikat ein: 'level' gibt +1 Bonus-Level, 'xp' tauscht es gegen XP.
 * Liefert null, wenn kein Duplikat da ist oder das Bonus-Level schon am Maximum steht.
 */
export function redeemSpare(progress: Progress, id: DogId, choice: 'level' | 'xp'): Progress | null {
  if (progress.spares[id] <= 0) return null;
  const spares = { ...progress.spares, [id]: progress.spares[id] - 1 };
  if (choice === 'xp') return { ...progress, spares, xp: progress.xp + duplicateXp(id) };
  if (!canRedeemLevel(progress, id)) return null;
  return { ...progress, spares, plusLevels: { ...progress.plusLevels, [id]: progress.plusLevels[id] + 1 } };
}

// ---------------------------------------------------------------- Stages und Belohnungen

/** Auf der jeweiligen Sterne-Stufe geschaffte Stages. */
export function clearedAt(progress: Progress, star: StarLevel): ReadonlyArray<StageId> {
  if (star === 3) return progress.clearedStagesStar3;
  if (star === 2) return progress.clearedStagesStar2;
  return progress.clearedStages;
}

function withClearedAt(progress: Progress, star: StarLevel, cleared: StageId[]): Progress {
  if (star === 3) return { ...progress, clearedStagesStar3: cleared };
  if (star === 2) return { ...progress, clearedStagesStar2: cleared };
  return { ...progress, clearedStages: cleared };
}

/** Ob eine Welt auf allen 5 Stages einer Sterne-Stufe geschafft ist. */
export function isWorldCleared(progress: Progress, world: WorldNumber, star: StarLevel): boolean {
  const cleared = clearedAt(progress, star);
  return worldStages(world).every((stage) => cleared.includes(stage.id));
}

/** Die Alpha-Dimension (Welten 7 bis 12) ist ab Alpha-Prestige 1 offen und bleibt es bei jeder weiteren Wiedergeburt. */
export function isAlphaDimensionOpen(progress: Progress): boolean {
  return progress.prestigeLevel >= ALPHA_UNLOCK_PRESTIGE;
}

/** Ob eine Welt überhaupt betreten werden darf (Alpha-Welten erst ab Prestige 1). */
export function isWorldAccessible(progress: Progress, world: WorldNumber): boolean {
  return !isAlphaWorld(world) || isAlphaDimensionOpen(progress);
}

/** 2★ öffnet sich, wenn alle 5 Stages der Welt auf 1★ geschafft sind, 3★ nach allen 5 auf 2★. */
export function isStarUnlocked(progress: Progress, world: WorldNumber, star: StarLevel): boolean {
  if (!isWorldAccessible(progress, world)) return false;
  if (star === 1) return true;
  return isWorldCleared(progress, world, star === 3 ? 2 : 1);
}

/**
 * Eine Stage ist offen, wenn die Stage davor geschafft ist. Auf 1★ läuft die Kette durch die Erde (1-1 bis 6-5)
 * und getrennt davon durch die Alpha-Dimension, deren erste Stage ab Prestige 1 sofort offen ist.
 * Auf 2★ und 3★ beginnt die Kette in jeder Welt neu, sobald die Stufe freigeschaltet ist.
 */
export function isStageUnlocked(progress: Progress, stageId: StageId, star: StarLevel = 1): boolean {
  const index = STAGES.findIndex((stage) => stage.id === stageId);
  if (index < 0) return false;
  const stage = STAGES[index];
  if (!isWorldAccessible(progress, stage.world)) return false;
  if (star === 1) {
    if (index === 0 || isAlphaGate(stage)) return true;
    return progress.clearedStages.includes(STAGES[index - 1].id);
  }
  if (!isStarUnlocked(progress, stage.world, star)) return false;
  const previous = worldStages(stage.world).find((entry) => entry.number === stage.number - 1);
  return !previous || clearedAt(progress, star).includes(previous.id);
}

/**
 * Die Stage nach stageId auf derselben Sterne-Stufe, sofern sie schon spielbar ist; sonst null
 * (letzte Stage, gesperrte Welt oder Stufe). Grundlage für den Knopf „Nächstes Level“ nach einem Sieg.
 */
export function nextPlayableStage(progress: Progress, stageId: StageId, star: StarLevel = 1): StageDef | null {
  const index = STAGES.findIndex((stage) => stage.id === stageId);
  const next = index >= 0 ? STAGES[index + 1] : undefined;
  return next && isStageUnlocked(progress, next.id, star) ? next : null;
}

/** Erste Stage der Alpha-Dimension (7-1): Sie braucht keine Vorgänger-Stage, nur Prestige 1. */
export function isAlphaGate(stage: Pick<StageDef, 'world' | 'number'>): boolean {
  return stage.world === ALPHA_FIRST_WORLD && stage.number === 1;
}

/** Höchste geschaffte Sterne-Stufe einer Stage (0 = noch nicht geschafft). */
export function starsEarned(progress: Progress, stageId: StageId): 0 | StarLevel {
  if (progress.clearedStagesStar3.includes(stageId)) return 3;
  if (progress.clearedStagesStar2.includes(stageId)) return 2;
  return progress.clearedStages.includes(stageId) ? 1 : 0;
}

/**
 * Sieg: volle Stage-Belohnung an XP und Knochen, beim ersten Mal doppelt, dazu ggf. ein neuer Basis-Hund
 * und mit etwas Glück der Welt-Schatz der Stage (beim ersten Sieg garantiert).
 * Niederlage: Trostpreis bis zu 30 % der XP, je nach Schaden an der Gegner-Basis; keine Knochen, kein Schatz.
 * Auf 2★ und 3★ gibt es die einfache Stage-Belohnung, beim ersten Sieg auf der Stufe zusätzlich deren
 * Extra-Knochen und Hundemarken; der Schatz kann wie bei jedem Wiederholungs-Sieg gefunden werden.
 * Alle XP wachsen mit dem Wissenschafts-Halsband, die Fundchance mit der Schatz-Spürnase;
 * der 100%-Schatz-Radar macht aus jedem Sieg einen Gold-Fund.
 * `random` liefert Zahlen in [0, 1) und wird nur für den Schatz-Wurf benutzt.
 */
/** Pro Verzehnfachung der Gegner-Stärke empfiehlt das Radar so viele Hunde-Level mehr (natürlicher Log). */
const RECOMMENDED_LEVEL_PER_LOG = 13;

/**
 * Empfohlenes Durchschnitts-Level des Decks für eine Stage: wächst logarithmisch mit der Gegner-Stärke
 * (samt New-Game+-Verstärkung), von Level 1 bei 100 % bis zum Level-Cap der Prestige-Stufe.
 */
export function recommendedDeckLevel(stage: StageDef, star: StarLevel, prestigeLevel = 0): number {
  const threat = stageThreat(stage, star, prestigeLevel);
  const level = Math.ceil(1 + RECOMMENDED_LEVEL_PER_LOG * Math.log(threat));
  return Math.max(1, Math.min(dogLevelCapFor(prestigeLevel), level));
}

/** Gegner-Stärke einer Kampagnen-Stage als Faktor: Magnification der Sterne-Stufe mal New-Game+-Verstärkung. */
export function stageThreat(stage: StageDef, star: StarLevel, prestigeLevel = 0): number {
  return starMagnification(stage, star) * newGamePlusMultiplier(prestigeLevel);
}

/** Durchschnittliches Gesamtlevel (gekauft plus Bonus-Level) der Hunde im Deck, auf eine Stelle gerundet. */
export function deckAverageLevel(progress: Progress, deck: ReadonlyArray<DogId> = progress.deck): number {
  if (deck.length === 0) return 0;
  const sum = deck.reduce((total, id) => total + totalDogLevel(progress, id), 0);
  return Math.round((sum / deck.length) * 10) / 10;
}

/** XP für einen Stage-Sieg vor Boni: der erste Sieg voll, jede Wiederholung nur noch die Hälfte. */
export function stageWinXp(stage: StageDef, firstClear: boolean): number {
  return firstClear ? stage.xpReward : Math.round((stage.xpReward * REWARD_RULES.repeatXpShare) / 5) * 5;
}

/** Knochen für einen wiederholten Stage-Sieg, mindestens 1. */
export function repeatBones(stage: StageDef): number {
  return Math.max(1, Math.round(stage.boneReward * REWARD_RULES.repeatBoneShare));
}

export function computeBattleReward(
  progress: Progress,
  stage: StageDef,
  won: boolean,
  enemyBaseHpRatio: number,
  random: () => number = Math.random,
  star: StarLevel = 1,
  boosters: ReadonlyArray<BoosterId> = [],
): BattleReward {
  const radar = boosters.includes('treasureRadar');
  const findChance = treasureFindChance(progress);
  if (won && star > 1) {
    const firstClear = !clearedAt(progress, star).includes(stage.id);
    const bonus = STAR_LEVEL_INFO[star];
    const quality = radar ? 3 : rollTreasure(random, false, findChance);
    const previous = progress.treasures[stage.id] ?? null;
    return {
      xp: scaleXp(progress, stageWinXp(stage, firstClear)),
      bones: scaleBones(progress, firstClear ? bonus.firstClearBones : repeatBones(stage)),
      firstClear,
      unlockedDog: null,
      treasure:
        quality === null
          ? null
          : { stage: stage.id, quality, previous, improved: previous === null || quality > previous },
      dogTags: firstClear ? stageFirstClearTags(stage, star) : {},
    };
  }
  if (!won) {
    const damageDone = Math.max(0, Math.min(1, 1 - enemyBaseHpRatio));
    const consolation = stageWinXp(stage, false) * REWARD_RULES.lossXpShare * damageDone;
    return {
      xp: scaleXp(progress, Math.round(consolation / 5) * 5),
      bones: 0,
      firstClear: false,
      unlockedDog: null,
      treasure: null,
      dogTags: {},
    };
  }
  const firstClear = !progress.clearedStages.includes(stage.id);
  const unlock = stage.unlocksDog;
  const quality = radar ? 3 : rollTreasure(random, firstClear, findChance);
  const previous = progress.treasures[stage.id] ?? null;
  return {
    xp: scaleXp(progress, stageWinXp(stage, firstClear)),
    bones: scaleBones(progress, firstClear ? stage.boneReward : repeatBones(stage)),
    firstClear,
    unlockedDog: unlock && !progress.owned.includes(unlock) ? unlock : null,
    treasure:
      quality === null
        ? null
        : { stage: stage.id, quality, previous, improved: previous === null || quality > previous },
    dogTags: firstClear ? stageFirstClearTags(stage, 1) : {},
  };
}

export function applyBattleReward(
  progress: Progress,
  stageId: StageId,
  won: boolean,
  reward: BattleReward,
  star: StarLevel = 1,
): Progress {
  const before = clearedAt(progress, star);
  const cleared = won && !before.includes(stageId) ? STAGE_IDS.filter((id) => id === stageId || before.includes(id)) : [...before];
  const withStars = addDogTags(withClearedAt(progress, star, cleared), reward.dogTags);
  return applyStageLoot(withStars, reward);
}

function applyStageLoot(progress: Progress, reward: BattleReward): Progress {
  const owned =
    reward.unlockedDog && !progress.owned.includes(reward.unlockedDog)
      ? [...progress.owned, reward.unlockedDog]
      : progress.owned;
  // Ein Schatz ersetzt den vorhandenen nur, wenn er besser ist.
  const find = reward.treasure;
  const current = find ? progress.treasures[find.stage] : undefined;
  const treasures =
    find && (current === undefined || find.quality > current)
      ? { ...progress.treasures, [find.stage]: find.quality }
      : progress.treasures;
  return {
    ...progress,
    xp: progress.xp + reward.xp,
    bones: progress.bones + reward.bones,
    owned,
    treasures,
  };
}

// ---------------------------------------------------------------- Event-Kämpfe

/**
 * Event-Sieg: XP und Knochen des Events (Knochenjagd-Faktor ist bereits eingerechnet), die garantierten
 * Hundemarken plus eventuell eine Bonus-Marke. Der erste Sieg gegen einen Rudel-Boss schaltet den
 * Verrückten Hund frei. Niederlage: Trostpreis bis zu 30 % der XP wie in der Kampagne, keine Marken.
 * `random` liefert Zahlen in [0, 1) und wird nur für die Bonus-Marke benutzt.
 */
export function computeEventReward(
  progress: Progress,
  event: EventStageDef,
  won: boolean,
  enemyBaseHpRatio: number,
  random: () => number = Math.random,
): BattleReward {
  if (!won) {
    const damageDone = Math.max(0, Math.min(1, 1 - enemyBaseHpRatio));
    return {
      xp: scaleXp(progress, Math.round((event.xpReward * 0.3 * damageDone) / 5) * 5),
      bones: 0,
      firstClear: false,
      unlockedDog: null,
      treasure: null,
      dogTags: {},
    };
  }
  const dogTags: Partial<Record<DogTagKind, number>> = { ...event.tagDrops };
  // Der XP-Opferschrein erhöht die Chance auf die Bonus-Marke.
  if (event.bonusTag && random() < Math.min(1, event.bonusTag.chance + shrineTagBonus(shrineLevel(progress)))) {
    dogTags[event.bonusTag.kind] = (dogTags[event.bonusTag.kind] ?? 0) + 1;
  }
  const newCrazed = event.crazedDog && !progress.crazedDogs.includes(event.crazedDog) ? event.crazedDog : null;
  return {
    xp: scaleXp(progress, event.xpReward),
    bones: event.boneReward,
    firstClear: newCrazed !== null,
    unlockedDog: newCrazed,
    treasure: null,
    dogTags,
  };
}

export function applyEventReward(progress: Progress, reward: BattleReward): Progress {
  const withTags = addDogTags(progress, reward.dogTags);
  const crazed = reward.unlockedDog && isCrazedDog(reward.unlockedDog) ? reward.unlockedDog : null;
  const crazedDogs =
    crazed && !progress.crazedDogs.includes(crazed) ? [...progress.crazedDogs, crazed] : progress.crazedDogs;
  const owned = crazed && !progress.owned.includes(crazed) ? [...progress.owned, crazed] : progress.owned;
  return {
    ...withTags,
    xp: progress.xp + reward.xp,
    bones: progress.bones + reward.bones,
    crazedDogs,
    owned,
  };
}

// ---------------------------------------------------------------- Zwinger-Arena

/**
 * Stellt das Verteidigungs-Team in Spawn-Reihenfolge auf.
 * Ein leeres Team ist erlaubt (noch nicht aufgestellt). Liefert null, wenn es zu groß, doppelt belegt ist
 * oder fremde Hunde enthält.
 */
export function setArenaDefense(progress: Progress, defense: ReadonlyArray<DogId>): Progress | null {
  if (defense.length > DECK_SIZE) return null;
  if (new Set(defense).size !== defense.length) return null;
  if (defense.some((id) => !progress.owned.includes(id))) return null;
  return { ...progress, arenaDefense: [...defense] };
}

/** Momentaufnahme des Verteidigungs-Teams mit aktueller Form und Gesamtlevel, so wie sie hochgeladen wird. */
export function defenseSnapshot(progress: Progress, order: ReadonlyArray<DogId> = progress.arenaDefense): ArenaDefenseEntry[] {
  return order
    .filter((id) => progress.owned.includes(id))
    .map((id) => ({ dog: id, form: activeForm(progress, id), level: totalDogLevel(progress, id) }));
}

/** Durchschnittliches Gesamtlevel der eigenen Kampfhunde; Maßstab für KI-Gegner. */
export function averageDeckLevel(progress: Progress): number {
  const dogs = progress.arenaDefense.length > 0 ? progress.arenaDefense : progress.deck;
  return dogs.reduce((sum, id) => sum + totalDogLevel(progress, id), 0) / Math.max(1, dogs.length);
}

/**
 * Ergebnis eines Arena-Kampfs. `serverRating` ist die vom Server bestätigte neue Wertung,
 * null bei Gast-Spielern, KI-Gegnern oder wenn der Server nicht erreichbar war.
 * Ein Rache-Sieg bringt doppelte Arena-Punkte; `clanPoints` sind die gutgeschriebenen Rudel-Punkte.
 */
export function computeArenaResult(
  progress: Progress,
  opponentRating: number,
  won: boolean,
  serverRating: number | null,
  revenge = false,
  clanPoints = 0,
): ArenaResult {
  return {
    won,
    xp: Math.round((won ? ARENA.winXp : ARENA.lossXp) * prestigeEffects(progress.prestigeUpgrades).xp),
    bones: won ? arenaWinBones(progress.arenaRating, opponentRating) : 0,
    ratingBefore: progress.arenaRating,
    ratingAfter: serverRating ?? nextLocalRating(progress.arenaRating, won, revenge),
    ranked: serverRating !== null,
    revenge,
    clanPoints: Math.max(0, Math.floor(clanPoints)),
  };
}

export function applyArenaResult(progress: Progress, result: ArenaResult): Progress {
  return {
    ...progress,
    xp: progress.xp + result.xp,
    bones: progress.bones + result.bones,
    arenaRating: result.ratingAfter,
    arenaWins: progress.arenaWins + (result.won ? 1 : 0),
    arenaLosses: progress.arenaLosses + (result.won ? 0 : 1),
  };
}

/** So viele gerächte Demo-Angriffe merkt sich der Spielstand. */
const AVENGED_KEPT = 60;

function isDemoLogId(value: unknown): value is string {
  return typeof value === 'string' && /^demo-\d{4}-\d{2}-\d{2}-\d{1,2}$/.test(value);
}

/** Markiert einen Demo-Angriff als gerächt (Offline-Modus). */
export function markAvenged(progress: Progress, logId: string): Progress {
  if (!isDemoLogId(logId) || progress.arenaAvenged.includes(logId)) return progress;
  return { ...progress, arenaAvenged: [logId, ...progress.arenaAvenged].slice(0, AVENGED_KEPT) };
}

// ---------------------------------------------------------------- Rudel-Clans (Offline-Modus) und Sonntags-Truhe

/** Schreibt dem lokalen Rudel Punkte gut; ohne lokales Rudel bleibt alles, wie es ist. */
export function addLocalClanPoints(progress: Progress, points: number, now: Date): Progress {
  const clan = progress.localClan;
  if (!clan || points <= 0) return progress;
  return { ...progress, localClan: { ...clan, weekly: addWeeklyPoints(clan.weekly, points, now) } };
}

export interface ClanFounding {
  name: string;
  tag: string;
  color: string;
  minRating: number;
}

/** Prüft die Angaben zum Gründen; liefert die bereinigten Werte oder eine Fehlermeldung. */
export function validateClanFounding(raw: ClanFounding): { ok: true; value: ClanFounding } | { ok: false; error: string } {
  const name = normalizeClanName(raw.name);
  const tag = normalizeClanTag(raw.tag);
  const error = clanNameError(name) ?? clanTagError(tag) ?? (isClanColor(raw.color) ? null : 'Bitte eine Wappenfarbe wählen.');
  if (error) return { ok: false, error };
  const minRating = Math.max(0, Math.min(CLAN.maxMinRating, Math.floor(raw.minRating)));
  return { ok: true, value: { name, tag, color: raw.color, minRating } };
}

/** Zieht die Gründungskosten ab; null, wenn die Goldenen Knochen nicht reichen. */
export function payClanFounding(progress: Progress): Progress | null {
  if (progress.bones < CLAN.foundingCost) return null;
  return { ...progress, bones: progress.bones - CLAN.foundingCost };
}

/** Gründet ein lokales Rudel (Offline-Modus) und bezahlt es; null bei ungültigen Angaben oder zu wenig Knochen. */
export function foundLocalClan(progress: Progress, founding: ClanFounding, now: Date, id: string): Progress | null {
  const checked = validateClanFounding(founding);
  const paid = payClanFounding(progress);
  if (!checked.ok || !paid || progress.localClan) return null;
  const { name, tag, color, minRating } = checked.value;
  return {
    ...paid,
    localClan: {
      id,
      name,
      tag,
      color,
      minRating,
      founder: true,
      weekly: addWeeklyPoints({ week: '2000-W01', points: 0, prevWeek: null, prevPoints: 0 }, 0, now),
    },
  };
}

export function setLocalClan(progress: Progress, clan: LocalClan | null): Progress {
  return { ...progress, localClan: clan };
}

/** Die Truhe dieser Woche wurde schon geöffnet? */
export function isChestClaimed(progress: Progress, week: string): boolean {
  return progress.clanChestClaims.includes(week);
}

/** Öffnet die Sonntags-Truhe einer Woche; null, wenn sie schon geöffnet wurde. */
export function claimClanChest(progress: Progress, week: string, tier: ChestTier): Progress | null {
  if (!isSeasonId(week) || isChestClaimed(progress, week)) return null;
  const reward = chestReward(tier);
  const withTags = addDogTags(progress, reward.tags);
  return {
    ...withTags,
    xp: progress.xp + reward.xp,
    bones: progress.bones + reward.bones,
    clanChestClaims: [week, ...progress.clanChestClaims].sort().reverse().slice(0, SEASON_CLAIMS_KEPT),
  };
}

/** Übernimmt die Server-Wertung (z. B. nach dem Laden der Arena), ohne Siege oder Niederlagen zu ändern. */
export function syncArenaRating(progress: Progress, rating: number): Progress {
  return rating === progress.arenaRating ? progress : { ...progress, arenaRating: Math.max(0, Math.floor(rating)) };
}

// ---------------------------------------------------------------- Dojo-Saisons

/** Trägt einen Saison-Durchgang ein, sofern er der beste dieser Woche ist. */
export function recordSeasonRun(progress: Progress, run: SeasonRecord): Progress {
  return { ...progress, seasonRecords: mergeSeasonRecord(progress.seasonRecords, run) };
}

export function seasonRecordFor(progress: Progress, season: string): SeasonRecord | null {
  return progress.seasonRecords.find((record) => record.season === season) ?? null;
}

/** Eine Saison ist abholbereit, wenn der Spieler mitgespielt und noch nichts bekommen hat. */
export function canClaimSeason(progress: Progress, season: string): boolean {
  return seasonRecordFor(progress, season) !== null && !progress.seasonClaims.includes(season);
}

/** Zahlt die Platzierungs-Belohnung einer Saison aus; null, wenn sie nicht (mehr) abholbereit ist. */
export function claimSeasonReward(progress: Progress, season: string, reward: SeasonReward): Progress | null {
  if (!canClaimSeason(progress, season)) return null;
  const withTags = addDogTags(progress, reward.tags);
  return {
    ...withTags,
    bones: progress.bones + reward.bones,
    seasonClaims: [season, ...progress.seasonClaims].sort().reverse().slice(0, SEASON_CLAIMS_KEPT),
  };
}

// ---------------------------------------------------------------- Hundeschul-Dojo

/**
 * Wertet einen Dojo-Durchgang aus: Rang nach Punkten, XP und Knochen für den Rang,
 * dazu einmalige Knochen-Prämien für jeden Rang, der zum ersten Mal erreicht wurde.
 * `boneFactor` vervielfacht alle Knochen (Dojo-Boost am Mittwoch).
 */
export function computeDojoReport(
  progress: Progress,
  score: number,
  wave: number,
  deck: ReadonlyArray<DogId>,
  date: string,
  boneFactor = 1,
): DojoReport {
  const points = Math.max(0, Math.floor(score));
  const rank = dojoRankForScore(points);
  const newRanks = DOJO_RANKS.filter(
    (candidate) =>
      candidate.milestoneBones > 0 && points >= candidate.minScore && !progress.dojoRanks.includes(candidate.id),
  );
  const run: DojoRun = { score: points, wave, rank: rank.id, deck: [...deck], date };
  const runs = insertDojoRun(progress.dojoRuns, run);
  const index = runs.indexOf(run);
  return {
    run,
    place: index >= 0 ? index + 1 : null,
    score: points,
    wave,
    rank,
    newHighscore: points > progress.dojoHighscore,
    previousHighscore: progress.dojoHighscore,
    newRanks,
    xp: scaleXp(progress, rank.xp),
    bones: scaleBones(progress, (rank.bones + newRanks.reduce((sum, candidate) => sum + candidate.milestoneBones, 0)) * boneFactor),
    boneFactor,
  };
}

export function applyDojoReport(progress: Progress, report: DojoReport): Progress {
  return {
    ...progress,
    xp: progress.xp + report.xp,
    bones: progress.bones + report.bones,
    dojoHighscore: Math.max(progress.dojoHighscore, report.score),
    dojoRanks: [...progress.dojoRanks, ...report.newRanks.map((rank) => rank.id)],
    dojoRuns: insertDojoRun(progress.dojoRuns, report.run),
  };
}

/** Sortiert einen Durchgang in die Bestenliste ein; bei gleichen Punkten bleibt der ältere vorn. */
export function insertDojoRun(runs: ReadonlyArray<DojoRun>, run: DojoRun): DojoRun[] {
  const index = runs.findIndex((other) => run.score > other.score);
  const merged = index < 0 ? [...runs, run] : [...runs.slice(0, index), run, ...runs.slice(index)];
  return merged.slice(0, DOJO_RUNS_KEPT);
}

function sanitizeDojoRuns(raw: unknown, highscore: number): DojoRun[] {
  if (!Array.isArray(raw)) {
    // Stände aus Meilenstein 1 kennen nur den Rekord: Er wird zum ersten Eintrag.
    return highscore > 0
      ? [{ score: highscore, wave: 0, rank: dojoRankForScore(highscore).id, deck: [], date: '' }]
      : [];
  }
  const runs: DojoRun[] = [];
  for (const entry of raw as unknown[]) {
    const data = asRecord(entry);
    const score = clampInt(data.score, 0, Number.MAX_SAFE_INTEGER, -1);
    if (score < 0) continue;
    const deck = Array.isArray(data.deck)
      ? DOG_ORDER.filter((id) => (data.deck as unknown[]).includes(id)).sort(
          (a, b) => (data.deck as unknown[]).indexOf(a) - (data.deck as unknown[]).indexOf(b),
        )
      : [];
    runs.push({
      score,
      wave: clampInt(data.wave, 0, 9999, 0),
      rank: dojoRankForScore(score).id,
      deck: deck.slice(0, DECK_SIZE),
      date: typeof data.date === 'string' ? data.date : '',
    });
  }
  return runs.sort((a, b) => b.score - a.score).slice(0, DOJO_RUNS_KEPT);
}

// ---------------------------------------------------------------- Laden alter oder kaputter Speicherstände

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const number = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : fallback;
  return Math.max(min, Math.min(max, number));
}

/** Rundet auf einen Zwinger-Rang-Meilenstein ab (0, 25, 50, …). */
function floorToRankStep(rank: number): number {
  return rank - (rank % RANK_STEP);
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

/** Speicherstände von vor dem Gacha kannten diese sechs Hunde bereits ohne Besitz-Liste. */
const LEGACY_DOGS: ReadonlyArray<DogId> = ['dackel', 'mops', 'windhund', 'pudel', 'bernhardiner', 'chihuahua'];

/** Macht aus beliebigen (z. B. veralteten oder beschädigten) Speicherdaten einen gültigen Fortschritt. */
export function sanitizeProgress(raw: unknown): Progress {
  if (typeof raw !== 'object' || raw === null) return createDefaultProgress();
  const data = asRecord(raw);
  const rawUpgrades = asRecord(data.upgrades);
  const rawDogs = asRecord(rawUpgrades.dogs);
  // Ab v8: Hütten-Skins; die Standard-Hütte gehört jedem.
  const houseSkins = HOUSE_SKIN_ORDER.filter(
    (id) => id === DEFAULT_HOUSE_SKIN || (Array.isArray(data.houseSkins) && (data.houseSkins as unknown[]).includes(id)),
  );
  const rawPlus = asRecord(data.plusLevels);
  const rawSpares = asRecord(data.spares);
  const rawForms = asRecord(data.forms);
  const rawTags = asRecord(data.dogTags);
  const rawAttachments = asRecord(data.attachmentLevels);

  // Verrückte Hunde gibt es nur über die Wochenend-Events; sie zählen nur, wenn sie dort freigeschaltet wurden.
  const crazedDogs: CrazedDogId[] = Array.isArray(data.crazedDogs)
    ? CRAZED_DOG_IDS.filter((id) => (data.crazedDogs as unknown[]).includes(id))
    : [];

  // Besitz: fehlt die Liste, stammt der Stand aus einer älteren Version und behält seine sechs Hunde.
  const owned: DogId[] = [];
  const ownedSource: ReadonlyArray<unknown> = Array.isArray(data.owned) ? data.owned : LEGACY_DOGS;
  for (const id of DOG_ORDER) {
    if (isCrazedDog(id)) {
      if (crazedDogs.includes(id)) owned.push(id);
    } else if (ownedSource.includes(id) || STARTER_DOGS.includes(id)) {
      owned.push(id);
    }
  }

  // Deck: nur eigene Hunde, keine Doppelten, höchstens DECK_SIZE; sonst das Standard-Deck.
  const deck: DogId[] = [];
  if (Array.isArray(data.deck)) {
    for (const entry of data.deck as unknown[]) {
      const id = owned.find((dog) => dog === entry);
      if (id && !deck.includes(id) && deck.length < DECK_SIZE) deck.push(id);
    }
  }
  if (deck.length === 0) deck.push(...DEFAULT_DECK);

  const clearedStages = sanitizeClearedStages(data.clearedStages);

  // Ab v13: drei Deck-Presets. Ältere Stände bekommen ihr Deck in allen drei Presets; das gespeicherte Deck
  // gilt immer als Inhalt des aktiven Presets, auch wenn eine ältere Spielversion es zwischendurch geändert hat.
  const rawPresets = Array.isArray(data.deckPresets) ? (data.deckPresets as unknown[]) : [];
  const activePresetIndex = clampInt(data.activePresetIndex, 0, DECK_PRESET_COUNT - 1, 0);
  const deckPresets: DeckPreset[] = Array.from({ length: DECK_PRESET_COUNT }, (_, index) => {
    if (index === activePresetIndex) return { name: sanitizePresetName(asRecord(rawPresets[index]).name, index), dogs: [...deck] };
    const preset = asRecord(rawPresets[index]);
    const dogs = sanitizeDogList(preset.dogs, owned);
    return { name: sanitizePresetName(preset.name, index), dogs: dogs.length > 0 ? dogs : [...deck] };
  });

  const dojoHighscore = clampInt(data.dojoHighscore, 0, Number.MAX_SAFE_INTEGER, 0);
  const plusLevels = dogRecord((id) => clampInt(rawPlus[id], 0, MAX_PLUS_LEVEL, 0));
  // Ab v10: Alpha-Prestige; ältere Stände starten auf Prestige 0 ohne Kristalle und Skillbaum-Stufen.
  const prestigeLevel = sanitizePrestigeLevel(data.prestigeLevel);
  const levelCap = dogLevelCapFor(prestigeLevel);
  const rawPrestigeUpgrades = asRecord(data.prestigeUpgrades);
  return {
    xp: clampInt(data.xp, 0, Number.MAX_SAFE_INTEGER, 0),
    // Ältere Stände ohne Knochen bekommen das Startgeschenk nachträglich.
    bones: clampInt(data.bones, 0, Number.MAX_SAFE_INTEGER, START_BONES),
    // Ab v8: Gesamtlevel bis 50 und das Technologie-Labor; neue Technologien starten bei Stufe 0.
    upgrades: {
      dogs: dogRecord((id) => clampInt(rawDogs[id], 1, levelCap - plusLevels[id], 1)),
      house: clampInt(rawUpgrades.house, 1, MAX_TECH_LEVEL, 1),
      regen: clampInt(rawUpgrades.regen, 1, MAX_TECH_LEVEL, 1),
      silo: clampInt(rawUpgrades.silo, 0, MAX_TECH_LEVEL, 0),
      xpCollar: clampInt(rawUpgrades.xpCollar, 0, MAX_TECH_LEVEL, 0),
      treasureNose: clampInt(rawUpgrades.treasureNose, 0, MAX_TECH_LEVEL, 0),
      towerCooling: clampInt(rawUpgrades.towerCooling, 0, MAX_TECH_LEVEL, 0),
    },
    plusLevels,
    owned,
    spares: dogRecord((id) => clampInt(rawSpares[id], 0, 9999, 0)),
    clearedStages,
    // Ab v7: Fortschritt je Sterne-Stufe; ältere Stände starten auf 2★ und 3★ ohne geschaffte Stages.
    clearedStagesStar2: sanitizeClearedStages(data.clearedStagesStar2),
    clearedStagesStar3: sanitizeClearedStages(data.clearedStagesStar3),
    deck,
    deckPresets,
    activePresetIndex,
    // Ältere Stände: Was schon frei ist, gilt als angekündigt, damit keine Banner-Flut kommt.
    featuresAnnounced: Array.isArray(data.featuresAnnounced)
      ? FEATURE_ORDER.filter((id) => (data.featuresAnnounced as unknown[]).includes(id))
      : earnedFeatures({ clearedStages, prestigeLevel }),
    forms: dogRecord((id): DogForm => {
      const form = rawForms[id];
      return form === 'evolved' || form === 'true' ? form : 'normal';
    }),
    dojoHighscore,
    dojoRanks: Array.isArray(data.dojoRanks)
      ? DOJO_RANKS.map((rank) => rank.id).filter((id) => (data.dojoRanks as unknown[]).includes(id))
      : [],
    dojoRuns: sanitizeDojoRuns(data.dojoRuns, dojoHighscore),
    lastClaimDate: isValidDateString(data.lastClaimDate) ? data.lastClaimDate : '',
    dailyStep: clampInt(data.dailyStep, 0, DAILY_DAYS, 0),
    treasures: sanitizeTreasures(data.treasures),
    kennelName: sanitizeKennelName(data.kennelName),
    // Ab v5: Ältere Stände bekommen leere Marken, keine True Forms und die Bell-Kanone auf Level 1.
    dogTags: tagRecord((kind) => clampInt(rawTags[kind], 0, 99999, 0)),
    trueForms: Array.isArray(data.trueForms)
      ? owned.filter((id) => (data.trueForms as unknown[]).includes(id))
      : [],
    crazedDogs,
    selectedAttachment: ATTACHMENT_ORDER.find((id) => id === data.selectedAttachment) ?? 'bell',
    attachmentLevels: attachmentRecord((id) => clampInt(rawAttachments[id], 1, MAX_ATTACHMENT_LEVEL, 1)),
    // Ab v5 Phase 3: Arena und Saisons; ältere Stände starten mit 1000 Punkten und ohne Team.
    arenaRating: clampInt(data.arenaRating, 0, 100000, ARENA.startRating),
    arenaWins: clampInt(data.arenaWins, 0, Number.MAX_SAFE_INTEGER, 0),
    arenaLosses: clampInt(data.arenaLosses, 0, Number.MAX_SAFE_INTEGER, 0),
    arenaDefense: sanitizeDogList(data.arenaDefense, owned),
    seasonRecords: sanitizeSeasonRecords(data.seasonRecords),
    seasonClaims: Array.isArray(data.seasonClaims)
      ? [...new Set((data.seasonClaims as unknown[]).filter(isSeasonId))].sort().reverse().slice(0, SEASON_CLAIMS_KEPT)
      : [],
    // Ab v6: Rache, Rudel und Sonntags-Truhe; ältere Stände starten ohne Rudel.
    arenaAvenged: Array.isArray(data.arenaAvenged)
      ? [...new Set((data.arenaAvenged as unknown[]).filter(isDemoLogId))].slice(0, AVENGED_KEPT)
      : [],
    localClan: sanitizeLocalClan(data.localClan),
    clanChestClaims: Array.isArray(data.clanChestClaims)
      ? [...new Set((data.clanChestClaims as unknown[]).filter(isSeasonId))].sort().reverse().slice(0, SEASON_CLAIMS_KEPT)
      : [],
    // Ab v8: ältere Stände haben noch keine Rang-Pakete abgeholt und nichts am Schrein gespendet.
    rankRewardsPaid: floorToRankStep(clampInt(data.rankRewardsPaid, 0, Number.MAX_SAFE_INTEGER, 0)),
    shrineXp: clampInt(data.shrineXp, 0, Number.MAX_SAFE_INTEGER, 0),
    houseSkins,
    houseSkin: isHouseSkinId(data.houseSkin) && houseSkins.includes(data.houseSkin) ? data.houseSkin : DEFAULT_HOUSE_SKIN,
    prestigeLevel,
    alphaCrystals: clampInt(data.alphaCrystals, 0, Number.MAX_SAFE_INTEGER, 0),
    prestigeUpgrades: prestigeUpgradeRecord((id) => clampInt(rawPrestigeUpgrades[id], 0, PRESTIGE.maxUpgradeLevel, 0)),
    trueFormRights: Array.isArray(data.trueFormRights)
      ? owned.filter((id) => (data.trueFormRights as unknown[]).includes(id))
      : [],
    // Ab v14: Ältere Stände kennen alle Gegner ihrer geschafften Stages, und Comics zu geschafften Stages gelten als gesehen.
    encounteredEnemies: Array.isArray(data.encounteredEnemies)
      ? ENEMY_IDS.filter((id) => (data.encounteredEnemies as unknown[]).includes(id))
      : enemiesOfStages(clearedStages),
    claimedLoreIds: Array.isArray(data.claimedLoreIds)
      ? [...new Set((data.claimedLoreIds as unknown[]).filter(isLoreId))]
      : [],
    seenComics: Array.isArray(data.seenComics)
      ? COMIC_ORDER.filter((id) => (data.seenComics as unknown[]).includes(id))
      : COMIC_ORDER.filter((id) => clearedStages.includes(COMIC_TRIGGER_STAGE[id])),
    towerMonthId: isTowerMonthId(data.towerMonthId) ? data.towerMonthId : '',
    towerCurrentFloor: clampInt(data.towerCurrentFloor, 1, TOWER_FLOOR_COUNT, 1),
    towerFinished: data.towerFinished === true,
    towerMilestonesPaid: Array.isArray(data.towerMilestonesPaid)
      ? [...new Set((data.towerMilestonesPaid as unknown[]).filter(isMilestoneKey))].sort().slice(-TOWER_PAID_KEPT)
      : [],
    towerConquests: Array.isArray(data.towerConquests)
      ? [...new Set((data.towerConquests as unknown[]).filter(isTowerMonthId))].sort()
      : [],
  };
}

const ENEMY_IDS = Object.keys(ENEMIES) as EnemyId[];

/** So viele ausgezahlte Turm-Meilensteine merkt sich der Spielstand (5 je Monat, gut zwei Jahre). */
const TOWER_PAID_KEPT = 120;

function isMilestoneKey(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const [month, floor] = value.split(':');
  return isTowerMonthId(month) && /^(10|20|30|40|50)$/.test(floor ?? '');
}

/** Alle Gegnerarten, die in diesen Stages vorkommen, in fester Reihenfolge. */
function enemiesOfStages(stages: ReadonlyArray<StageId>): EnemyId[] {
  const seen = new Set<EnemyId>();
  for (const id of stages) for (const kind of stageEnemies(getStage(id))) seen.add(kind);
  return ENEMY_IDS.filter((id) => seen.has(id));
}

function prestigeUpgradeRecord(value: (id: PrestigeUpgradeId) => number): PrestigeUpgrades {
  const record = createPrestigeUpgrades();
  for (const id of PRESTIGE_UPGRADE_ORDER) record[id] = value(id);
  return record;
}

// ---------------------------------------------------------------- Alpha-Prestige

/** Die Alpha-Wiedergeburt ist offen, sobald Stage 6-5 auf 1★ geschafft ist. */
export function canPrestige(progress: Progress): boolean {
  return progress.clearedStages.includes(PRESTIGE.unlockStage) && progress.prestigeLevel < PRESTIGE.maxLevel;
}

/**
 * Alpha-Kristalle, die eine Wiedergeburt jetzt einbringen würde, aufgeschlüsselt nach Quelle.
 * Stages der Alpha-Dimension zählen doppelt, der Pharao-Napf (Welt-7-Schätze) legt einen Zuschlag obendrauf.
 */
export function prestigeCrystalPreview(progress: Progress): CrystalYield {
  const alphaCount = (cleared: ReadonlyArray<StageId>) => cleared.filter((id) => isAlphaWorld(getStage(id).world)).length;
  const alpha1 = alphaCount(progress.clearedStages);
  const alpha2 = alphaCount(progress.clearedStagesStar2);
  const alpha3 = alphaCount(progress.clearedStagesStar3);
  return crystalYield({
    stagesStar1: progress.clearedStages.length - alpha1,
    stagesStar2: progress.clearedStagesStar2.length - alpha2,
    stagesStar3: progress.clearedStagesStar3.length - alpha3,
    alphaStar1: alpha1,
    alphaStar2: alpha2,
    alphaStar3: alpha3,
    treasures: Object.keys(progress.treasures).length,
    kennelRank: kennelRank(progress),
    crystalBonus: computeWorldBonuses(progress.treasures).crystals,
  });
}

/**
 * Alpha-Wiedergeburt: setzt Kampagne (alle Sterne-Stufen), Welt-Schätze, gekaufte Hunde-Level,
 * das Technologie-Labor und unverbrauchte XP zurück und schreibt die Alpha-Kristalle gut.
 * Hunde, Bonus-Level, Knochen, Hundemarken, Arena, Dojo, Rudel, Hütten-Aufsätze und -Skins bleiben.
 * Freigeschaltete True Forms werden zu Rechten, die ab Level 35 von selbst wieder greifen.
 * Liefert null, solange die Wiedergeburt noch nicht offen ist.
 */
export function performPrestige(progress: Progress): Progress | null {
  if (!canPrestige(progress)) return null;
  const gained = prestigeCrystalPreview(progress).total;
  const rights = progress.owned.filter((id) => progress.trueForms.includes(id) || progress.trueFormRights.includes(id));
  return {
    ...progress,
    xp: 0,
    upgrades: createDefaultUpgrades(),
    clearedStages: [],
    clearedStagesStar2: [],
    clearedStagesStar3: [],
    treasures: {},
    trueForms: [],
    trueFormRights: rights,
    prestigeLevel: progress.prestigeLevel + 1,
    alphaCrystals: progress.alphaCrystals + gained,
  };
}

/** Kauft die nächste Stufe eines Prestige-Upgrades; null am Maximum oder wenn die Kristalle fehlen. */
export function buyPrestigeUpgrade(progress: Progress, id: PrestigeUpgradeId): Progress | null {
  const level = progress.prestigeUpgrades[id];
  const cost = prestigeUpgradeCost(id, level);
  if (cost === null || progress.alphaCrystals < cost) return null;
  return {
    ...progress,
    alphaCrystals: progress.alphaCrystals - cost,
    prestigeUpgrades: { ...progress.prestigeUpgrades, [id]: level + 1 },
  };
}

/** So viele ausgezahlte Saisons merkt sich der Spielstand (verhindert doppelte Auszahlung). */
const SEASON_CLAIMS_KEPT = 12;

/** Eigene Hunde ohne Doppelte, höchstens DECK_SIZE, Reihenfolge wie gespeichert. */
function sanitizeDogList(raw: unknown, owned: ReadonlyArray<DogId>): DogId[] {
  if (!Array.isArray(raw)) return [];
  const list: DogId[] = [];
  for (const entry of raw as unknown[]) {
    const id = owned.find((dog) => dog === entry);
    if (id && !list.includes(id) && list.length < DECK_SIZE) list.push(id);
  }
  return list;
}

function sanitizeSeasonRecords(raw: unknown): SeasonRecord[] {
  if (!Array.isArray(raw)) return [];
  let records: SeasonRecord[] = [];
  for (const entry of raw as unknown[]) {
    const data = asRecord(entry);
    if (!isSeasonId(data.season)) continue;
    records = mergeSeasonRecord(records, {
      season: data.season,
      score: clampInt(data.score, 0, MAX_DOJO_SCORE, 0),
      wave: clampInt(data.wave, 0, 1000, 0),
      deck: sanitizeDogList(data.deck, DOG_ORDER),
    });
  }
  return records;
}

/**
 * Geschaffte Stages in Spielreihenfolge. IDs der alten 4-Stage-Kampagne werden auf die
 * neuen Welten übertragen (z. B. „tierarzt" → Welt 1 komplett und Welt 2 bis zur Tierarzt-Praxis).
 */
function sanitizeClearedStages(raw: unknown): StageId[] {
  if (!Array.isArray(raw)) return [];
  const cleared = new Set<StageId>();
  for (const entry of raw as unknown[]) {
    if (isStageId(entry)) cleared.add(entry);
    else if (typeof entry === 'string' && entry in LEGACY_STAGE_MAP) {
      for (const id of LEGACY_STAGE_MAP[entry]) cleared.add(id);
    }
  }
  return STAGE_IDS.filter((id) => cleared.has(id));
}

/** Schätze nur für gültige Stages und mit Qualität 1 bis 3. */
function sanitizeTreasures(raw: unknown): TreasureCollection {
  const data = asRecord(raw);
  const treasures: TreasureCollection = {};
  for (const stage of STAGES) {
    const quality = data[stage.id];
    if (quality === 1 || quality === 2 || quality === 3) treasures[stage.id] = quality;
  }
  return treasures;
}
