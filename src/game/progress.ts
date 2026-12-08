import {
  ATTACHMENTS,
  ATTACHMENT_ORDER,
  DECK_SIZE,
  DEFAULT_DECK,
  DOGS,
  DOG_ORDER,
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
  LEGACY_STAGE_MAP,
  STAGES,
  STAGE_IDS,
  computeWorldBonuses,
  isStageId,
  rollTreasure,
  type ArenaDef,
  type StageDef,
  type TreasureCollection,
  type TreasureQuality,
  type WorldBonuses,
} from '../data/stages';
import type { EventStageDef } from '../data/events';
import { ARENA, arenaWinBones, nextLocalRating, type ArenaDefenseEntry, type ArenaResult } from './arena';
import { isSeasonId, mergeSeasonRecord, type SeasonRecord, type SeasonReward } from './season';
import type { AttachmentId, CrazedDogId, DogForm, DogId, DogTagKind, GameMode, StageId } from './types';

/**
 * Meta-Fortschritt zwischen den Kämpfen: XP, Goldene Knochen, Hunde-Besitz, Level,
 * Formen, Deck und geschaffte Stages. Reine Datenlogik ohne DOM-Zugriff;
 * das Speichern übernimmt src/storage.ts, das Kapsel-Ziehen src/game/gacha.ts.
 */

export const MAX_UPGRADE_LEVEL = 10;
/** So viele Bonus-Level aus Duplikaten kann ein Hund höchstens sammeln. */
export const MAX_PLUS_LEVEL = 10;
/** Startgeschenk an Goldenen Knochen. */
export const START_BONES = 1500;

export type UpgradeKey = DogId | 'house' | 'regen';

export const UPGRADE_ORDER: ReadonlyArray<UpgradeKey> = [...DOG_ORDER, 'house', 'regen'];

export interface UpgradeLevels {
  dogs: Record<DogId, number>;
  /** Hundehütten-HP. */
  house: number;
  /** Leckerli-Regeneration. */
  regen: number;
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
  clearedStages: StageId[];
  /** Ausgerüstete Hunde in Slot-Reihenfolge, 1 bis DECK_SIZE Stück. */
  deck: DogId[];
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

const UPGRADE_BASE_COST: Record<UpgradeKey, number> = {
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
  crazed_dackel: 45,
  crazed_mops: 55,
  crazed_windhund: 65,
  house: 50,
  regen: 60,
};

function dogRecord<T>(value: (id: DogId) => T): Record<DogId, T> {
  const record = {} as Record<DogId, T>;
  for (const id of DOG_ORDER) record[id] = value(id);
  return record;
}

export function createDefaultUpgrades(): UpgradeLevels {
  return { dogs: dogRecord(() => 1), house: 1, regen: 1 };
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
    deck: [...DEFAULT_DECK],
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
  };
}

/** Setzt den Zwinger-Namen; null, wenn er ungültig ist. */
export function setKennelName(progress: Progress, raw: string): Progress | null {
  const name = normalizeKennelName(raw);
  if (kennelNameError(name) !== null) return null;
  return { ...progress, kennelName: name };
}

/** Welt-Boni, die der Fortschritt in jeden Kampf mitnimmt. */
export function battleBonuses(progress: Progress): WorldBonuses {
  return computeWorldBonuses(progress.treasures);
}

// ---------------------------------------------------------------- Level und Werte

/** HP und Schaden eines Hundes: +12 % pro Level. */
export function dogStatMultiplier(level: number): number {
  return 1 + 0.12 * (level - 1);
}

/** HP der Hundehütte: +20 % pro Level. */
export function houseHpMultiplier(level: number): number {
  return 1 + 0.2 * (level - 1);
}

/** Leckerli-Regeneration: +8 % pro Level. */
export function regenMultiplier(level: number): number {
  return 1 + 0.08 * (level - 1);
}

export function upgradeMultiplier(key: UpgradeKey, level: number): number {
  if (key === 'house') return houseHpMultiplier(level);
  if (key === 'regen') return regenMultiplier(level);
  return dogStatMultiplier(level);
}

export function getUpgradeLevel(upgrades: UpgradeLevels, key: UpgradeKey): number {
  if (key === 'house') return upgrades.house;
  if (key === 'regen') return upgrades.regen;
  return upgrades.dogs[key];
}

/** Gesamtlevel eines Hundes: gekauftes Level plus Bonus-Level. */
export function totalDogLevel(progress: Progress, id: DogId): number {
  return progress.upgrades.dogs[id] + progress.plusLevels[id];
}

/** Level, mit denen die Engine rechnet: bei Hunden das Gesamtlevel. */
export function battleUpgrades(progress: Progress): UpgradeLevels {
  return {
    dogs: dogRecord((id) => totalDogLevel(progress, id)),
    house: progress.upgrades.house,
    regen: progress.upgrades.regen,
  };
}

/** XP-Kosten für den Schritt von level auf level + 1; null beim Maximal-Level. */
export function upgradeCost(key: UpgradeKey, level: number): number | null {
  if (level >= MAX_UPGRADE_LEVEL) return null;
  return Math.round((UPGRADE_BASE_COST[key] * Math.pow(level, 1.2)) / 10) * 10;
}

function isDogKey(key: UpgradeKey): key is DogId {
  return key !== 'house' && key !== 'regen';
}

/** Kauft ein Upgrade und liefert den neuen Fortschritt, oder null, wenn es nicht geht. */
export function purchaseUpgrade(progress: Progress, key: UpgradeKey): Progress | null {
  if (isDogKey(key) && !progress.owned.includes(key)) return null;
  const level = getUpgradeLevel(progress.upgrades, key);
  const cost = upgradeCost(key, level);
  if (cost === null || progress.xp < cost) return null;
  const upgrades: UpgradeLevels = { ...progress.upgrades, dogs: { ...progress.upgrades.dogs } };
  if (key === 'house') upgrades.house = level + 1;
  else if (key === 'regen') upgrades.regen = level + 1;
  else upgrades.dogs[key] = level + 1;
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

/** Die True Form ist freigeschaltet und das Level reicht: Sie steht zur Wahl. */
export function isTrueFormUnlocked(progress: Progress, id: DogId): boolean {
  return progress.trueForms.includes(id) && isTrueFormLevelReached(progress, id);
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
  if (!progress.owned.includes(id) || progress.trueForms.includes(id)) return null;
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
    return { ...progress, deck: progress.deck.filter((dog) => dog !== id) };
  }
  if (!progress.owned.includes(id) || progress.deck.length >= DECK_SIZE) return null;
  return { ...progress, deck: [...progress.deck, id] };
}

/**
 * Ersetzt das ganze Deck (z. B. durch die Empfehlung) oder ändert die Reihenfolge.
 * Liefert null, wenn das Deck leer, zu groß, doppelt belegt ist oder fremde Hunde enthält.
 */
export function setDeck(progress: Progress, deck: ReadonlyArray<DogId>): Progress | null {
  if (deck.length === 0 || deck.length > DECK_SIZE) return null;
  if (new Set(deck).size !== deck.length) return null;
  if (deck.some((id) => !progress.owned.includes(id))) return null;
  return { ...progress, deck: [...deck] };
}

/** Schiebt einen Hund im Deck um eine Position nach vorn oder hinten (bestimmt seine Taste 1 bis 5). */
export function moveDeckDog(progress: Progress, id: DogId, direction: -1 | 1): Progress | null {
  const index = progress.deck.indexOf(id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= progress.deck.length) return null;
  const deck = [...progress.deck];
  [deck[index], deck[target]] = [deck[target], deck[index]];
  return { ...progress, deck };
}

// ---------------------------------------------------------------- Duplikate

/** XP, die ein Duplikat beim Eintauschen bringt. */
export function duplicateXp(id: DogId): number {
  const rarity = DOGS[id].rarity;
  return rarity === 'ultra' ? 1000 : rarity === 'super' ? 400 : 150;
}

/**
 * Löst ein Duplikat ein: 'level' gibt +1 Bonus-Level, 'xp' tauscht es gegen XP.
 * Liefert null, wenn kein Duplikat da ist oder das Bonus-Level schon am Maximum steht.
 */
export function redeemSpare(progress: Progress, id: DogId, choice: 'level' | 'xp'): Progress | null {
  if (progress.spares[id] <= 0) return null;
  const spares = { ...progress.spares, [id]: progress.spares[id] - 1 };
  if (choice === 'xp') return { ...progress, spares, xp: progress.xp + duplicateXp(id) };
  if (progress.plusLevels[id] >= MAX_PLUS_LEVEL) return null;
  return { ...progress, spares, plusLevels: { ...progress.plusLevels, [id]: progress.plusLevels[id] + 1 } };
}

// ---------------------------------------------------------------- Stages und Belohnungen

/** Eine Stage ist offen, wenn alle Stages davor geschafft sind. */
export function isStageUnlocked(progress: Progress, stageId: StageId): boolean {
  const index = STAGES.findIndex((stage) => stage.id === stageId);
  return index <= 0 || progress.clearedStages.includes(STAGES[index - 1].id);
}

/**
 * Sieg: volle Stage-Belohnung an XP und Knochen, beim ersten Mal doppelt, dazu ggf. ein neuer Basis-Hund
 * und mit etwas Glück der Welt-Schatz der Stage (beim ersten Sieg garantiert).
 * Niederlage: Trostpreis bis zu 30 % der XP, je nach Schaden an der Gegner-Basis; keine Knochen, kein Schatz.
 * `random` liefert Zahlen in [0, 1) und wird nur für den Schatz-Wurf benutzt.
 */
export function computeBattleReward(
  progress: Progress,
  stage: StageDef,
  won: boolean,
  enemyBaseHpRatio: number,
  random: () => number = Math.random,
): BattleReward {
  if (!won) {
    const damageDone = Math.max(0, Math.min(1, 1 - enemyBaseHpRatio));
    return {
      xp: Math.round((stage.xpReward * 0.3 * damageDone) / 5) * 5,
      bones: 0,
      firstClear: false,
      unlockedDog: null,
      treasure: null,
      dogTags: {},
    };
  }
  const firstClear = !progress.clearedStages.includes(stage.id);
  const factor = firstClear ? 2 : 1;
  const unlock = stage.unlocksDog;
  const quality = rollTreasure(random, firstClear);
  const previous = progress.treasures[stage.id] ?? null;
  return {
    xp: stage.xpReward * factor,
    bones: stage.boneReward * factor,
    firstClear,
    unlockedDog: unlock && !progress.owned.includes(unlock) ? unlock : null,
    treasure:
      quality === null
        ? null
        : { stage: stage.id, quality, previous, improved: previous === null || quality > previous },
    dogTags: {},
  };
}

export function applyBattleReward(
  progress: Progress,
  stageId: StageId,
  won: boolean,
  reward: BattleReward,
): Progress {
  const clearedStages =
    won && !progress.clearedStages.includes(stageId)
      ? [...progress.clearedStages, stageId]
      : progress.clearedStages;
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
    clearedStages,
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
      xp: Math.round((event.xpReward * 0.3 * damageDone) / 5) * 5,
      bones: 0,
      firstClear: false,
      unlockedDog: null,
      treasure: null,
      dogTags: {},
    };
  }
  const dogTags: Partial<Record<DogTagKind, number>> = { ...event.tagDrops };
  if (event.bonusTag && random() < event.bonusTag.chance) {
    dogTags[event.bonusTag.kind] = (dogTags[event.bonusTag.kind] ?? 0) + 1;
  }
  const newCrazed = event.crazedDog && !progress.crazedDogs.includes(event.crazedDog) ? event.crazedDog : null;
  return {
    xp: event.xpReward,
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
 */
export function computeArenaResult(
  progress: Progress,
  opponentRating: number,
  won: boolean,
  serverRating: number | null,
): ArenaResult {
  return {
    won,
    xp: won ? ARENA.winXp : ARENA.lossXp,
    bones: won ? arenaWinBones(progress.arenaRating, opponentRating) : 0,
    ratingBefore: progress.arenaRating,
    ratingAfter: serverRating ?? nextLocalRating(progress.arenaRating, won),
    ranked: serverRating !== null,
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
    xp: rank.xp,
    bones: (rank.bones + newRanks.reduce((sum, candidate) => sum + candidate.milestoneBones, 0)) * boneFactor,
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

  const dojoHighscore = clampInt(data.dojoHighscore, 0, Number.MAX_SAFE_INTEGER, 0);
  return {
    xp: clampInt(data.xp, 0, Number.MAX_SAFE_INTEGER, 0),
    // Ältere Stände ohne Knochen bekommen das Startgeschenk nachträglich.
    bones: clampInt(data.bones, 0, Number.MAX_SAFE_INTEGER, START_BONES),
    upgrades: {
      dogs: dogRecord((id) => clampInt(rawDogs[id], 1, MAX_UPGRADE_LEVEL, 1)),
      house: clampInt(rawUpgrades.house, 1, MAX_UPGRADE_LEVEL, 1),
      regen: clampInt(rawUpgrades.regen, 1, MAX_UPGRADE_LEVEL, 1),
    },
    plusLevels: dogRecord((id) => clampInt(rawPlus[id], 0, MAX_PLUS_LEVEL, 0)),
    owned,
    spares: dogRecord((id) => clampInt(rawSpares[id], 0, 9999, 0)),
    clearedStages,
    deck,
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
      score: clampInt(data.score, 0, 10_000_000, 0),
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
