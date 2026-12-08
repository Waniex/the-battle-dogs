import { DECK_SIZE, DEFAULT_DECK, DOGS, DOG_ORDER, EVOLUTION_LEVEL, STARTER_DOGS } from './config';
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
import type { DogForm, DogId, GameMode, StageId } from './types';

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
  /** Knochen insgesamt, einschließlich der einmaligen Rang-Prämien. */
  bones: number;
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

/** Form, in der ein Hund antritt: die gewählte, sofern die Evolution schon freigeschaltet ist. */
export function activeForm(progress: Progress, id: DogId): DogForm {
  return progress.forms[id] === 'evolved' && isEvolutionUnlocked(progress, id) ? 'evolved' : 'normal';
}

export function activeForms(progress: Progress): Record<DogId, DogForm> {
  return dogRecord((id) => activeForm(progress, id));
}

/** Wechselt die Form eines Hundes; null, solange die Evolution nicht freigeschaltet ist. */
export function setDogForm(progress: Progress, id: DogId, form: DogForm): Progress | null {
  if (form === 'evolved' && !isEvolutionUnlocked(progress, id)) return null;
  return { ...progress, forms: { ...progress.forms, [id]: form } };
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

// ---------------------------------------------------------------- Hundeschul-Dojo

/**
 * Wertet einen Dojo-Durchgang aus: Rang nach Punkten, XP und Knochen für den Rang,
 * dazu einmalige Knochen-Prämien für jeden Rang, der zum ersten Mal erreicht wurde.
 */
export function computeDojoReport(
  progress: Progress,
  score: number,
  wave: number,
  deck: ReadonlyArray<DogId>,
  date: string,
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
    bones: rank.bones + newRanks.reduce((sum, candidate) => sum + candidate.milestoneBones, 0),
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

  // Besitz: fehlt die Liste, stammt der Stand aus einer älteren Version und behält seine sechs Hunde.
  const owned: DogId[] = [];
  const ownedSource: ReadonlyArray<unknown> = Array.isArray(data.owned) ? data.owned : LEGACY_DOGS;
  for (const id of DOG_ORDER) {
    if (ownedSource.includes(id) || STARTER_DOGS.includes(id)) owned.push(id);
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
    forms: dogRecord((id) => (rawForms[id] === 'evolved' ? 'evolved' : 'normal')),
    dojoHighscore,
    dojoRanks: Array.isArray(data.dojoRanks)
      ? DOJO_RANKS.map((rank) => rank.id).filter((id) => (data.dojoRanks as unknown[]).includes(id))
      : [],
    dojoRuns: sanitizeDojoRuns(data.dojoRuns, dojoHighscore),
    lastClaimDate: isValidDateString(data.lastClaimDate) ? data.lastClaimDate : '',
    dailyStep: clampInt(data.dailyStep, 0, DAILY_DAYS, 0),
    treasures: sanitizeTreasures(data.treasures),
    kennelName: sanitizeKennelName(data.kennelName),
  };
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
