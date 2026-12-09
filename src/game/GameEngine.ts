import {
  ATTACHMENTS,
  BOSS,
  BOSS_ESCORT,
  BOWL_LEVELS,
  BOWL_UPGRADE_COSTS,
  DOG_BASE_HP,
  DOG_ORDER,
  ELITE,
  ENEMIES,
  MAX_PLAYER_UNITS,
  START_TREATS,
  SUDDEN_DEATH,
  WORLD,
  bellStats,
  catnipStats,
  getDogDef,
  hydrantStats,
  isUberRarity,
  mortarStats,
} from './config';
import {
  CRIT_MULTIPLIER,
  STATUS,
  evadeEvery,
  healAura,
  isKnockbackImmune,
  isStatusImmune,
  isUntouchable,
  isWaveImmune,
  knockbackHealShare,
  omniReach,
  pushbackDistance,
  resolveGuaranteedCrit,
  resolveHit,
  resolveWaveHit,
  reviveAbility,
  rollStatusEffects,
  toxicDamage,
  type HitResult,
} from './combat';
import { MAX_DEPLOY_LIMIT, stageBossTriggers, stageEnemies, type BossTrigger, type StageModifier } from '../data/stages';
import { FLOOR_RULES } from '../data/towerFloors';
import { ARENA, defenseLevel, type ArenaDefenseEntry } from './arena';
import { DOJO, dojoRankForScore } from './dojo';
import { dogStatMultiplier, type BattleSetup } from './progress';
import { houseHpMultiplier, regenMultiplier, siloMultiplier, towerCoolingMultiplier } from './economy';
import { FORTRESS_SHIELD, SNIPER, type BoosterId } from './boosters';
import type { BattleSpeed, DamageTag } from './battleSettings';
import { newGamePlusMultiplier } from './prestige';
import type {
  Base,
  BossHud,
  DogId,
  Effect,
  EffectKind,
  EnemyId,
  FloorModifier,
  GameEvent,
  GameMode,
  GameStatus,
  HudSnapshot,
  MortarShell,
  Shockwave,
  Side,
  Unit,
  UnitDef,
} from './types';

type DamageFollowUp = 'none' | 'shove' | 'force';

function freshCooldowns(): Record<DogId, number> {
  const cooldowns = {} as Record<DogId, number>;
  for (const id of DOG_ORDER) cooldowns[id] = 0;
  return cooldowns;
}

const KNOCKBACK = { duration: 0.45, distance: 70, height: 38 } as const;
const SHOVE = { duration: 0.26, distance: 30, height: 10 } as const;
/** Flugbahn, wenn ein Treffer mit PUSHBACK einen Hund zurückstößt. */
const PUSH = { duration: 0.32, height: 16 } as const;
const DEATH_FADE = 0.35;

/** Auto-Rudel-CPU: Takt, Abstände zur Hundehütte und Spar-Regeln. */
const AUTO_PILOT = {
  /** Sekunden zwischen zwei Entscheidungen. */
  interval: 0.25,
  /** Gegner so nah an der Hütte gelten als Gefahr: Aufsatz zünden, Napf ruhen lassen. */
  dangerDistance: 260,
  /** Gegner so nah an der Hütte gelten als „in der Nähe“: Blocker an die Front. */
  threatDistance: 650,
  /** Ab so vielen Gegnern (oder mit Boss) hält die CPU 3 statt 2 Blocker an der Front. */
  crowd: 4,
  minBlockers: 2,
  maxBlockers: 3,
  /** Blocker sind Nahkämpfer mit kürzerer Reichweite und höchstens diesem Preis. */
  meleeRange: 100,
  blockerMaxCost: 300,
  /** Ist der teuerste Angreifer in so vielen Sekunden bezahlbar, spart die CPU auf ihn. */
  saveSeconds: 4,
  /** Gespart wird nur auf Angreifer, deren Cooldown höchstens so lange läuft. */
  saveCooldown: 3,
  /** Solange das Lager unter diesem Anteil liegt, spart die CPU auf den nächsten Napf-Ausbau. */
  bowlReserve: 0.85,
} as const;
const SPAWN_OFFSET = 30;

/** Hunde, die im Nahkampf zubeißen statt zu kratzen. */
const BITERS: ReadonlyArray<string> = ['dackel', 'mops', 'bernhardiner', 'cerberus', 'husky'];

type AttackVisual = Exclude<EffectKind, 'spark' | 'text' | 'dust' | 'banner' | 'bolt' | 'ring' | 'shield' | 'splash' | 'explosion'>;

/** Rein optische Darstellung eines Angriffs; beeinflusst weder Schaden noch Reichweite. */
function attackVisual(attacker: Unit): AttackVisual {
  if (attacker.def.evolved && attacker.kind === 'pudel') return 'guitar';
  if (attacker.def.evolved && attacker.kind === 'chihuahua') return 'shuriken';
  if (attacker.def.projectile !== 'none') return attacker.def.projectile;
  return BITERS.includes(attacker.kind) ? 'bite' : 'claw';
}

/** Ob der Treffer den dreifachen Konter-Schaden auslöst (nur für das Popup „3x KONTER!"). */
function isMassiveCounter(attacker: UnitDef, target: UnitDef): boolean {
  return attacker.abilities.some(
    (ability) => ability.type === 'MASSIVE_DAMAGE' && ability.traits.some((trait) => target.traits.includes(trait)),
  );
}

interface QueuedSpawn {
  at: number;
  kind: EnemyId;
  scale: number;
  elite: boolean;
}

interface SpawnOptions {
  /** Eigener Schadens-Multiplikator; fehlt = derselbe wie für HP. */
  damageScale?: number;
  elite?: boolean;
}

/**
 * New Game+: Auf Prestige-Stufe n bekommen alle Gegner und Bosse einer Kampagnen-Stage (1 + 0,2 · n)-fache
 * HP und Angriff. Dojo, Arena und Events kommen nie mit gesetztem newGamePlus und bleiben unverändert.
 */
function withNewGamePlus(setup: BattleSetup): BattleSetup {
  const level = setup.newGamePlus ?? 0;
  if (setup.mode !== 'CAMPAIGN' || level <= 0) return setup;
  const multiplier = newGamePlusMultiplier(level);
  return {
    ...setup,
    stage: { ...setup.stage, enemyScale: setup.stage.enemyScale * multiplier, bossScale: setup.stage.bossScale * multiplier },
  };
}

/**
 * Reine Spiellogik ohne DOM- oder React-Abhängigkeit.
 * Die UI ruft update(dt) im festen Zeitschritt auf, liest den Zustand
 * zum Zeichnen und schickt Spieler-Aktionen über deploy()/upgradeBowl().
 */
export class GameEngine {
  dogBase!: Base;
  enemyBase!: Base;
  units: Unit[] = [];
  effects: Effect[] = [];
  status: GameStatus = 'playing';
  paused = false;
  treats = START_TREATS;
  bowlLevel = 1;
  elapsed = 0;
  wave = 0;
  dogsDeployed = 0;
  enemiesDefeated = 0;
  shockwaves: Shockwave[] = [];
  /** Knochen des Mörsers, die gerade in der Luft sind. */
  mortarShells: MortarShell[] = [];
  /** Sekunden, die der Hütten-Aufsatz bereits geladen hat. */
  towerCharge = 0;
  bossSpawned = false;
  /** Verursachter Schaden an Gegnern und am Kratzbaum; im Dojo der Punktestand. */
  score = 0;
  /** Arena: Leckerli-Kasse der gegnerischen Hütte. */
  enemyTreats = START_TREATS;
  /** Arena: Index des Verteidigers, der als Nächstes losgeschickt wird. */
  defenderIndex = 0;
  /** Kampf-Booster dieses Kampfs; ein Neustart über restart() verbraucht sie. */
  boosters: BoosterId[] = [];
  /** Scharfschütze: Sekunden bis zum nächsten Schuss. */
  sniperTimer: number = SNIPER.interval;
  /** Sudden Death: true, sobald der Sensenmann-Kater erschienen ist. */
  suddenDeath = false;
  /** Sudden Death: true, sobald die 30-Sekunden-Warnung lief. */
  private suddenDeathWarned = false;
  /** Kampfgeschwindigkeit: So viele Logik-Schritte laufen je Zeitschritt (Sub-Steps). */
  speed: BattleSpeed = 1;
  /** Auto-Rudel-CPU: true, solange die KI das Deck steuert. */
  autoPilot = false;
  /** Auto-Rudel-CPU: Sekunden bis zur nächsten Entscheidung. */
  private autoTimer = 0;
  /** Arena: Rest-Cooldown je Verteidiger (gleiche Reihenfolge wie das Verteidigungs-Team). */
  private defenderCooldowns: number[] = [];

  private cooldowns: Record<DogId, number> = freshCooldowns();
  /** Gegnerarten, die in diesem Kampf (auch über Neustarts hinweg) erschienen sind; das Lexikon schaltet sie frei. */
  private encountered = new Set<EnemyId>();
  private events: GameEvent[] = [];
  private spawnQueue: QueuedSpawn[] = [];
  /** Kampagne: Boss-Auftritte der Stage nach Schwelle absteigend; firedTriggers zählt die bereits erschienenen. */
  private bossTriggers: BossTrigger[] = [];
  private firedTriggers = 0;
  private waveTimer = 0;
  private nextUid = 1;
  /** Dojo: zuletzt angekündigter Rang und zuletzt getickte Sekunde. */
  private announcedRank = dojoRankForScore(0).id;
  private lastTick = Number.POSITIVE_INFINITY;
  /** Stage und dauerhafte Upgrades, mit denen dieser Kampf läuft. */
  readonly setup: BattleSetup;

  constructor(setup: BattleSetup) {
    this.setup = withNewGamePlus(setup);
    this.boosters = [...(setup.boosters ?? [])];
    this.reset();
  }

  /** Neuer Versuch derselben Stage: Die gekauften Booster galten nur für den ersten Kampf. */
  restart(): void {
    this.boosters = [];
    this.reset();
  }

  hasBooster(id: BoosterId): boolean {
    return this.boosters.includes(id);
  }

  reset(): void {
    const { stage, upgrades } = this.setup;
    // Festungs-Schild: Die Hütte startet mit +30 % HP.
    const shield = this.hasBooster('fortressShield') ? FORTRESS_SHIELD.hpFactor : 1;
    const houseHp = Math.round(DOG_BASE_HP * houseHpMultiplier(upgrades.house) * shield);
    this.dogBase = { side: 'dog', x: WORLD.dogBaseX, hp: houseHp, maxHp: houseHp, shake: 0, invincible: false };
    this.enemyBase = {
      side: 'enemy',
      x: WORLD.enemyBaseX,
      hp: stage.enemyBaseHp,
      maxHp: stage.enemyBaseHp,
      shake: 0,
      // Im Dojo steht rechts der unzerstörbare Meister-Kratzbaum.
      invincible: this.mode === 'DOJO',
    };
    this.score = 0;
    this.units = [];
    this.effects = [];
    this.status = 'playing';
    this.paused = false;
    // Max-Napf-Start: Der Fressnapf steht von Beginn an auf der höchsten Stufe.
    this.bowlLevel = this.hasBooster('maxBowl') ? BOWL_LEVELS.length : 1;
    this.treats = Math.min(this.maxTreatsFor(this.bowlLevel), START_TREATS + this.setup.bonuses.startTreats);
    this.sniperTimer = SNIPER.interval / 2;
    this.autoTimer = 0;
    this.elapsed = 0;
    this.wave = 0;
    this.dogsDeployed = 0;
    this.enemiesDefeated = 0;
    this.shockwaves = [];
    this.mortarShells = [];
    this.towerCharge = 0;
    this.bossSpawned = false;
    this.suddenDeath = false;
    this.suddenDeathWarned = false;
    // Im Dojo kommen Bosse per Welle, der Kratzbaum verliert nie HP.
    this.bossTriggers = this.mode === 'DOJO' ? [] : stageBossTriggers(stage);
    this.firedTriggers = 0;
    this.cooldowns = freshCooldowns();
    this.events = [];
    this.spawnQueue = [];
    this.waveTimer = stage.firstWaveAt;
    // Vorhut: schnelle Gegner rennen schon nach wenigen Sekunden los, unabhängig von den Wellen.
    const vanguard = stage.vanguard;
    vanguard?.kinds.forEach((kind, index) => {
      this.enqueueSpawn({ at: vanguard.at[index], kind, scale: stage.enemyScale, elite: false });
    });
    this.nextUid = 1;
    this.announcedRank = dojoRankForScore(0).id;
    this.lastTick = Number.POSITIVE_INFINITY;
    this.enemyTreats = START_TREATS;
    this.defenderIndex = 0;
    this.defenderCooldowns = this.defense.map(() => 0);
  }

  // ---------------------------------------------------------------- Arena: die gegnerische Hütte spielt selbst

  /** Verteidigungs-Team des Gegners in Spawn-Reihenfolge; leer außerhalb der Arena. */
  get defense(): ReadonlyArray<ArenaDefenseEntry> {
    return this.mode === 'ARENA' ? (this.setup.arenaDefense ?? []) : [];
  }

  /** Fressnapf-Stufe der gegnerischen Hütte: steigt mit der Zeit wie bei einem menschlichen Spieler. */
  get enemyBowlLevel(): number {
    return Math.min(BOWL_LEVELS.length, 1 + Math.floor(this.elapsed / ARENA.aiBowlEverySeconds));
  }

  /** Leckerli-Tempo des Gegners: Fressnapf-Stufe mal Regenerations-Upgrade passend zum Team-Level. */
  get enemyRegenPerSecond(): number {
    const regenLevel = Math.max(1, Math.min(10, Math.round(defenseLevel(this.defense))));
    return BOWL_LEVELS[this.enemyBowlLevel - 1].regen * regenMultiplier(regenLevel);
  }

  /** Werte eines gegnerischen Hundes: wie ein eigener Hund, aber auf der Seite der Gegner. */
  private defenderDef(entry: ArenaDefenseEntry): UnitDef {
    return { ...getDogDef(entry.dog, entry.form), side: 'enemy' };
  }

  /** Schickt die Verteidiger strikt in der festgelegten Reihenfolge los, sobald Leckerlis und Cooldown reichen. */
  private updateArena(dt: number): void {
    const defense = this.defense;
    if (defense.length === 0) return;
    this.enemyTreats = Math.min(BOWL_LEVELS[this.enemyBowlLevel - 1].max, this.enemyTreats + this.enemyRegenPerSecond * dt);
    this.defenderCooldowns = this.defenderCooldowns.map((remaining) => Math.max(0, remaining - dt));
    const entry = defense[this.defenderIndex];
    const def = getDogDef(entry.dog, entry.form);
    if (this.enemyTreats < def.cost || this.defenderCooldowns[this.defenderIndex] > 0) return;
    this.enemyTreats -= def.cost;
    this.defenderCooldowns[this.defenderIndex] = def.cooldown;
    this.spawnUnit(this.defenderDef(entry), this.enemyBase.x - SPAWN_OFFSET, dogStatMultiplier(entry.level));
    this.enemyBase.shake = 0.15;
    this.events.push({ type: 'deploy', kind: entry.dog });
    this.defenderIndex = (this.defenderIndex + 1) % defense.length;
  }

  // ---------------------------------------------------------------- Spieler-Aktionen

  deploy(id: DogId): boolean {
    if (this.status !== 'playing' || this.paused) return false;
    const def = getDogDef(id, this.setup.forms[id]);
    if (!this.setup.deck.includes(id) || this.cooldowns[id] > 0 || this.treats < def.cost) {
      this.events.push({ type: 'deny' });
      return false;
    }
    if (this.isBlocked(id)) {
      this.denyWithHint('Keine Ultra-Seltenen erlaubt!');
      return false;
    }
    const limit = this.deployLimit;
    if (this.dogsOnField >= limit) {
      this.denyWithHint(`Rudel voll (${limit}/${limit})!`);
      return false;
    }
    this.treats -= def.cost;
    this.cooldowns[id] = this.cooldownFor(def.cooldown);
    // Level-Multiplikator plus Welt-Boni aus den Schätzen (Welt 2: HP, Welt 3: Angriff).
    const level = dogStatMultiplier(this.setup.upgrades.dogs[id]);
    const { dogHp, dogAtk } = this.setup.bonuses;
    this.spawnUnit(def, this.dogBase.x + SPAWN_OFFSET, level * dogHp, { damageScale: level * dogAtk });
    this.dogsDeployed++;
    this.events.push({ type: 'deploy', kind: id });
    return true;
  }

  /** Abgelehnter Einsatz wegen einer Stage-Regel: Ton und kurzer Hinweis über der Hundehütte. */
  private denyWithHint(text: string): void {
    this.events.push({ type: 'deny' });
    if (this.effects.some((effect) => effect.kind === 'text' && effect.text === text)) return;
    this.addEffect('text', this.dogBase.x + 40, -150, 1.2, text, '#ff8787', this.dogBase.x + 40, 0, 16);
  }

  // ---------------------------------------------------------------- Stage-Regeln

  hasModifier(modifier: StageModifier): boolean {
    return this.setup.stage.modifiers?.includes(modifier) === true;
  }

  /** Sonderregel der Kratzbaum-Turm-Etage; null in allen anderen Kämpfen. */
  get floorModifier(): FloorModifier | null {
    return this.setup.stage.floorModifier ?? null;
  }

  hasFloorRule(rule: FloorModifier): boolean {
    return this.floorModifier === rule;
  }

  /** Turm-Regel „Ohne Aufsatz“: Der Hütten-Aufsatz lädt nicht und lässt sich nicht auslösen. */
  get towerDisabled(): boolean {
    return this.hasFloorRule('NO_ATTACHMENT');
  }

  /** Gegnerarten, denen der Spieler in diesem Kampf begegnet ist, in Reihenfolge des ersten Auftritts. */
  get encounteredEnemies(): EnemyId[] {
    return [...this.encountered];
  }

  /** Hunde, die eine Stage-Regel sperrt (NO_UBER: alle Ultra- und Legend-Seltenen). */
  isBlocked(id: DogId): boolean {
    return this.hasModifier('NO_UBER') && isUberRarity(getDogDef(id, this.setup.forms[id]).rarity);
  }

  /**
   * Höchstzahl eigener Hunde auf dem Feld: allgemein 15, mit der Stage-Regel MAX_DEPLOY_10 nur 10.
   * Im Dojo (auch in der Dojo-Saison) gibt es kein Limit, dort zählt nur, wie viel das Rudel austeilt.
   */
  get deployLimit(): number {
    if (this.mode === 'DOJO') return Number.POSITIVE_INFINITY;
    if (this.hasFloorRule('LONE_WOLF')) return FLOOR_RULES.loneWolfLimit;
    return this.hasModifier('MAX_DEPLOY_10') ? MAX_DEPLOY_LIMIT : MAX_PLAYER_UNITS;
  }

  /** Ob in diesem Kampf der Sensenmann-Kater nach 3 Minuten erscheint (Kampagnen-Stages und Events). */
  get hasSuddenDeath(): boolean {
    return this.mode === 'CAMPAIGN';
  }

  /** Sekunden bis zum Sensenmann; null, wenn er nicht (mehr) kommt. */
  get suddenDeathIn(): number | null {
    if (!this.hasSuddenDeath || this.suddenDeath) return null;
    return Math.max(0, SUDDEN_DEATH.after - this.elapsed);
  }

  /** Lebende eigene Hunde auf dem Feld. */
  get dogsOnField(): number {
    let count = 0;
    for (const unit of this.units) if (unit.side === 'dog' && unit.hp > 0) count++;
    return count;
  }

  /** Slot-Cooldown mit dem Welt-Bonus des Phönix-Halsbands. */
  private cooldownFor(base: number): number {
    return base * this.setup.bonuses.cooldown;
  }

  /** Turbo-Wellen: Abstand zwischen Wellen und Gegnern halbiert. */
  private get spawnTempo(): number {
    return this.hasModifier('FAST_ENEMY_SPAWN') ? 0.5 : 1;
  }

  upgradeBowl(): boolean {
    if (this.status !== 'playing' || this.paused) return false;
    const cost = this.bowlUpgradeCost();
    if (cost === null || this.treats < cost) {
      this.events.push({ type: 'deny' });
      return false;
    }
    this.treats -= cost;
    this.bowlLevel++;
    this.events.push({ type: 'upgrade' });
    return true;
  }

  /** Löst den gewählten Hütten-Aufsatz aus, sobald er voll geladen ist. */
  fireTower(): boolean {
    if (this.status !== 'playing' || this.paused) return false;
    if (this.towerDisabled) {
      this.denyWithHint('Aufsatz auf dieser Etage abgeschaltet!');
      return false;
    }
    if (this.towerCharge < this.towerChargeSeconds) {
      this.events.push({ type: 'deny' });
      return false;
    }
    const { id, level } = this.setup.attachment;
    switch (id) {
      case 'bell':
        this.fireBell(level);
        break;
      case 'hydrant':
        this.fireHydrant(level);
        break;
      case 'catnip':
        this.fireCatnip(level);
        break;
      case 'mortar':
        this.fireMortar(level);
        break;
    }
    this.towerCharge = 0;
    this.dogBase.shake = 0.2;
    this.events.push({ type: 'tower', attachment: id });
    return true;
  }

  /** Mega-Bell-Kanone: Schallwelle über die ganze Lane, Schaden und Rückstoß für alle Gegner. */
  private fireBell(level: number): void {
    const stats = bellStats(level);
    this.shockwaves.push({
      side: 'dog',
      style: 'sound',
      freezeSeconds: 0,
      x: this.dogBase.x + WORLD.baseHalfWidth,
      speed: stats.waveSpeed,
      damage: stats.damage,
      knockbackDistance: stats.knockbackDistance,
      age: 0,
      hitUids: [],
    });
  }

  /**
   * Hydranten-Werfer: Wasserwelle über die Lane. Friert jeden Gegner ein, den sie erreicht,
   * und löscht Boss-Druckwellen, die gerade unterwegs sind oder ihr entgegenkommen.
   */
  private fireHydrant(level: number): void {
    const stats = hydrantStats(level);
    for (const wave of this.shockwaves) {
      if (wave.side === 'enemy') this.extinguish(wave);
    }
    this.shockwaves = this.shockwaves.filter((wave) => wave.side !== 'enemy');
    this.shockwaves.push({
      side: 'dog',
      style: 'water',
      freezeSeconds: stats.freezeSeconds,
      x: this.dogBase.x + WORLD.baseHalfWidth,
      speed: stats.waveSpeed,
      damage: stats.damage,
      knockbackDistance: 0,
      age: 0,
      hitUids: [],
    });
  }

  /** Katzenminze-Katapult: Alle Gegner auf der Lane werden langsamer und machen weniger Schaden. */
  private fireCatnip(level: number): void {
    const stats = catnipStats(level);
    const fromX = this.dogBase.x + 10;
    for (const unit of this.units) {
      if (unit.side !== 'enemy' || unit.hp <= 0 || unit.state === 'dead') continue;
      const duration = (unit.def.traits.includes('BOSS') ? STATUS.bossDurationFactor : 1) * this.statusFactor('dog');
      unit.slowTimer = Math.max(unit.slowTimer, stats.slowSeconds * duration);
      unit.weakenTimer = Math.max(unit.weakenTimer, stats.slowSeconds * duration);
      unit.weakenAmount = Math.max(unit.weakenAmount, stats.weaken);
      const y = -unit.y - (unit.def.hoverHeight ?? 0) - 40;
      this.addEffect('catnipShot', fromX, -150, stats.flight, '', '#69db7c', unit.x, y);
      this.addEffect('catnip', unit.x, y, 0.9, '', '#69db7c');
      this.addEffect('text', unit.x, y - 24, 0.9, 'MIAU?', '#8ce99a', unit.x, 0, 14);
    }
  }

  /** Knochen-Mörser: schwerer Knochen auf den vordersten Gegner, ohne Gegner auf die Gegner-Basis. */
  private fireMortar(level: number): void {
    const stats = mortarStats(level);
    const target = this.frontmostEnemy();
    this.mortarShells.push({
      fromX: this.dogBase.x + 6,
      toX: target ? target.x : this.enemyBase.x - WORLD.baseHalfWidth,
      age: 0,
      flight: stats.flight,
      targetUid: target ? target.uid : -1,
      damage: stats.damage,
    });
  }

  /** Lebender Gegner, der der Hundehütte am nächsten steht. */
  private frontmostEnemy(): Unit | null {
    let front: Unit | null = null;
    for (const unit of this.units) {
      if (unit.side !== 'enemy' || unit.hp <= 0 || unit.state === 'dead' || isUntouchable(unit.def)) continue;
      if (!front || unit.x < front.x) front = unit;
    }
    return front;
  }

  /** Lädt der Aufsatz so lange, bis er wieder feuern kann; die Turm-Kühlung verkürzt die Ladezeit. */
  get towerChargeSeconds(): number {
    return ATTACHMENTS[this.setup.attachment.id].chargeSeconds * towerCoolingMultiplier(this.setup.upgrades.towerCooling);
  }

  togglePause(): void {
    if (this.status === 'playing') this.paused = !this.paused;
  }

  /** Stellt die Kampfgeschwindigkeit ein: 1x, 2x oder 3x. */
  setSpeed(speed: BattleSpeed): void {
    this.speed = speed;
  }

  /** Ob die kostenlose Auto-Rudel-CPU in diesem Kampf eingeschaltet werden darf. */
  get autoPilotAvailable(): boolean {
    return this.setup.autoPilotAvailable === true;
  }

  /** Schaltet die Auto-Rudel-CPU ein oder aus; ohne Freischaltung bleibt sie aus. */
  setAutoPilot(on: boolean): void {
    this.autoPilot = on && this.autoPilotAvailable;
    this.autoTimer = 0;
  }

  /**
   * Ein fester Zeitschritt in Kampfgeschwindigkeit: Bei 2x und 3x läuft die Simulation zwei- bzw. dreimal
   * mit demselben kleinen dt (Sub-Steps) statt einmal mit vergrößertem dt. So werden Kollisionen,
   * Reichweiten-Checks und Rückstöße nie übersprungen, und alle Timer, auch der Dojo-Countdown,
   * laufen genau im gewählten Tempo.
   */
  advance(step: number): void {
    for (let i = 0; i < this.speed; i++) this.update(step);
  }

  // ---------------------------------------------------------------- Abfragen

  get mode(): GameMode {
    return this.setup.mode;
  }

  /** Dojo: verbleibende Sekunden bis zur Abrechnung; in der Kampagne 0. */
  get timeLeft(): number {
    if (this.mode === 'DOJO') return Math.max(0, DOJO.duration - this.elapsed);
    if (this.mode === 'ARENA') return Math.max(0, ARENA.duration - this.elapsed);
    return 0;
  }

  get maxTreats(): number {
    return this.maxTreatsFor(this.bowlLevel);
  }

  /** Lager des Fressnapfs auf einer Stufe, vergrößert durch den Quantum-Napf und das Leckerli-Silo. */
  private maxTreatsFor(level: number): number {
    const base = BOWL_LEVELS[level - 1].max * this.setup.bonuses.treatCap * siloMultiplier(this.setup.upgrades.silo);
    return Math.round(base * this.turboTreatFactor);
  }

  get regenPerSecond(): number {
    const base = BOWL_LEVELS[this.bowlLevel - 1].regen * regenMultiplier(this.setup.upgrades.regen) * this.setup.bonuses.regen;
    return base * this.turboTreatFactor;
  }

  /** Turm-Regel „Turbo-Chaos“: doppeltes Leckerli-Lager und doppelte Regeneration. */
  private get turboTreatFactor(): number {
    return this.hasFloorRule('TURBO_CHAOS') ? FLOOR_RULES.turboTreats : 1;
  }

  bowlUpgradeCost(): number | null {
    return this.bowlLevel >= BOWL_LEVELS.length ? null : BOWL_UPGRADE_COSTS[this.bowlLevel - 1];
  }

  /** Gibt alle seit dem letzten Aufruf entstandenen Ereignisse zurück (für Sound). */
  drainEvents(): GameEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  getHudSnapshot(): HudSnapshot {
    const bowlCost = this.bowlUpgradeCost();
    return {
      mode: this.mode,
      timeLeft: this.timeLeft,
      score: this.score,
      status: this.status,
      paused: this.paused,
      treats: Math.floor(this.treats),
      maxTreats: this.maxTreats,
      regenPerSecond: Math.round(this.regenPerSecond * 10) / 10,
      bowlLevel: this.bowlLevel,
      bowlMaxLevel: BOWL_LEVELS.length,
      bowlUpgradeCost: bowlCost,
      bowlAffordable: bowlCost !== null && this.treats >= bowlCost,
      slots: this.setup.deck.map((id) => {
        const def = getDogDef(id, this.setup.forms[id]);
        const remaining = this.cooldowns[id];
        const blocked = this.isBlocked(id);
        return {
          id,
          name: def.name,
          form: this.setup.forms[id],
          cost: def.cost,
          cooldownRemaining: remaining,
          cooldownTotal: this.cooldownFor(def.cooldown),
          affordable: this.treats >= def.cost,
          ready: !blocked && remaining <= 0 && this.treats >= def.cost,
          blocked,
        };
      }),
      wave: this.wave,
      nextWaveIn: Math.max(0, this.waveTimer),
      elapsed: this.elapsed,
      dogBaseHp: Math.ceil(this.dogBase.hp),
      dogBaseMaxHp: this.dogBase.maxHp,
      enemyBaseHp: Math.ceil(this.enemyBase.hp),
      enemyBaseMaxHp: this.enemyBase.maxHp,
      dogsDeployed: this.dogsDeployed,
      dogsOnField: this.dogsOnField,
      deployLimit: this.deployLimit,
      suddenDeathIn: this.suddenDeathIn,
      suddenDeath: this.suddenDeath,
      enemiesDefeated: this.enemiesDefeated,
      towerId: this.setup.attachment.id,
      towerLevel: this.setup.attachment.level,
      towerCharge: this.towerDisabled ? 0 : Math.min(1, this.towerCharge / this.towerChargeSeconds),
      towerDisabled: this.towerDisabled,
      floorModifier: this.floorModifier,
      towerReady: this.towerCharge >= this.towerChargeSeconds,
      towerSecondsLeft: Math.max(0, this.towerChargeSeconds - this.towerCharge),
      bossSpawned: this.bossSpawned,
      enemyTreats: Math.floor(this.enemyTreats * (this.mode === 'ARENA' ? 1 : 0)),
      boosters: [...this.boosters],
      sniperCharge: this.hasBooster('sniper') ? 1 - this.sniperTimer / SNIPER.interval : 0,
      nextDefender: this.defense[this.defenderIndex]?.dog ?? null,
      speed: this.speed,
      autoPilotAvailable: this.autoPilotAvailable,
      autoPilot: this.autoPilot,
      boss: this.bossHud(),
    };
  }

  /** Vorderster lebender Boss (der Hundehütte am nächsten) für den großen Lebensbalken im HUD. */
  private bossHud(): BossHud | null {
    const bosses = this.units.filter(
      (unit) => unit.side === 'enemy' && unit.hp > 0 && unit.state !== 'dead' && unit.def.traits.includes('BOSS'),
    );
    if (bosses.length === 0) return null;
    const lead = bosses.reduce((front, unit) => (unit.x < front.x ? unit : front));
    return {
      uid: lead.uid,
      kind: lead.kind,
      name: lead.def.name,
      traits: lead.def.traits.filter((trait) => trait !== 'BOSS'),
      hp: Math.ceil(lead.hp),
      maxHp: lead.maxHp,
      thresholds: (lead.def.phaseSummons ?? []).map((phase) => phase.below),
      others: bosses.length - 1,
    };
  }

  // ---------------------------------------------------------------- Simulation

  update(dt: number): void {
    if (this.paused) return;

    this.updateEffects(dt);
    this.dogBase.shake = Math.max(0, this.dogBase.shake - dt);
    this.enemyBase.shake = Math.max(0, this.enemyBase.shake - dt);

    if (this.status !== 'playing') {
      for (const unit of this.units) this.updateUnit(unit, dt, false);
      this.removeFinishedUnits();
      return;
    }

    this.elapsed += dt;
    this.treats = Math.min(this.maxTreats, this.treats + this.regenPerSecond * dt);
    for (const id of DOG_ORDER) {
      this.cooldowns[id] = Math.max(0, this.cooldowns[id] - dt);
    }

    const chargeSeconds = this.towerChargeSeconds;
    if (!this.towerDisabled && this.towerCharge < chargeSeconds) {
      this.towerCharge = Math.min(chargeSeconds, this.towerCharge + dt);
      if (this.towerCharge >= chargeSeconds) this.events.push({ type: 'towerReady' });
    }

    if (this.mode === 'ARENA') this.updateArena(dt);
    else this.updateWaves(dt);
    if (this.hasSuddenDeath) this.updateSuddenDeath();
    if (this.autoPilot) this.updateAutoPilot(dt);
    if (this.hasBooster('sniper')) this.updateSniper(dt);
    this.updateShockwaves(dt);
    this.updateMortarShells(dt);
    for (const unit of this.units) this.updateUnit(unit, dt, true);
    if (this.hasFloorRule('STRONG_WIND')) this.applyWind(dt);
    this.removeFinishedUnits();
    if (this.mode === 'DOJO') this.updateDojoSignals();
    this.checkResult();
  }

  // ---------------------------------------------------------------- Kampf-Booster

  /**
   * Auto-Rudel-CPU, viermal pro Sekunde:
   * 1. Zündet den Hütten-Aufsatz bei Gruppen, Bossen oder Gefahr an der Hütte.
   * 2. Sind Gegner in der Nähe, hält sie 2 günstige Blocker an der Front, bei Bossen oder Gruppen 3.
   * 3. Steht die Front, baut sie den Fressnapf aus und spart dafür, solange das Lager nicht fast voll ist.
   * 4. Danach spart sie gezielt auf den teuersten Angreifer, wenn er in wenigen Sekunden bezahlbar ist,
   *    und schickt sonst alle bereiten Hunde, teuerste zuerst; günstige Blocker füllen die Lücken.
   * Der Spieler kann jederzeit selbst Hunde schicken oder die CPU ausschalten.
   */
  private updateAutoPilot(dt: number): void {
    this.autoTimer -= dt;
    if (this.autoTimer > 0) return;
    this.autoTimer = AUTO_PILOT.interval;

    const enemies = this.units.filter((unit) => unit.side === 'enemy' && unit.hp > 0 && unit.state !== 'dead');
    const front = enemies.reduce((nearest, unit) => Math.min(nearest, unit.x), Number.POSITIVE_INFINITY);
    const danger = front < this.dogBase.x + AUTO_PILOT.dangerDistance;
    const nearby = front < this.dogBase.x + AUTO_PILOT.threatDistance;
    const boss = enemies.some((unit) => unit.def.traits.includes('BOSS'));
    if (this.towerCharge >= this.towerChargeSeconds && (enemies.length >= AUTO_PILOT.crowd || boss || danger)) {
      this.fireTower();
    }

    const { blockers, attackers } = this.autoPilotRoles();

    // Blocker an die Front, günstigster zuerst.
    let frontStable = true;
    if (nearby) {
      const wanted = boss || enemies.length >= AUTO_PILOT.crowd ? AUTO_PILOT.maxBlockers : AUTO_PILOT.minBlockers;
      let onField = this.units.filter((unit) => unit.side === 'dog' && unit.hp > 0 && blockers.includes(unit.kind as DogId)).length;
      for (const id of blockers) {
        if (onField >= wanted) break;
        if (this.canAutoDeploy(id) && this.deploy(id)) onField++;
      }
      frontStable = onField >= wanted;
    }

    // Fressnapf, sobald die Front steht.
    const bowlCost = this.bowlUpgradeCost();
    if (bowlCost !== null && frontStable && !danger) {
      if (this.treats >= bowlCost) this.upgradeBowl();
      if (this.treats < this.maxTreats * AUTO_PILOT.bowlReserve) return;
    }

    // Sparziel: der teuerste Angreifer, dessen Cooldown bald abläuft.
    const goal = attackers.find((id) => !this.isBlocked(id) && this.cooldowns[id] <= AUTO_PILOT.saveCooldown);
    if (goal) {
      const cost = getDogDef(goal, this.setup.forms[goal]).cost;
      if (this.canAutoDeploy(goal)) this.deploy(goal);
      else if (cost <= this.maxTreats && cost - this.treats <= this.regenPerSecond * AUTO_PILOT.saveSeconds) return;
    }
    // Was übrig ist, geht an alle bereiten Hunde, teuerste zuerst; günstige Blocker füllen die Lücken.
    for (const id of [...attackers, ...blockers]) {
      if (this.canAutoDeploy(id)) this.deploy(id);
    }
  }

  /**
   * Rollen im Deck für die Auto-Rudel-CPU: Blocker sind die zwei günstigsten Nahkämpfer (ohne passende
   * Nahkämpfer die zwei günstigsten Hunde), Angreifer alle übrigen vom teuersten zum günstigsten.
   */
  private autoPilotRoles(): { blockers: DogId[]; attackers: DogId[] } {
    const defOf = (id: DogId) => getDogDef(id, this.setup.forms[id]);
    const byCost = this.setup.deck.filter((id) => !this.isBlocked(id)).sort((a, b) => defOf(a).cost - defOf(b).cost);
    const melee = byCost.filter((id) => defOf(id).attackRange < AUTO_PILOT.meleeRange && defOf(id).cost <= AUTO_PILOT.blockerMaxCost);
    const blockers = (melee.length > 0 ? melee : byCost).slice(0, 2);
    const attackers = byCost.filter((id) => !blockers.includes(id)).reverse();
    return { blockers, attackers };
  }

  /** Ob die CPU diesen Hund jetzt schicken kann, ohne eine Ablehnung auszulösen. */
  private canAutoDeploy(id: DogId): boolean {
    const def = getDogDef(id, this.setup.forms[id]);
    return !this.isBlocked(id) && this.cooldowns[id] <= 0 && this.treats >= def.cost && this.dogsOnField < this.deployLimit;
  }

  // ---------------------------------------------------------------- Eskalation

  /**
   * Sudden Death: 30 Sekunden vorher eine Warnung, nach 3 Minuten springt der unbesiegbare
   * Schatten-Sensenmann-Kater aus der Gegner-Basis und beendet den Kampf.
   */
  private updateSuddenDeath(): void {
    if (this.suddenDeath) return;
    if (!this.suddenDeathWarned && this.elapsed >= SUDDEN_DEATH.warnAt) {
      this.suddenDeathWarned = true;
      const seconds = SUDDEN_DEATH.after - SUDDEN_DEATH.warnAt;
      this.addEffect('banner', 0, 0, 2.6, `Noch ${seconds} Sekunden bis zum Sensenmann!`, '#b197fc');
      this.events.push({ type: 'tick', secondsLeft: seconds });
    }
    if (this.elapsed < SUDDEN_DEATH.after) return;
    this.suddenDeath = true;
    const def = ENEMIES[SUDDEN_DEATH.kind];
    const edge = this.enemyBase.x - WORLD.baseHalfWidth;
    this.spawnUnit(def, this.clampToLane(edge), 1);
    this.addEffect('ring', edge, -30, 0.8, '', '#7048e8', 0, 0, 220);
    this.addEffect('banner', 0, 0, 3, `${def.name}: Die Zeit ist um!`, '#b197fc');
    this.events.push({ type: 'boss' });
  }

  /** Scharfschütze auf dem Hüttendach: alle 8 Sekunden ein sicherer Krit auf den Gegner mit den meisten HP. */
  private updateSniper(dt: number): void {
    this.sniperTimer -= dt;
    if (this.sniperTimer > 0) return;
    let target: Unit | null = null;
    for (const unit of this.units) {
      if (unit.side !== 'enemy' || unit.hp <= 0 || unit.state === 'dead' || isUntouchable(unit.def)) continue;
      if (!target || unit.hp > target.hp) target = unit;
    }
    // Ohne Ziel bleibt das Gewehr geladen und schießt, sobald ein Gegner auftaucht.
    if (!target) {
      this.sniperTimer = 0;
      return;
    }
    this.sniperTimer = SNIPER.interval;
    // Mündung des Gewehrs auf dem Hüttendach (siehe Renderer.drawSniper).
    const fromX = this.dogBase.x + 11;
    const fromY = -137;
    const targetY = -target.y - (target.def.hoverHeight ?? 0) - 30;
    this.addEffect('tracer', fromX, fromY, 0.25, '', '#fff3bf', target.x, targetY);
    this.addEffect('text', target.x, targetY - 30, 0.8, 'HEADSHOT!', '#ffd43b', target.x, 0, 15);
    this.events.push({ type: 'sniper' });
    const damage = SNIPER.baseDamage + target.maxHp * SNIPER.maxHpShare;
    const hit = resolveGuaranteedCrit(Math.round(damage), this.critMultiplier('dog'));
    const stands = target.def.traits.includes('BOSS');
    this.applyDamage(target, hit, SNIPER.knockback, stands ? 'none' : 'force');
  }

  /** Dojo: Rang-Aufstieg ankündigen und die letzten 10 Sekunden ticken lassen. */
  private updateDojoSignals(): void {
    const rank = dojoRankForScore(this.score);
    if (rank.id !== this.announcedRank) {
      this.announcedRank = rank.id;
      this.addEffect('banner', 0, 0, 2.2, `Neuer Rang: ${rank.name}!`, '#e599f7');
      this.events.push({ type: 'rankUp' });
    }
    const secondsLeft = Math.ceil(this.timeLeft);
    if (secondsLeft <= 10 && secondsLeft >= 1 && secondsLeft < this.lastTick) {
      this.lastTick = secondsLeft;
      this.events.push({ type: 'tick', secondsLeft });
    }
  }

  /** Bewegt Schall- und Druckwellen und trifft jede gegnerische Einheit genau einmal beim Überrollen. */
  private updateShockwaves(dt: number): void {
    const leftEnd = this.dogBase.x + WORLD.baseHalfWidth;
    const rightEnd = this.enemyBase.x - WORLD.baseHalfWidth;
    for (const wave of this.shockwaves) {
      wave.age += dt;
      wave.x += (wave.side === 'dog' ? 1 : -1) * wave.speed * dt;
      for (const unit of this.units) {
        if (unit.side === wave.side || unit.hp <= 0 || unit.state === 'dead') continue;
        const reached = wave.side === 'dog' ? unit.x <= wave.x : unit.x >= wave.x;
        if (!reached || wave.hitUids.includes(unit.uid)) continue;
        wave.hitUids.push(unit.uid);
        if (wave.side === 'enemy' && isWaveImmune(unit.def)) {
          this.addEffect('text', unit.x, -unit.y - 44, 0.7, 'IMMUN', '#ffd43b', unit.x, 0, 13);
          continue;
        }
        const followUp: DamageFollowUp = wave.knockbackDistance > 0 ? 'force' : 'none';
        this.applyDamage(unit, resolveWaveHit(wave.damage, unit.def), wave.knockbackDistance, followUp);
        if (wave.freezeSeconds > 0 && unit.hp > 0) {
          this.freezeUnit(unit, wave.freezeSeconds * this.statusFactor(wave.side) * this.statusResist(unit.side));
        }
      }
    }
    // Wasserwellen löschen Boss-Druckwellen, sobald sich beide begegnen.
    const extinguished = new Set<Shockwave>();
    for (const water of this.shockwaves) {
      if (water.style !== 'water') continue;
      for (const wave of this.shockwaves) {
        if (wave.side === 'enemy' && wave.x <= water.x && !extinguished.has(wave)) {
          extinguished.add(wave);
          this.extinguish(wave);
        }
      }
    }
    this.shockwaves = this.shockwaves.filter(
      (wave) => !extinguished.has(wave) && wave.x >= leftEnd && wave.x <= rightEnd,
    );
  }

  /** Dampfwolke und Hinweis, wo eine Boss-Druckwelle gelöscht wird. */
  private extinguish(wave: Shockwave): void {
    this.addEffect('steam', wave.x, -70, 0.8, '', '#f1f3f5');
    this.addEffect('text', wave.x, -130, 0.9, 'GELÖSCHT!', '#74c0fc', wave.x, 0, 15);
  }

  /** Verlängerung von Einfrieren und Verlangsamen, die eine Seite verursacht (Kosmischer Sternenknochen nur für Hunde). */
  private statusFactor(side: Side): number {
    return side === 'dog' ? this.setup.bonuses.statusDuration : 1;
  }

  /** Krit-Faktor einer Seite; der Kosmische Sternenknochen verstärkt nur die Hunde. */
  private critMultiplier(side: Side): number {
    return side === 'dog' ? CRIT_MULTIPLIER * this.setup.bonuses.critDamage : CRIT_MULTIPLIER;
  }

  /** Zusätzliche Krit-Chance für Hunde mit CRIT (Quanten-Chip). */
  private critBonus(side: Side): number {
    return side === 'dog' ? this.setup.bonuses.critChance : 0;
  }

  /** Verkürzung von Einfrieren und Verlangsamen, die eine Seite erleidet (Poseidon-Halsband nur für Hunde). */
  private statusResist(side: Side): number {
    return side === 'dog' ? this.setup.bonuses.statusResist : 1;
  }

  /** Bewegungs- und Angriffstempo einer Seite (Himmelsflügel nur für Hunde, Turbo-Chaos nur für Gegner). */
  private tempoFactor(side: Side): number {
    if (side === 'dog') return this.setup.bonuses.speed;
    return this.hasFloorRule('TURBO_CHAOS') ? FLOOR_RULES.turboEnemySpeed : 1;
  }

  /** Turm-Regel „Schwerkraft“: Alle Einheiten laufen langsamer. */
  private get gravityWalkFactor(): number {
    return this.hasFloorRule('HEAVY_GRAVITY') ? 1 - FLOOR_RULES.gravitySlow : 1;
  }

  /** Turm-Regel „Starker Gegenwind“: drückt alle stehenden und laufenden Hunde Richtung Hütte. */
  private applyWind(dt: number): void {
    for (const unit of this.units) {
      if (unit.side !== 'dog' || unit.hp <= 0 || unit.freezeTimer > 0) continue;
      if (unit.state !== 'walk' && unit.state !== 'attack') continue;
      unit.x = this.clampToLane(unit.x - FLOOR_RULES.windPush * dt);
    }
  }

  /** Schadens-Faktor gegen Bosse und Katzen (Unterwelt-Knochen nur für Hunde). */
  private slayerFactor(attacker: Unit, target: Unit): number {
    if (attacker.side !== 'dog') return 1;
    const traits = target.def.traits;
    return traits.includes('BOSS') || traits.includes('FELINE') ? this.setup.bonuses.slayer : 1;
  }

  /** Friert eine Einheit ein (Bosse halb so lange) und bricht ihren laufenden Angriff ab. */
  private freezeUnit(unit: Unit, seconds: number): void {
    if (isStatusImmune(unit.def)) return;
    const duration = unit.def.traits.includes('BOSS') ? STATUS.bossDurationFactor : 1;
    unit.freezeTimer = Math.max(unit.freezeTimer, seconds * duration);
    if (unit.state === 'attack') {
      unit.state = 'walk';
      unit.stateTime = 0;
      unit.hitDone = false;
    }
  }

  /** Lässt die Mörser-Knochen fliegen; beim Einschlag trifft es das Ziel oder den nächsten Gegner daneben. */
  private updateMortarShells(dt: number): void {
    const landed: MortarShell[] = [];
    for (const shell of this.mortarShells) {
      shell.age += dt;
      // Der Knochen folgt seinem Ziel, solange es lebt.
      const target = this.units.find((unit) => unit.uid === shell.targetUid && unit.hp > 0);
      if (target) shell.toX = target.x;
      if (shell.age >= shell.flight) landed.push(shell);
    }
    if (landed.length === 0) return;
    this.mortarShells = this.mortarShells.filter((shell) => !landed.includes(shell));
    for (const shell of landed) this.mortarImpact(shell);
  }

  private mortarImpact(shell: MortarShell): void {
    const IMPACT_RADIUS = 60;
    let victim = this.units.find((unit) => unit.uid === shell.targetUid && unit.hp > 0 && unit.state !== 'dead');
    if (!victim) {
      for (const unit of this.units) {
        if (unit.side !== 'enemy' || unit.hp <= 0 || unit.state === 'dead') continue;
        const distance = Math.abs(unit.x - shell.toX);
        if (distance <= IMPACT_RADIUS && (!victim || distance < Math.abs(victim.x - shell.toX))) victim = unit;
      }
    }
    this.addEffect('ring', shell.toX, -20, 0.45, '', '#fff3bf', 0, 0, 80);
    this.addEffect('dust', shell.toX, 0, 0.5, '', '#d9c7a3');
    this.events.push({ type: 'mortarImpact' });
    const hit = resolveGuaranteedCrit(shell.damage, this.critMultiplier('dog'));
    if (victim) {
      this.applyDamage(victim, hit, KNOCKBACK.distance, 'force');
    } else if (shell.targetUid < 0 && Math.abs(shell.toX - (this.enemyBase.x - WORLD.baseHalfWidth)) < IMPACT_RADIUS) {
      this.damageBase(this.enemyBase, hit.amount);
    }
  }

  /** Druckwelle eines Bosses, läuft von x aus nach links über die Lane. */
  private emitBossWave(x: number, knockbackDistance: number, scale: number): void {
    this.shockwaves.push({
      side: 'enemy',
      style: 'boss',
      freezeSeconds: 0,
      x,
      speed: BOSS.shockwaveSpeed,
      damage: Math.round(BOSS.shockwaveDamage * scale),
      knockbackDistance,
      age: 0,
      hitUids: [],
    });
    this.events.push({ type: 'boss' });
  }

  /** Lässt einen Boss mit Auftritts-Druckwelle und Ankündigung erscheinen; `offset` rückt ihn nach hinten. */
  private spawnBoss(kind: EnemyId, scale: number, offset = 0, elite = false): void {
    this.bossSpawned = true;
    const def = ENEMIES[kind];
    const edge = this.enemyBase.x - WORLD.baseHalfWidth + offset;
    this.spawnUnit(def, this.clampToLane(edge), scale, { elite });
    this.addEffect('ring', edge, -30, 0.6, '', elite ? '#ffd43b' : '#ff6b6b', 0, 0, 170);
    this.emitBossWave(edge, BOSS.shockwaveKnockback, scale);
  }

  /**
   * Kampagne: Alle Boss-Trigger, deren Schwelle die Gegner-Basis unterschritten hat, erscheinen gemeinsam
   * mit einem Banner. Ein einzelner Treffer kann mehrere Schwellen auf einmal überspringen.
   */
  private fireBossTriggers(hpRatio: number): void {
    const due: BossTrigger[] = [];
    while (this.firedTriggers < this.bossTriggers.length && hpRatio < this.bossTriggers[this.firedTriggers].below) {
      due.push(this.bossTriggers[this.firedTriggers]);
      this.firedTriggers++;
    }
    if (due.length === 0) return;
    const bossScale = this.setup.stage.bossScale;
    due.forEach((trigger, index) => {
      const scale = trigger.elite ? bossScale * ELITE.statScale : bossScale;
      this.spawnBoss(trigger.kind, scale, index * 40, trigger.elite === true);
    });
    this.queueBossEscort();
    const names = due.map((trigger) => trigger.title ?? ENEMIES[trigger.kind].name);
    const text = names.length === 1 ? `${names[0]} erscheint mit Eskorte!` : `${names.join(' & ')} erscheinen mit Eskorte!`;
    this.addEffect('banner', 0, 0, 2.6, text, '#ff6b6b');
  }

  /**
   * Boss-Eskorte: Mit jedem Boss-Auftritt rückt eine Schutzwelle an, vorneweg schnelle Angreifer
   * aus dem Gegner-Pool der Stage, dahinter gepanzerte Blocker.
   */
  private queueBossEscort(): void {
    const pool = stageEnemies(this.setup.stage).filter((kind) => {
      const def = ENEMIES[kind];
      return !def.traits.includes('BOSS') && !isUntouchable(def);
    });
    const fast = [...pool].sort((a, b) => ENEMIES[b].speed - ENEMIES[a].speed)[0] ?? BOSS_ESCORT.fallbackFast;
    const armored =
      pool
        .filter((kind) => ENEMIES[kind].traits.includes('ARMORED'))
        .sort((a, b) => ENEMIES[b].maxHp - ENEMIES[a].maxHp)[0] ?? BOSS_ESCORT.fallbackArmored;
    const kinds: EnemyId[] = [
      ...Array.from({ length: BOSS_ESCORT.fast }, () => fast),
      ...Array.from({ length: BOSS_ESCORT.armored }, () => armored),
    ];
    const scale = this.waveScale();
    kinds.forEach((kind, index) => {
      this.enqueueSpawn({ at: this.elapsed + 0.2 + index * BOSS_ESCORT.gap, kind, scale, elite: false });
    });
  }

  /** Reiht einen Gegner zeitlich sortiert in die Spawn-Warteschlange ein. */
  private enqueueSpawn(spawn: QueuedSpawn): void {
    const index = this.spawnQueue.findIndex((queued) => queued.at > spawn.at);
    if (index < 0) this.spawnQueue.push(spawn);
    else this.spawnQueue.splice(index, 0, spawn);
  }

  /** Multiplikator für Gegner der aktuellen Welle (auch für gerufene Verstärkung). */
  private waveScale(): number {
    const stage = this.setup.stage;
    return stage.enemyScale * (1 + (Math.max(1, this.wave) - 1) * stage.scalingPerWave);
  }

  /** Ein Boss ruft Verstärkung: Die Helfer springen direkt vor ihm auf die Lane. */
  private summonMinions(caller: Unit): void {
    const summon = caller.def.summon;
    if (!summon) return;
    const def = ENEMIES[summon.kind];
    for (let i = 0; i < summon.count; i++) {
      const x = this.clampToLane(caller.x - caller.def.radius - 10 - i * 26);
      this.spawnUnit(def, x, this.waveScale());
      this.addEffect('dust', x, 0, 0.35, '', '#ced4da');
    }
    this.addEffect('ring', caller.x, -40, 0.5, '', '#cc5de8', 0, 0, 120);
    this.addEffect('text', caller.x, -130, 1.1, 'VERSTÄRKUNG!', '#e599f7', caller.x, 0, 18);
    this.events.push({ type: 'wave', wave: this.wave });
  }

  /**
   * Phasen-Rufe (Galaktischer Sphinx-Gott): Fallen die HP unter eine Schwelle, springt die
   * zugehörige Verstärkung auf die Lane, und eine Druckwelle stößt die Hunde zurück.
   */
  private checkPhaseSummons(unit: Unit): void {
    const phases = unit.def.phaseSummons;
    if (!phases || unit.hp <= 0) return;
    let triggered = false;
    while (unit.phasesDone < phases.length && unit.hp / unit.maxHp < phases[unit.phasesDone].below) {
      const phase = phases[unit.phasesDone];
      unit.phasesDone++;
      triggered = true;
      phase.kinds.forEach((kind, index) => {
        const x = this.clampToLane(unit.x - unit.def.radius - 10 - index * 26);
        this.spawnUnit(ENEMIES[kind], x, this.waveScale());
        this.addEffect('dust', x, 0, 0.35, '', '#ced4da');
      });
    }
    if (!triggered) return;
    this.emitBossWave(unit.x, BOSS.shockwaveKnockback, unit.scale);
    this.addEffect('ring', unit.x, -60, 0.7, '', '#91a7ff', 0, 0, 200);
    this.addEffect('banner', 0, 0, 2.4, `${unit.def.name}: Phase ${unit.phasesDone + 1}!`, '#91a7ff');
  }

  /** Goldener Lichtimpuls (Seraph-Erzengel-Kater): heilt alle Verbündeten im Umkreis um einen Anteil ihrer Max-HP. */
  private pulseHeal(healer: Unit, radius: number, share: number): void {
    const centerY = -healer.y - (healer.def.hoverHeight ?? 0) - 40;
    this.addEffect('ring', healer.x, centerY, 0.7, '', '#ffd43b', 0, 0, radius);
    this.addEffect('sparkle', healer.x, centerY - 20, 0.6, '', '#fff3bf');
    for (const ally of this.units) {
      if (ally.side !== healer.side || ally.hp <= 0 || ally.state === 'dead' || ally.hp >= ally.maxHp) continue;
      if (Math.abs(ally.x - healer.x) > radius) continue;
      const amount = Math.min(ally.maxHp - ally.hp, Math.max(1, Math.round(ally.maxHp * share)));
      ally.hp += amount;
      const y = -ally.y - (ally.def.hoverHeight ?? 0) - 64;
      this.addEffect('text', ally.x, y, 0.8, `+${amount}`, '#ffd43b', ally.x, 0, 13);
    }
  }

  /** Knockback-Heilung (Bastet-Omega): Jeder erlittene Knockback bringt einen Teil der Max-HP zurück. */
  private healOnKnockback(unit: Unit): void {
    const share = knockbackHealShare(unit.def);
    if (share <= 0 || unit.hp <= 0) return;
    const amount = Math.min(unit.maxHp - unit.hp, Math.max(1, Math.round(unit.maxHp * share)));
    if (amount <= 0) return;
    unit.hp += amount;
    const y = -unit.y - (unit.def.hoverHeight ?? 0) - 76;
    this.addEffect('text', unit.x, y, 0.9, `+${amount} REGENERIERT`, '#ffd43b', unit.x, 0, 14);
  }

  /**
   * Mumien-Kater: Beim ersten tödlichen Treffer wickelt sich die Einheit ein, statt zu sterben.
   * Sie bleibt liegen, ist nicht angreifbar und steht nach `delay` Sekunden wieder auf. Liefert true, wenn das greift.
   */
  private wrapForRevive(unit: Unit): boolean {
    const revive = reviveAbility(unit.def);
    if (!revive || unit.revived) return false;
    unit.revived = true;
    unit.reviveTimer = Math.max(0.01, revive.delay);
    unit.slowTimer = 0;
    unit.freezeTimer = 0;
    unit.weakenTimer = 0;
    unit.weakenAmount = 0;
    const y = -unit.y - (unit.def.hoverHeight ?? 0) - 70;
    this.addEffect('text', unit.x, y, 1.1, 'EINGEWICKELT!', '#e9d8a6', unit.x, 0, 15);
    return true;
  }

  /** Lässt eine eingewickelte Einheit mit ihrem REVIVE-Anteil der Max-HP wieder aufstehen. */
  private reviveUnit(unit: Unit): void {
    const share = reviveAbility(unit.def)?.share ?? 0.5;
    unit.reviveTimer = 0;
    unit.hp = Math.max(1, Math.round(unit.maxHp * share));
    unit.state = 'walk';
    unit.stateTime = 0;
    unit.hitDone = false;
    // Knockback-Schwellen passend zu den neuen HP, damit der nächste Abschnitt wieder zurückschleudert.
    const segment = unit.maxHp / unit.def.knockbackCount;
    unit.knockbacksTaken = Math.floor((unit.maxHp - unit.hp) / segment + 1e-9);
    const y = -unit.y - (unit.def.hoverHeight ?? 0) - 40;
    this.addEffect('ring', unit.x, y, 0.6, '', '#e9d8a6', 0, 0, 90);
    this.addEffect('dust', unit.x, 0, 0.4, '', '#e9d8a6');
    this.addEffect('text', unit.x, y - 34, 1, 'AUFERSTANDEN!', '#ffd43b', unit.x, 0, 15);
  }

  private updateWaves(dt: number): void {
    this.waveTimer -= dt;
    // Dojo: Ist die Welle komplett besiegt, kommt die nächste sofort nach einer kurzen Pause.
    if (
      this.mode === 'DOJO' &&
      this.wave > 0 &&
      this.spawnQueue.length === 0 &&
      !this.units.some((unit) => unit.side === 'enemy' && unit.hp > 0)
    ) {
      this.waveTimer = Math.min(this.waveTimer, DOJO.clearDelay);
    }
    if (this.waveTimer <= 0) {
      this.wave++;
      const stage = this.setup.stage;
      const tempo = this.spawnTempo;
      const gap = stage.spawnGap * tempo;
      this.waveTimer += stage.waveInterval * tempo;
      const scale = this.waveScale();
      const regular = stage.compose(this.wave);
      regular.forEach((kind, index) => {
        this.enqueueSpawn({ at: this.elapsed + index * gap, kind, scale, elite: false });
      });
      // Elite-Gegner bilden den Schluss der Welle.
      (stage.composeElites?.(this.wave) ?? []).forEach((kind, index) => {
        const at = this.elapsed + (regular.length + index + 1) * gap;
        this.enqueueSpawn({ at, kind, scale: scale * ELITE.statScale, elite: true });
      });
      this.events.push({ type: 'wave', wave: this.wave });
    }
    while (this.spawnQueue.length > 0 && this.spawnQueue[0].at <= this.elapsed) {
      const next = this.spawnQueue.shift() as QueuedSpawn;
      // Bosse innerhalb einer Welle (Dojo) treten wie in der Kampagne mit Druckwelle auf.
      if (ENEMIES[next.kind].traits.includes('BOSS')) {
        this.spawnBoss(next.kind, next.scale * this.setup.stage.bossScale);
        this.addEffect('banner', 0, 0, 2.6, `${ENEMIES[next.kind].name} erscheint!`, '#ff6b6b');
      } else {
        const unit = this.spawnUnit(ENEMIES[next.kind], this.enemyBase.x - SPAWN_OFFSET, next.scale, { elite: next.elite });
        if (next.elite) {
          this.addEffect('ring', unit.x, -30, 0.5, '', '#ffd43b', 0, 0, 110);
          this.addEffect('banner', 0, 0, 2, `Elite-${unit.def.name} rückt an!`, '#ffd43b');
          this.events.push({ type: 'boss' });
        }
      }
    }
  }

  private spawnUnit(def: UnitDef, x: number, scale: number, options: SpawnOptions = {}): Unit {
    const maxHp = Math.round(def.maxHp * scale);
    const unit: Unit = {
      uid: this.nextUid++,
      kind: def.id,
      def,
      side: def.side,
      x,
      y: 0,
      depth: Math.random() * 14 - 7,
      hp: maxHp,
      maxHp,
      damage: Math.round(def.damage * (options.damageScale ?? scale)),
      state: 'walk',
      stateTime: 0,
      animTime: Math.random() * 10,
      hitDone: false,
      knockbacksTaken: 0,
      kbFromX: x,
      kbDistance: 0,
      kbHeight: 0,
      kbDuration: KNOCKBACK.duration,
      hurtFlash: 0,
      waveTimer: def.shockwaveInterval ?? 0,
      slowTimer: 0,
      freezeTimer: 0,
      weakenTimer: 0,
      weakenAmount: 0,
      scale,
      summonTimer: def.summon?.interval ?? 0,
      hitsTaken: 0,
      elite: options.elite === true,
      phasesDone: 0,
      reviveTimer: 0,
      revived: false,
      healTimer: healAura(def)?.interval ?? 0,
    };
    this.units.push(unit);
    if (def.side === 'enemy' && def.id in ENEMIES) this.encountered.add(def.id as EnemyId);
    return unit;
  }

  private updateUnit(unit: Unit, dt: number, canAct: boolean): void {
    const frozen = unit.freezeTimer > 0;
    // Eingefrorene Einheiten stehen auch optisch still.
    if (!frozen) unit.animTime += dt;
    unit.hurtFlash = Math.max(0, unit.hurtFlash - dt);
    unit.slowTimer = Math.max(0, unit.slowTimer - dt);
    unit.freezeTimer = Math.max(0, unit.freezeTimer - dt);
    unit.weakenTimer = Math.max(0, unit.weakenTimer - dt);
    if (unit.weakenTimer <= 0) unit.weakenAmount = 0;

    // Wiederkehrende Druckwelle (Dr. Spritze), solange der Boss steht und nicht gerade fliegt.
    const interval = unit.def.shockwaveInterval;
    if (canAct && !frozen && interval && unit.hp > 0 && unit.state !== 'knockback' && unit.state !== 'dead') {
      unit.waveTimer -= dt;
      if (unit.waveTimer <= 0) {
        unit.waveTimer = interval;
        this.emitBossWave(unit.x, BOSS.repeatKnockback, unit.scale);
      }
    }

    // Wiederkehrender Verstärkungs-Ruf (Imperator-Kater) nach denselben Regeln.
    const summon = unit.def.summon;
    if (canAct && !frozen && summon && unit.hp > 0 && unit.state !== 'knockback' && unit.state !== 'dead') {
      unit.summonTimer -= dt;
      if (unit.summonTimer <= 0) {
        unit.summonTimer = summon.interval;
        this.summonMinions(unit);
      }
    }

    // Heil-Aura (Seraph-Erzengel-Kater) nach denselben Regeln.
    const aura = healAura(unit.def);
    if (canAct && !frozen && aura && unit.hp > 0 && unit.state !== 'knockback' && unit.state !== 'dead') {
      unit.healTimer -= dt;
      if (unit.healTimer <= 0) {
        unit.healTimer = aura.interval;
        this.pulseHeal(unit, aura.radius, aura.share);
      }
    }

    switch (unit.state) {
      case 'knockback': {
        unit.stateTime += dt;
        const t = Math.min(1, unit.stateTime / unit.kbDuration);
        const eased = 1 - (1 - t) * (1 - t);
        const backwards = unit.side === 'dog' ? -1 : 1;
        unit.x = unit.kbFromX + backwards * unit.kbDistance * eased;
        unit.y = 4 * unit.kbHeight * t * (1 - t);
        if (t >= 1) {
          unit.y = 0;
          unit.stateTime = 0;
          this.addEffect('dust', unit.x, 0, 0.3, '', '#d9c7a3');
          unit.state = unit.hp > 0 ? 'walk' : unit.reviveTimer > 0 ? 'reviving' : 'dead';
        }
        break;
      }
      case 'reviving': {
        if (!canAct) break;
        unit.stateTime += dt;
        unit.reviveTimer -= dt;
        if (unit.reviveTimer <= 0) this.reviveUnit(unit);
        break;
      }
      case 'dead':
        unit.stateTime += dt;
        break;
      case 'walk': {
        if (!canAct || frozen) break;
        if (this.hasTargetInRange(unit)) {
          unit.state = 'attack';
          unit.stateTime = 0;
          unit.hitDone = false;
          break;
        }
        const forward = unit.side === 'dog' ? 1 : -1;
        const tempo = (unit.slowTimer > 0 ? STATUS.slowFactor : 1) * this.tempoFactor(unit.side) * this.gravityWalkFactor;
        unit.x += forward * unit.def.speed * tempo * dt;
        unit.x = this.clampToLane(unit.x);
        break;
      }
      case 'attack': {
        if (!canAct || frozen) break;
        unit.stateTime += dt * this.tempoFactor(unit.side);
        if (!unit.hitDone && unit.stateTime >= unit.def.attackWindup) {
          unit.hitDone = true;
          this.performHit(unit);
        }
        if (unit.stateTime >= unit.def.attackInterval) {
          unit.state = 'walk';
          unit.stateTime = 0;
        }
        break;
      }
    }
  }

  private clampToLane(x: number): number {
    const min = this.dogBase.x + WORLD.baseHalfWidth * 0.5;
    const max = this.enemyBase.x - WORLD.baseHalfWidth * 0.5;
    return Math.max(min, Math.min(max, x));
  }

  private opposingBase(side: Side): Base {
    return side === 'dog' ? this.enemyBase : this.dogBase;
  }

  private isTargetable(unit: Unit): boolean {
    return unit.hp > 0 && unit.state !== 'knockback' && unit.state !== 'dead';
  }

  private opponentsInRange(unit: Unit): Unit[] {
    return this.opponentsWithin(unit, unit.def.attackRange);
  }

  /** Alle angreifbaren Gegner der Einheit bis zu dieser Reichweite. */
  private opponentsWithin(unit: Unit, range: number): Unit[] {
    const result: Unit[] = [];
    for (const other of this.units) {
      if (other.side === unit.side || !this.isTargetable(other)) continue;
      if (Math.abs(other.x - unit.x) - other.def.radius <= range) {
        result.push(other);
      }
    }
    return result;
  }

  private baseInRange(unit: Unit): boolean {
    const base = this.opposingBase(unit.side);
    return Math.abs(base.x - unit.x) - WORLD.baseHalfWidth <= unit.def.attackRange;
  }

  private hasTargetInRange(unit: Unit): boolean {
    return this.baseInRange(unit) || this.opponentsInRange(unit).length > 0;
  }

  private performHit(attacker: Unit): void {
    const targets = this.opponentsInRange(attacker);
    const baseHit = this.baseInRange(attacker);
    const projectile = attacker.def.projectile;
    const visual = attackVisual(attacker);
    const facing = attacker.side === 'dog' ? 1 : -1;

    // Rein optisch: Geschoss, Krallen-Bogen oder Biss vom Angreifer zum Ziel.
    const launch = (toX: number, toY: number) => {
      const fromX = attacker.x + facing * 16;
      const fromY = -42 - (attacker.def.hoverHeight ?? 0);
      if (visual === 'claw' || visual === 'bite') {
        const color = attacker.side === 'dog' ? '#ffffff' : '#ffa8a8';
        this.addEffect(visual, toX - facing * 6, toY, 0.24, '', color, fromX, fromY);
        return;
      }
      const flight = visual === 'guitar' ? 0.22 : visual === 'laser' ? 0.3 : visual === 'potion' || visual === 'bomb' ? 0.32 : 0.16;
      this.addEffect(visual, fromX, fromY, flight, '', '#ffffff', toX, toY);
      if (projectile !== 'none') this.events.push({ type: 'shoot', projectile, guitar: visual === 'guitar' });
    };
    const baseEdge = () => {
      const base = this.opposingBase(attacker.side);
      return base.side === 'dog' ? base.x + WORLD.baseHalfWidth : base.x - WORLD.baseHalfWidth;
    };

    if (attacker.def.areaAttack) {
      const ringColor = attacker.def.projectile === 'ice' ? '#a5d8ff' : attacker.def.projectile === 'water' ? '#74c0fc' : '#ffd43b';
      this.addEffect('ring', attacker.x + facing * attacker.def.attackRange * 0.5, -20, 0.35, '', ringColor, 0, 0, attacker.def.attackRange * 0.6 + 20);
      // Fern-Druckwelle: trifft zusätzlich alle Ziele bis `reach` hinter der eigentlichen Reichweite.
      const reach = omniReach(attacker.def);
      const struck = reach > 0 ? this.opponentsWithin(attacker, attacker.def.attackRange + reach) : targets;
      if (reach > 0) {
        const farX = attacker.x + facing * (attacker.def.attackRange + reach * 0.5);
        this.addEffect('ring', farX, -30, 0.45, '', '#91a7ff', 0, 0, reach * 0.7 + 30);
      }
      if (struck.length > 0) {
        launch(struck[0].x, -26 - (struck[0].def.hoverHeight ?? 0));
        if (attacker.def.splashRadius) this.addSplashEffect(attacker, struck[0].x, attacker.def.splashRadius);
      } else if (baseHit) {
        launch(baseEdge(), -50);
      }
      for (const target of struck) this.damageUnit(target, attacker);
      if (baseHit) this.damageBase(this.opposingBase(attacker.side), this.attackDamage(attacker));
      return;
    }

    if (targets.length > 0) {
      let nearest = targets[0];
      for (const target of targets) {
        if (Math.abs(target.x - attacker.x) < Math.abs(nearest.x - attacker.x)) nearest = target;
      }
      launch(nearest.x, -26 - (nearest.def.hoverHeight ?? 0));
      const splash = attacker.def.splashRadius;
      if (splash) {
        // Flasche oder Bombe zerplatzt am Ziel und trifft alle Gegner im Umkreis.
        this.addSplashEffect(attacker, nearest.x, splash);
        for (const other of this.units) {
          if (other.side === attacker.side || !this.isTargetable(other)) continue;
          if (Math.abs(other.x - nearest.x) <= splash) this.damageUnit(other, attacker);
        }
      } else {
        this.damageUnit(nearest, attacker);
      }
    } else if (baseHit) {
      launch(baseEdge(), -50);
      this.damageBase(this.opposingBase(attacker.side), this.attackDamage(attacker));
    }
  }

  /** Einschlag eines Flächen-Wurfs: Explosion bei Bomben, Gift- oder Eiswolke bei Flaschen. */
  private addSplashEffect(attacker: Unit, x: number, radius: number): void {
    if (attacker.def.projectile === 'bomb') {
      this.addEffect('explosion', x, -10, 0.55, '', '#ff922b', x, 0, radius);
      this.addEffect('dust', x, 0, 0.5, '', '#868e96');
      return;
    }
    const icy = attacker.def.abilities.some((ability) => ability.type === 'FREEZE');
    // Eisflaschen und Giftflaschen wechseln sich ab; die Farbe ist rein optisch.
    const color = icy && attacker.animTime % 2 < 1 ? '#a5d8ff' : '#8ce99a';
    this.addEffect('splash', x, -12, 0.6, '', color, x, 0, radius);
  }

  /** Schaden eines Angriffs, gesenkt durch eine laufende Katzenminze-Schwächung. */
  private attackDamage(attacker: Unit): number {
    return Math.max(1, Math.round(attacker.damage * (1 - attacker.weakenAmount)));
  }

  private damageUnit(target: Unit, attacker: Unit): void {
    // Ausweichen (Ninja-Kater): jeder n-te Treffer geht komplett ins Leere, ohne Statuseffekte.
    target.hitsTaken++;
    const evade = evadeEvery(target.def);
    if (evade > 0 && target.hitsTaken % evade === 0) {
      const y = -target.y - (target.def.hoverHeight ?? 0) - 40;
      this.addEffect('dust', target.x, 0, 0.3, '', '#ced4da');
      this.addEffect('text', target.x, y, 0.7, 'AUSGEWICHEN', '#da77f2', target.x, 0, 14);
      return;
    }
    this.applyDamage(
      target,
      resolveHit(
        attacker.def,
        this.attackDamage(attacker) * this.slayerFactor(attacker, target),
        target.def,
        Math.random,
        this.critMultiplier(attacker.side),
        this.critBonus(attacker.side),
      ),
      KNOCKBACK.distance * attacker.def.knockbackPower,
      attacker.def.shovesOnHit ? 'shove' : 'none',
      isMassiveCounter(attacker.def, target.def),
    );
    if (target.hp > 0) this.applyStatusEffects(target, attacker);
    if (target.hp > 0) this.applyToxic(target, attacker);
    if (target.hp > 0) this.applyPushback(target, attacker);
  }

  /** Gift: zieht zusätzlich einen Anteil der maximalen HP ab, egal wie hoch das Level des Hundes ist. */
  private applyToxic(target: Unit, attacker: Unit): void {
    const amount = toxicDamage(attacker.def, target.def, target.maxHp);
    if (amount <= 0) return;
    const y = -target.y - (target.def.hoverHeight ?? 0) - 70;
    this.addEffect('text', target.x, y, 0.8, `GIFT −${amount}`, '#69db7c', target.x, 0, 14, 'hit');
    this.applyDamage(target, { amount, kind: 'normal' }, KNOCKBACK.distance, 'none');
  }

  /**
   * Rückstoß pro Treffer: Gegner mit PUSHBACK und alle Elite-Katzen drängen getroffene Hunde
   * Richtung Hundehütte zurück. Rückstoß- und Status-Immune bleiben stehen.
   */
  private applyPushback(target: Unit, attacker: Unit): void {
    const eliteCat = attacker.side === 'enemy' && attacker.elite && attacker.def.traits.includes('FELINE');
    const distance = Math.max(pushbackDistance(attacker.def), eliteCat ? ELITE.felinePushback : 0);
    if (distance <= 0 || target.state === 'knockback' || target.state === 'dead') return;
    if (isKnockbackImmune(target.def) || isStatusImmune(target.def) || target.def.traits.includes('BOSS')) return;
    this.startKnockback(target, distance, PUSH.height, PUSH.duration);
    const y = -target.y - (target.def.hoverHeight ?? 0) - 58;
    this.addEffect('text', target.x, y, 0.6, 'WEGGESTOSSEN', '#ffa94d', target.x, 0, 12);
  }

  /** Würfelt Verlangsamen, Einfrieren und Rückstoß des Angreifers aus und wendet sie an. */
  private applyStatusEffects(target: Unit, attacker: Unit): void {
    const effects = rollStatusEffects(attacker.def, target.def, Math.random);
    if (effects.length === 0) return;
    const resist = this.statusResist(target.side);
    const duration = (target.def.traits.includes('BOSS') ? STATUS.bossDurationFactor : 1) * this.statusFactor(attacker.side) * resist;
    const popupY = -target.y - (target.def.hoverHeight ?? 0) - 58;

    for (const effect of effects) {
      if (effect === 'slow') {
        target.slowTimer = Math.max(target.slowTimer, STATUS.slowSeconds * duration);
        this.addEffect('text', target.x, popupY, 0.7, 'LANGSAM', '#74c0fc', target.x, 0, 13);
      } else if (effect === 'freeze') {
        // freezeUnit halbiert die Dauer bei Bossen selbst, deshalb hier nur der Sternenknochen-Bonus.
        this.freezeUnit(target, STATUS.freezeSeconds * this.statusFactor(attacker.side) * resist);
        this.addEffect('text', target.x, popupY, 0.7, 'FROST!', '#a5d8ff', target.x, 0, 15);
      } else if (target.state !== 'knockback') {
        this.startKnockback(target, KNOCKBACK.distance, KNOCKBACK.height, KNOCKBACK.duration);
        this.addEffect('text', target.x, popupY, 0.7, 'RÜCKSTOSS', '#ffd43b', target.x, 0, 13);
        this.events.push({ type: 'knockback' });
      }
    }
  }

  /**
   * Schadens-Popup: normal weiß, Krit als gelbes „CRIT!" mit Blitz, 3×-Konter als orangerotes
   * „3x KONTER!", einfacher Konter orange, abgeblockt als kleine graue 1 mit Schild.
   */
  private addHitPopup(target: Unit, hit: HitResult, y: number, massive: boolean): void {
    switch (hit.kind) {
      case 'crit':
        this.addEffect('bolt', target.x, y, 0.3, '', '#ffd43b');
        this.addEffect('text', target.x, y - 30, 0.9, 'CRIT!', '#ffd43b', target.x, y, 26, 'crit');
        this.addEffect('text', target.x + 4, y - 8, 0.8, String(hit.amount), '#fff3bf', target.x, y, 17, 'crit');
        break;
      case 'strong':
        if (massive) {
          this.addEffect('text', target.x, y - 30, 0.9, '3x KONTER!', '#ff6b35', target.x, y, 20, 'hit');
          this.addEffect('text', target.x + 4, y - 8, 0.8, `${hit.amount}!`, '#ff922b', target.x, y, 19, 'hit');
        } else {
          this.addEffect('text', target.x, y - 16, 0.8, `${hit.amount}!`, '#ff922b', target.x, y, 21, 'hit');
        }
        break;
      case 'blocked':
        this.addEffect('shield', target.x, y - 6, 0.35, '', '#ced4da');
        this.addEffect('text', target.x, y - 10, 0.45, String(hit.amount), '#adb5bd', target.x, y, 12, 'hit');
        break;
      case 'resisted':
        this.addEffect('text', target.x, y - 10, 0.5, String(hit.amount), '#74c0fc', target.x, y, 12, 'hit');
        break;
      default:
        this.addEffect(
          'text',
          target.x,
          y - 14,
          0.6,
          String(hit.amount),
          target.side === 'dog' ? '#ff6b6b' : '#ffffff',
          target.x,
          y - 14,
          16,
          'hit',
        );
    }
  }

  /**
   * Zieht HP ab und löst Tod, Schwellen-Knockback oder die gewünschte Folge aus:
   * 'shove' = kleiner Schubs, 'force' = Knockback auch ohne erreichte HP-Schwelle.
   */
  private applyDamage(
    target: Unit,
    hit: HitResult,
    knockbackDistance: number,
    followUp: DamageFollowUp,
    massive = false,
  ): void {
    if (isUntouchable(target.def)) {
      // Der Sensenmann-Kater nimmt keinen Schaden; nur ein kurzer Hinweis, nicht bei jedem Treffer neu.
      if (!this.effects.some((effect) => effect.kind === 'text' && effect.text === 'UNBESIEGBAR' && effect.x === target.x)) {
        this.addEffect('text', target.x, -target.y - 80, 0.5, 'UNBESIEGBAR', '#b197fc', target.x, 0, 13);
      }
      return;
    }
    const amount = hit.amount;
    // Punkte zählen 1:1 den tatsächlich abgezogenen HP, Überschaden beim letzten Treffer nicht.
    if (target.side === 'enemy') this.score += Math.min(amount, target.hp);
    target.hp = Math.max(0, target.hp - amount);
    target.hurtFlash = hit.kind === 'blocked' ? 0.04 : 0.12;
    const hitY = -target.y - (target.def.hoverHeight ?? 0) - 26;
    if (hit.kind !== 'blocked') this.addEffect('spark', target.x, hitY, 0.22, '', '#ffe066');
    this.addHitPopup(target, hit, hitY, massive);
    this.events.push({ type: 'hit', heavy: amount >= 40, kind: hit.kind });

    if (target.hp <= 0) {
      this.startKnockback(target, KNOCKBACK.distance, KNOCKBACK.height, KNOCKBACK.duration);
      if (this.wrapForRevive(target)) return;
      this.events.push({ type: 'death', side: target.side });
      if (target.side === 'enemy') {
        const bounty = this.bountyFor(target);
        this.treats = Math.min(this.maxTreats, this.treats + bounty);
        this.enemiesDefeated++;
        this.addEffect('text', target.x, hitY - 34, 0.9, `+${bounty} 🦴`, '#8ce99a');
      }
      return;
    }

    this.checkPhaseSummons(target);

    // Knockback-Schwellen: Die HP sind in knockbackCount gleich große Abschnitte geteilt.
    const segment = target.maxHp / target.def.knockbackCount;
    const crossed = Math.floor((target.maxHp - target.hp) / segment + 1e-9);
    if (isKnockbackImmune(target.def)) {
      // Standhaft: Schwellen werden verbucht, aber die Einheit weicht keinen Schritt zurück.
      if (crossed > target.knockbacksTaken) {
        target.knockbacksTaken = crossed;
        const y = -target.y - (target.def.hoverHeight ?? 0) - 60;
        this.addEffect('text', target.x, y, 0.8, 'STANDHAFT!', '#ffa94d', target.x, 0, 14);
      }
      return;
    }
    if (crossed > target.knockbacksTaken || followUp === 'force') {
      target.knockbacksTaken = Math.max(target.knockbacksTaken, crossed);
      this.startKnockback(target, knockbackDistance, KNOCKBACK.height, KNOCKBACK.duration);
      this.events.push({ type: 'knockback' });
      this.healOnKnockback(target);
    } else if (followUp === 'shove') {
      this.startKnockback(target, SHOVE.distance, SHOVE.height, SHOVE.duration);
    }
  }

  /** Schleudert die Einheit in einer Parabel zurück und bricht ihren Angriff ab. */
  private startKnockback(unit: Unit, distance: number, height: number, duration: number): void {
    const backwards = unit.side === 'dog' ? -1 : 1;
    const flight = this.hasFloorRule('HEAVY_GRAVITY') ? distance * FLOOR_RULES.gravityKnockback : distance;
    const landing = this.clampToLane(unit.x + backwards * flight);
    unit.state = 'knockback';
    unit.stateTime = 0;
    unit.hitDone = false;
    unit.kbFromX = unit.x;
    unit.kbDistance = Math.abs(landing - unit.x);
    unit.kbHeight = height;
    unit.kbDuration = duration;
  }

  private damageBase(base: Base, amount: number): void {
    if (base.hp <= 0) return;
    const edge = base.side === 'dog' ? base.x + WORLD.baseHalfWidth : base.x - WORLD.baseHalfWidth;
    base.shake = 0.2;
    this.addEffect('spark', edge, -50, 0.22, '', '#ffe066');
    this.events.push({ type: 'baseHit', side: base.side });
    if (base.invincible) {
      // Der Kratzbaum verliert keine HP; jeder Treffer zählt voll auf den Punktestand.
      this.score += amount;
      this.addEffect('text', edge, -70, 0.6, `+${amount}`, '#ffd43b', edge, -70, 16, 'hit');
      return;
    }
    base.hp = Math.max(0, base.hp - amount);
    this.addEffect('text', edge, -70, 0.6, String(amount), base.side === 'dog' ? '#ff6b6b' : '#ffffff', edge, -70, 16, 'hit');

    if (base.side === 'enemy' && base.hp > 0) this.fireBossTriggers(base.hp / base.maxHp);
  }

  /** Leckerlis für einen besiegten Gegner; gegnerische Arena-Hunde bringen einen Teil ihrer Kosten. */
  private bountyFor(target: Unit): number {
    if (target.kind in ENEMIES) {
      return Math.round(ENEMIES[target.kind as EnemyId].bounty * (target.elite ? ELITE.bountyScale : 1));
    }
    const cost = 'cost' in target.def && typeof target.def.cost === 'number' ? target.def.cost : 0;
    return Math.round(cost * ARENA.bountyFactor);
  }

  private removeFinishedUnits(): void {
    this.units = this.units.filter((unit) => !(unit.state === 'dead' && unit.stateTime >= DEATH_FADE));
  }

  private checkResult(): void {
    if (this.mode === 'DOJO') {
      // Abrechnung, sobald die Hütte fällt oder die Zeit abläuft.
      if (this.dogBase.hp <= 0) this.finish('lost', 'dog');
      else if (this.elapsed >= DOJO.duration) this.finish('won', 'enemy');
      return;
    }
    if (this.enemyBase.hp <= 0) {
      this.finish('won', 'enemy');
    } else if (this.dogBase.hp <= 0) {
      this.finish('lost', 'dog');
    } else if (this.mode === 'ARENA' && this.elapsed >= ARENA.duration) {
      // Zeit um: Die Hütte mit dem größeren HP-Anteil gewinnt, bei Gleichstand der Verteidiger.
      const ownShare = this.dogBase.hp / this.dogBase.maxHp;
      const enemyShare = this.enemyBase.hp / this.enemyBase.maxHp;
      this.addEffect('banner', 0, 0, 3, 'Zeit! Die Kampfrichter werten …', '#ffd43b');
      if (ownShare > enemyShare) this.finish('won', 'enemy');
      else this.finish('lost', 'dog');
    }
  }

  private finish(status: GameStatus, losingSide: Side): void {
    this.status = status;
    const losingBase = losingSide === 'dog' ? this.dogBase : this.enemyBase;
    if (losingBase.hp <= 0) this.events.push({ type: 'baseDestroyed', side: losingSide });
    this.spawnQueue = [];
    this.shockwaves = [];
    this.mortarShells = [];
    for (const unit of this.units) {
      if (unit.side === losingSide && unit.hp > 0) {
        unit.hp = 0;
        this.startKnockback(unit, KNOCKBACK.distance, KNOCKBACK.height * 1.4, KNOCKBACK.duration);
      } else if (unit.state === 'attack') {
        unit.state = 'walk';
        unit.stateTime = 0;
      }
    }
    if (this.mode === 'DOJO' && status === 'won') {
      this.events.push({ type: 'timeUp' });
      this.addEffect('banner', 0, 0, 3, 'Zeit! Der Meister wertet aus …', '#ffd43b');
    } else {
      this.events.push({ type: status === 'won' ? 'win' : 'lose' });
    }
  }

  // ---------------------------------------------------------------- Effekte

  private addEffect(
    kind: EffectKind,
    x: number,
    y: number,
    life: number,
    text: string,
    color: string,
    toX = x,
    toY = y,
    size = 16,
    damage?: DamageTag,
  ): void {
    this.effects.push({ kind, x, y, toX, toY, age: 0, life, text, color, size, ...(damage ? { damage } : {}) });
  }

  private updateEffects(dt: number): void {
    for (const effect of this.effects) effect.age += dt;
    this.effects = this.effects.filter((effect) => effect.age < effect.life);
  }
}

export const DEATH_FADE_DURATION = DEATH_FADE;
