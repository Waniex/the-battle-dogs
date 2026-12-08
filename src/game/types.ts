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
  | 'goldwachhund';

/**
 * 'starter' = Basis-Hund (Start oder Stage-Belohnung), 'exclusive' = nur über die
 * 7-Tage-Stempelkarte erhältlich, der Rest kommt aus Kapseln.
 */
export type Rarity = 'starter' | 'rare' | 'super' | 'ultra' | 'exclusive';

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
  | 'imperator';

/** Normalform oder Evolutionsform eines Hundes. */
export type DogForm = 'normal' | 'evolved';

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
  | { type: 'KNOCKBACK'; chance: number; traits: Trait[] };

/** Art eines Treffers, bestimmt Popup und Sound. */
export type HitKind = 'normal' | 'strong' | 'crit' | 'blocked' | 'resisted';
export type UnitKind = DogId | EnemyId;
/** Welt 1 bis 3, Stage 1 bis 5 innerhalb der Welt, z. B. 'w2-4'. */
export type WorldNumber = 1 | 2 | 3;
export type StageId = `w${WorldNumber}-${1 | 2 | 3 | 4 | 5}`;

/** Optisches Geschoss eines Fernkämpfers; der Treffer selbst landet sofort. */
export type ProjectileKind = 'none' | 'letter' | 'sparkle' | 'feather' | 'water' | 'ice' | 'laser';

/** Ein Boss ruft regelmäßig Verstärkung (Imperator-Kater). */
export interface SummonDef {
  kind: EnemyId;
  /** Sekunden zwischen zwei Rufen; der erste Ruf kommt nach dieser Zeit. */
  interval: number;
  count: number;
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
  /** true bei der Evolutionsform eines Hundes; steuert die Optik. */
  evolved?: boolean;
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

export type UnitState = 'walk' | 'attack' | 'knockback' | 'dead';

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
  /** Multiplikator, mit dem die Einheit gespawnt wurde (bestimmt die Stärke eigener Druckwellen). */
  scale: number;
  /** Sekunden bis zum nächsten Verstärkungs-Ruf (nur bei summon). */
  summonTimer: number;
  /** Erlittene Treffer von Einheiten; zählt für EVADE mit. */
  hitsTaken: number;
  /** Elite-Gegner (Mini-Boss): deutlich stärker, größer gezeichnet und mit Krone markiert. */
  elite: boolean;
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

/** Kampagne: Gegner-Basis zerstören. Dojo: in 3 Minuten möglichst viele Punkte sammeln. */
export type GameMode = 'CAMPAIGN' | 'DOJO';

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
  | 'laser';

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
}

/** Schallwelle (Bell-Kanone) oder Druckwelle (Boss), die über die Lane läuft. */
export interface Shockwave {
  /** Seite, von der die Welle ausgeht; sie trifft die Gegenseite. */
  side: Side;
  x: number;
  /** Welt-Einheiten pro Sekunde, immer positiv. */
  speed: number;
  damage: number;
  knockbackDistance: number;
  age: number;
  hitUids: number[];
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
  | { type: 'cannon' }
  | { type: 'cannonReady' }
  | { type: 'boss' }
  | { type: 'win' }
  | { type: 'lose' }
  /** Dojo: neuer Rang mitten im Durchgang erreicht. */
  | { type: 'rankUp' }
  /** Dojo: Sekunden-Ticken im letzten Countdown. */
  | { type: 'tick'; secondsLeft: number }
  /** Dojo: Zeit abgelaufen, Gong. */
  | { type: 'timeUp' };

export interface SlotSnapshot {
  id: DogId;
  name: string;
  /** true, wenn der Hund in seiner Evolutionsform antritt. */
  evolved: boolean;
  cost: number;
  cooldownRemaining: number;
  cooldownTotal: number;
  affordable: boolean;
  ready: boolean;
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
  enemiesDefeated: number;
  /** Ladestand der Bell-Kanone von 0 bis 1. */
  cannonCharge: number;
  cannonReady: boolean;
  cannonSecondsLeft: number;
  bossSpawned: boolean;
}
