import type { BattleSpeed, DamageTag } from './battleSettings';
import type { BoosterId } from './boosters';

export type Side = 'dog' | 'enemy';

export type DogId =
  | 'dackel'
  | 'mops'
  | 'windhund'
  | 'pudel'
  | 'bernhardiner'
  | 'chihuahua'
  | 'shiba'
  | 'dalmatiner'
  | 'husky'
  | 'cerberus'
  | 'goldwachhund'
  | BannerDogId
  | CrazedDogId;

/** Die zehn Banner-Hunde aus den rotierenden Kapsel-Bannern (v8). */
export type BannerDogId =
  | 'donnerterrier'
  | 'felsdogge'
  | 'sturmspitz'
  | 'saebelzahn'
  | 'mammut'
  | 'raptor'
  | 'trex'
  | 'cyberpinscher'
  | 'anubis'
  | 'fenrir';

/**
 * 'starter' = Basis-Hund (Start oder Stage-Belohnung), 'exclusive' = nur über die
 * 7-Tage-Stempelkarte erhältlich, 'crazed' = Verrückter Hund aus den Wochenend-Events,
 * der Rest kommt aus Kapseln; 'legend' ist die seltenste Kapsel-Stufe (Legend Selten).
 */
export type Rarity = 'starter' | 'rare' | 'super' | 'ultra' | 'legend' | 'exclusive' | 'crazed';

/** Statuseffekt, den ein Treffer auslösen kann. */
export type StatusEffect = 'slow' | 'freeze' | 'knockback';
export type EnemyId =
  | 'wollmaus'
  | 'strassenkater'
  | 'saugroboter'
  | 'brieftraeger'
  | 'taube'
  | 'oberkater'
  | 'drspritze'
  | 'blechtonne'
  | 'ninjakater'
  | 'laserdrohne'
  | 'imperator'
  | 'cyberkater'
  | 'alchemist'
  | 'samurailuchs'
  | 'zeppelin'
  | 'sphinxgott'
  /** Unbesiegbarer Eskalations-Gegner, der nach 3 Minuten Kampagnen-Kampf erscheint (Sudden Death). */
  | 'sensenkater'
  | AlphaEnemyId
  | CrazedBossId;

/** Die sechs Endgame-Gegner der Alpha-Dimension (Welten 7 bis 12, v11). */
export type AlphaEnemyId =
  | 'mumienkater'
  | 'krakenkatze'
  | 'seraphkater'
  | 'omegaloewe'
  | 'daemonenluchs'
  | 'bastetomega';

/** Die Verrückten Rudel-Bosse der Wochenend-Events (gegnerische Version der Verrückten Hunde). */
export type CrazedBossId = 'crazed_dackel_boss' | 'crazed_mops_boss' | 'crazed_windhund_boss';

/** Normalform, Evolutionsform (ab Gesamtlevel 10) oder True Form (ab Gesamtlevel 35 plus Hundemarken). */
export type DogForm = 'normal' | 'evolved' | 'true';

/** Hundemarken: Ressource für die True Form, von häufig (Bronze) bis selten (Regenbogen). */
export type DogTagKind = 'bronze' | 'silver' | 'gold' | 'rainbow';

/** Wechselbarer Aufsatz auf der Hundehütte. */
export type AttachmentId = 'bell' | 'hydrant' | 'catnip' | 'mortar';

/** Verrückte Hunde aus den Wochenend-Events, als eigene Einheiten freischaltbar. */
export type CrazedDogId = 'crazed_dackel' | 'crazed_mops' | 'crazed_windhund';

/** Attribut eines Gegners; Hunde-Fähigkeiten beziehen sich darauf. */
export type Trait = 'NORMAL' | 'FELINE' | 'ARMORED' | 'AIRBORNE' | 'BOSS';

export type Ability =
  /** 1,5-facher Schaden gegen diese Attribute, nur halber Schaden von ihnen. */
  | { type: 'STRONG_AGAINST'; traits: Trait[] }
  /** 3-facher Schaden gegen diese Attribute. */
  | { type: 'MASSIVE_DAMAGE'; traits: Trait[] }
  /** Nur ein Viertel Schaden von diesen Attributen. */
  | { type: 'RESISTANT'; traits: Trait[] }
  /** Chance (0 bis 1) auf doppelten Schaden; durchbricht ARMORED. */
  | { type: 'CRIT'; chance: number }
  /** Druckwellen der Bosse treffen diese Einheit nicht. */
  | { type: 'WAVE_IMMUNE' }
  /**
   * Chance (0 bis 1), Ziele mit diesen Attributen 2 s auf halbes Tempo zu bremsen.
   * Eine leere Liste trifft jedes Ziel (Gegner gegen Hunde, die keine Attribute haben).
   */
  | { type: 'SLOW'; chance: number; traits: Trait[] }
  /** Weicht jedem n-ten Treffer einer Einheit komplett aus (Ninja-Kater). */
  | { type: 'EVADE'; every: number }
  /** Chance, Ziele mit diesen Attributen 1,5 s einzufrieren (keine Bewegung, kein Angriff). */
  | { type: 'FREEZE'; chance: number; traits: Trait[] }
  /** Chance, Ziele mit diesen Attributen sofort zurückzuschleudern. */
  | { type: 'KNOCKBACK'; chance: number; traits: Trait[] }
  /** Lässt sich weder zurückschleudern noch schubsen (Samurai-Luchs); nur der Tod wirft die Einheit um. */
  | { type: 'KNOCKBACK_IMMUNE' }
  /** Immun gegen alle Statuseffekte: Verlangsamen, Einfrieren, Rückstoß und Gift. */
  | { type: 'STATUS_IMMUNE' }
  /** Fern-Druckwelle (Imperator-Kater, Sphinx-Gott): trifft zusätzlich alle Ziele bis so viele Welt-Einheiten hinter der Reichweite. */
  | { type: 'OMNI_STRIKE'; reach: number }
  /** Gift: Jeder Treffer zieht zusätzlich diesen Anteil (0 bis 1) der maximalen HP des Ziels ab. */
  | { type: 'TOXIC'; share: number }
  /** Jeder Treffer stößt das Ziel so viele Welt-Einheiten zurück. */
  | { type: 'PUSHBACK'; distance: number }
  /** Nimmt keinerlei Schaden und ignoriert alle Effekte (Schatten-Sensenmann-Kater). */
  | { type: 'UNTOUCHABLE' }
  /** Wickelt sich beim ersten Tod ein und steht nach `delay` Sekunden mit diesem Anteil (0 bis 1) der Max-HP wieder auf (Mumien-Kater). */
  | { type: 'REVIVE'; delay: number; share: number }
  /** Heilt alle `interval` Sekunden alle Verbündeten im Umkreis `radius` um diesen Anteil ihrer Max-HP (Seraph-Erzengel-Kater). */
  | { type: 'HEAL_AURA'; interval: number; radius: number; share: number }
  /** Heilt sich bei jedem erlittenen Knockback um diesen Anteil der eigenen Max-HP (Bastet-Omega). */
  | { type: 'KNOCKBACK_HEAL'; share: number };

/** Art eines Treffers, bestimmt Popup und Sound. */
export type HitKind = 'normal' | 'strong' | 'crit' | 'blocked' | 'resisted';
export type UnitKind = DogId | EnemyId;
/** Welt 1 bis 12 (7 bis 12 = Alpha-Dimension), Stage 1 bis 5 innerhalb der Welt, z. B. 'w2-4'. */
export type WorldNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
export type StageId = `w${WorldNumber}-${1 | 2 | 3 | 4 | 5}`;

/**
 * Optisches Geschoss eines Fernkämpfers; der Treffer selbst landet sofort.
 * 'potion' = Gift- oder Eisflasche (Alchemisten-Perser), 'bomb' = Fliegerbombe (Katzen-Zeppelin).
 */
export type ProjectileKind = 'none' | 'letter' | 'sparkle' | 'feather' | 'water' | 'ice' | 'laser' | 'potion' | 'bomb';

/** Ein Boss ruft regelmäßig Verstärkung (Imperator-Kater). */
export interface SummonDef {
  kind: EnemyId;
  /** Sekunden zwischen zwei Rufen; der erste Ruf kommt nach dieser Zeit. */
  interval: number;
  count: number;
}

/** Ein Boss ruft Verstärkung, sobald seine eigenen HP unter einen Anteil fallen (Galaktischer Sphinx-Gott). */
export interface PhaseSummonDef {
  /** Anteil der eigenen HP, z. B. 0,66. */
  below: number;
  kinds: EnemyId[];
}

export interface UnitDef {
  id: UnitKind;
  name: string;
  side: Side;
  maxHp: number;
  damage: number;
  /** Distanz (Welt-Einheiten) von der eigenen Position bis zur Vorderkante des Ziels. */
  attackRange: number;
  /** true = trifft alle Ziele in Reichweite, false = nur das vorderste. */
  areaAttack: boolean;
  /** Welt-Einheiten pro Sekunde. */
  speed: number;
  /** Dauer eines kompletten Angriffszyklus in Sekunden. */
  attackInterval: number;
  /** Zeitpunkt im Zyklus, an dem der Treffer landet. */
  attackWindup: number;
  /** In so viele HP-Abschnitte ist die Einheit geteilt; pro Abschnitt ein Knockback. */
  knockbackCount: number;
  /** Halbe Körperbreite, wird für Reichweiten-Checks benutzt. */
  radius: number;
  /** Jeder Treffer schubst das Ziel ein Stück zurück (z. B. Saugroboter). */
  shovesOnHit: boolean;
  /** Multiplikator für die Knockback-Distanz, die diese Einheit verursacht. */
  knockbackPower: number;
  /** Fernkämpfer werfen ein sichtbares Geschoss. */
  projectile: ProjectileKind;
  /** Attribute der Einheit (Hunde haben keine). */
  traits: Trait[];
  abilities: Ability[];
  /** Schwebehöhe über dem Boden (fliegende Gegner); fehlt = 0. */
  hoverHeight?: number;
  /** Erzeugt alle so viele Sekunden eine Druckwelle (Dr. Spritze); fehlt = nie. */
  shockwaveInterval?: number;
  /** Ruft regelmäßig Verstärkung; fehlt = nie. */
  summon?: SummonDef;
  /** Ruft einmalig Verstärkung, wenn die eigenen HP unter die jeweilige Schwelle fallen; absteigend sortiert. */
  phaseSummons?: PhaseSummonDef[];
  /**
   * Fernkampf mit Flächenschaden am Einschlagsort: trifft das nächste Ziel und alle Gegner
   * im Umkreis von so vielen Welt-Einheiten darum (Flaschen, Bomben); fehlt = Einzelziel.
   */
  splashRadius?: number;
  /** true bei der Evolutionsform eines Hundes (und bei der True Form, die darauf aufbaut); steuert die Optik. */
  evolved?: boolean;
  /** true bei der True Form eines Hundes: kosmische Rüstung, Flügel und Leuchteffekte. */
  trueForm?: boolean;
}

export interface DogDef extends UnitDef {
  id: DogId;
  side: 'dog';
  cost: number;
  /** Slot-Cooldown in Sekunden. */
  cooldown: number;
  role: string;
  rarity: Rarity;
}

export interface EnemyDef extends UnitDef {
  id: EnemyId;
  side: 'enemy';
  /** Leckerlis, die der Spieler beim Besiegen erhält. */
  bounty: number;
}

/** 'reviving' = besiegt, aber eingewickelt: Die Einheit steht nach Ablauf von reviveTimer wieder auf. */
export type UnitState = 'walk' | 'attack' | 'knockback' | 'reviving' | 'dead';

export interface Unit {
  uid: number;
  kind: UnitKind;
  def: UnitDef;
  side: Side;
  x: number;
  /** Höhe über dem Boden (nur während Knockback > 0). */
  y: number;
  /** Rein optischer Tiefenversatz, damit Einheiten nicht deckungsgleich stehen. */
  depth: number;
  hp: number;
  maxHp: number;
  damage: number;
  state: UnitState;
  stateTime: number;
  animTime: number;
  hitDone: boolean;
  knockbacksTaken: number;
  kbFromX: number;
  kbDistance: number;
  kbHeight: number;
  kbDuration: number;
  hurtFlash: number;
  /** Sekunden bis zur nächsten eigenen Druckwelle (nur bei shockwaveInterval). */
  waveTimer: number;
  /** Restdauer der Verlangsamung (halbes Tempo). */
  slowTimer: number;
  /** Restdauer des Einfrierens (keine Bewegung, kein Angriff). */
  freezeTimer: number;
  /** Restdauer der Katzenminze-Schwächung: Die Einheit macht weniger Schaden. */
  weakenTimer: number;
  /** Anteil, um den der Schaden während weakenTimer sinkt (0 bis 1). */
  weakenAmount: number;
  /** Multiplikator, mit dem die Einheit gespawnt wurde (bestimmt die Stärke eigener Druckwellen). */
  scale: number;
  /** Sekunden bis zum nächsten Verstärkungs-Ruf (nur bei summon). */
  summonTimer: number;
  /** Erlittene Treffer von Einheiten; zählt für EVADE mit. */
  hitsTaken: number;
  /** Elite-Gegner (Mini-Boss): deutlich stärker, größer gezeichnet und mit Krone markiert. */
  elite: boolean;
  /** Anzahl bereits ausgelöster Phasen-Rufe (Index in def.phaseSummons). */
  phasesDone: number;
  /** Restzeit bis zum Wiederaufstehen (nur im Zustand 'reviving'). */
  reviveTimer: number;
  /** true, sobald REVIVE verbraucht ist; jede Einheit steht höchstens einmal wieder auf. */
  revived: boolean;
  /** Sekunden bis zum nächsten Heil-Impuls (nur bei HEAL_AURA). */
  healTimer: number;
}

export interface Base {
  side: Side;
  x: number;
  hp: number;
  maxHp: number;
  shake: number;
  /** Unzerstörbar: Treffer zählen nur auf den Punktestand (Meister-Kratzbaum im Dojo). */
  invincible: boolean;
}

/**
 * Kampagne: Gegner-Basis zerstören. Dojo: in 3 Minuten möglichst viele Punkte sammeln.
 * Arena: Die gegnerische Hütte schickt das Verteidigungs-Team eines anderen Spielers.
 */
export type GameMode = 'CAMPAIGN' | 'DOJO' | 'ARENA';

/** Sonderregel einer Etage im Kratzbaum-Turm (Werte in data/towerFloors.ts). */
export type FloorModifier = 'STRONG_WIND' | 'TURBO_CHAOS' | 'LONE_WOLF' | 'NO_ATTACHMENT' | 'HEAVY_GRAVITY';

/** Im Dojo heißt 'won': Die Zeit ist abgelaufen und die Hundehütte steht noch. */
export type GameStatus = 'playing' | 'won' | 'lost';

export type EffectKind =
  | 'spark'
  | 'text'
  | 'dust'
  | 'letter'
  | 'sparkle'
  | 'feather'
  | 'water'
  | 'ice'
  /** Fliegende Gift-/Eisflasche des Alchemisten-Persers. */
  | 'potion'
  /** Fallende Bombe des Katzen-Zeppelins. */
  | 'bomb'
  /** Giftgrüne oder eisblaue Wolke, wo eine Flasche zerplatzt; color bestimmt die Sorte. */
  | 'splash'
  /** Feuerball, wo eine Zeppelin-Bombe einschlägt. */
  | 'explosion'
  | 'banner'
  | 'bolt'
  /** Nahkampf: Krallen-Bogen (drei Striemen) bzw. Biss (Zahnreihen) am Ziel. */
  | 'claw'
  | 'bite'
  /** Ausbreitender Druckwellen-Ring für Flächenangriffe und Boss-Auftritte; size = Endradius. */
  | 'ring'
  /** Grauer Schild über einem gepanzerten Ziel, das den Treffer abblockt. */
  | 'shield'
  /** Schallwellen der E-Gitarre (Rockstar-Pudel), fliegen wie ein Geschoss. */
  | 'guitar'
  /** Doppelte Wurfsterne (Schatten-Chihuahua), fliegen wie ein Geschoss. */
  | 'shuriken'
  /** Roter Laserstrahl der Laserpointer-Drohne. */
  | 'laser'
  /** Grüne Katzenminze-Wolke über einem Gegner (Katzenminze-Katapult). */
  | 'catnip'
  /** Fliegendes Katzenminze-Säckchen vom Katapult zum Ziel. */
  | 'catnipShot'
  /** Weißer Dampf, wo der Hydrant eine Boss-Druckwelle löscht. */
  | 'steam'
  /** Leuchtspur eines Schusses vom Scharfschützen auf dem Hüttendach zum Ziel. */
  | 'tracer';

export interface Effect {
  kind: EffectKind;
  x: number;
  y: number;
  /** Zielpunkt für Geschosse ('letter', 'sparkle'). */
  toX: number;
  toY: number;
  age: number;
  life: number;
  text: string;
  color: string;
  /** Schriftgröße für 'text' in Welt-Pixeln. */
  size: number;
  /** Schadenszahl ('crit' oder 'hit'); der Schadenszahlen-Filter im HUD blendet sie danach aus. */
  damage?: DamageTag;
}

/** Schallwelle (Bell-Kanone), Wasserwelle (Hydranten-Werfer) oder Druckwelle (Boss), die über die Lane läuft. */
export interface Shockwave {
  /** Seite, von der die Welle ausgeht; sie trifft die Gegenseite. */
  side: Side;
  /** Optik der Welle. Eine Wasserwelle löscht Boss-Druckwellen, auf die sie trifft. */
  style: 'sound' | 'water' | 'boss';
  /** Sekunden, die jedes getroffene Ziel eingefroren wird; 0 = kein Einfrieren. */
  freezeSeconds: number;
  x: number;
  /** Welt-Einheiten pro Sekunde, immer positiv. */
  speed: number;
  damage: number;
  knockbackDistance: number;
  age: number;
  hitUids: number[];
}

/** Geschoss des Knochen-Mörsers: fliegt im Bogen und schlägt nach `flight` Sekunden ein. */
export interface MortarShell {
  fromX: number;
  toX: number;
  age: number;
  flight: number;
  /** Anvisierter Gegner; ist er beim Einschlag weg, trifft es den nächsten in der Nähe. */
  targetUid: number;
  damage: number;
}

export type GameEvent =
  | { type: 'deploy'; kind: DogId }
  | { type: 'hit'; heavy: boolean; kind: HitKind }
  | { type: 'knockback' }
  | { type: 'death'; side: Side }
  | { type: 'baseHit'; side: Side }
  | { type: 'upgrade' }
  | { type: 'deny' }
  | { type: 'wave'; wave: number }
  | { type: 'shoot'; projectile: ProjectileKind; guitar?: boolean }
  /** Eine Basis ist gefallen (Kampagne); rein für Bildschirmwackeln und Sound. */
  | { type: 'baseDestroyed'; side: Side }
  /** Der Hütten-Aufsatz wurde ausgelöst. */
  | { type: 'tower'; attachment: AttachmentId }
  | { type: 'towerReady' }
  /** Einschlag des Knochen-Mörsers. */
  | { type: 'mortarImpact' }
  | { type: 'boss' }
  | { type: 'win' }
  | { type: 'lose' }
  /** Dojo: neuer Rang mitten im Durchgang erreicht. */
  | { type: 'rankUp' }
  /** Dojo: Sekunden-Ticken im letzten Countdown. */
  | { type: 'tick'; secondsLeft: number }
  /** Dojo: Zeit abgelaufen, Gong. */
  | { type: 'timeUp' }
  /** Schuss des Scharfschützen-Hunds (Kampf-Booster). */
  | { type: 'sniper' };

export interface SlotSnapshot {
  id: DogId;
  name: string;
  /** Form, in der der Hund antritt. */
  form: DogForm;
  cost: number;
  cooldownRemaining: number;
  cooldownTotal: number;
  affordable: boolean;
  ready: boolean;
  /** Durch eine Stage-Regel gesperrt (NO_UBER: keine Ultra-Seltenen). */
  blocked: boolean;
}

export interface HudSnapshot {
  mode: GameMode;
  /** Dojo: verbleibende Sekunden; in der Kampagne 0. */
  timeLeft: number;
  /** Verursachter Schaden an Gegnern und Kratzbaum; im Dojo der Punktestand. */
  score: number;
  status: GameStatus;
  paused: boolean;
  treats: number;
  maxTreats: number;
  regenPerSecond: number;
  bowlLevel: number;
  bowlMaxLevel: number;
  /** null, wenn das maximale Level erreicht ist. */
  bowlUpgradeCost: number | null;
  bowlAffordable: boolean;
  slots: SlotSnapshot[];
  wave: number;
  nextWaveIn: number;
  elapsed: number;
  dogBaseHp: number;
  dogBaseMaxHp: number;
  enemyBaseHp: number;
  enemyBaseMaxHp: number;
  dogsDeployed: number;
  /** Eigene Hunde, die gerade auf dem Feld kämpfen. */
  dogsOnField: number;
  /** Höchstzahl eigener Hunde auf dem Feld: allgemein 15, mit der Stage-Regel MAX_DEPLOY_10 nur 10. */
  /** Höchstzahl eigener Hunde auf dem Feld; Infinity = kein Limit (Dojo). */
  deployLimit: number;
  /** Sekunden bis zum Auftritt des Sensenmann-Katers; null = kommt in diesem Kampf nicht (mehr). */
  suddenDeathIn: number | null;
  /** true, sobald der Sensenmann-Kater auf dem Feld ist. */
  suddenDeath: boolean;
  enemiesDefeated: number;
  /** Gewählter Hütten-Aufsatz und sein Level. */
  towerId: AttachmentId;
  towerLevel: number;
  /** Ladestand des Aufsatzes von 0 bis 1. */
  towerCharge: number;
  towerReady: boolean;
  towerSecondsLeft: number;
  /** Kratzbaum-Turm „Ohne Aufsatz“: Der Aufsatz ist in diesem Kampf abgeschaltet. */
  towerDisabled: boolean;
  /** Sonderregel der Turm-Etage; null in allen anderen Kämpfen. */
  floorModifier: FloorModifier | null;
  bossSpawned: boolean;
  /** Arena: Leckerlis der gegnerischen Hütte (0 außerhalb der Arena). */
  enemyTreats: number;
  /** Arena: Hund, den der Gegner als Nächstes schickt; null außerhalb der Arena. */
  nextDefender: DogId | null;
  /** Aktive Kampf-Booster. */
  boosters: BoosterId[];
  /** Scharfschütze: Ladestand bis zum nächsten Schuss von 0 bis 1 (0 ohne Booster). */
  sniperCharge: number;
  /** Gewählte Kampfgeschwindigkeit (Logik-Schritte pro Zeitschritt). */
  speed: BattleSpeed;
  /** Ob die Auto-Rudel-CPU in diesem Kampf eingeschaltet werden kann. */
  autoPilotAvailable: boolean;
  /** Ob die Auto-Rudel-CPU gerade steuert. */
  autoPilot: boolean;
  /** Vorderster lebender Boss für den großen Lebensbalken; null ohne Boss auf dem Feld. */
  boss: BossHud | null;
}

/** Großer Boss-Lebensbalken im HUD. */
export interface BossHud {
  uid: number;
  kind: UnitKind;
  name: string;
  /** Attribute außer BOSS, z. B. FELINE oder ARMORED. */
  traits: Trait[];
  hp: number;
  maxHp: number;
  /** HP-Anteile, bei denen der Boss Verstärkung ruft (absteigend, z. B. 0,75 / 0,5 / 0,25). */
  thresholds: number[];
  /** Weitere lebende Bosse auf dem Feld. */
  others: number;
}
