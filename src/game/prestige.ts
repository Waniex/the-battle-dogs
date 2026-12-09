import { DOG_LEVEL_CAP } from './economy';
import type { StageId } from './types';

/**
 * Alpha-Prestige (New Game+): Regeln, Kristall-Ausbeute, der dauerhafte Skillbaum und die Prestige-Abzeichen.
 * Reine Zahlen und Formeln ohne Spielstand; Reset und Kauf auf dem Fortschritt stehen in progress.ts.
 */

export const PRESTIGE = {
  /** Diese Stage muss auf 1★ geschafft sein, damit die Alpha-Wiedergeburt möglich ist. */
  unlockStage: 'w6-5' as StageId,
  /** Alpha-Kristalle je geschaffter Stage auf 1★, 2★ und 3★. */
  crystalsPerStage: { 1: 10, 2: 15, 3: 25 },
  /** Stages der Alpha-Dimension (Welten 7 bis 12) bringen so viel mal so viele Kristalle: 20 / 30 / 50. */
  alphaStageFactor: 2,
  /** Alpha-Kristalle je gefundenem Welt-Schatz. */
  crystalsPerTreasure: 2,
  /** Ein Alpha-Kristall je so vielen Zwinger-Rängen. */
  ranksPerCrystal: 10,
  /** So viele Level hebt jede Prestige-Stufe das Hunde-Level-Cap an. */
  levelCapPerPrestige: 5,
  /** Zusätzliche HP und Angriff der Kampagnen-Gegner je Prestige-Stufe. */
  enemyBonusPerPrestige: 0.2,
  /** Obergrenze, die ein Spielstand beim Laden höchstens haben kann (Schutz vor kaputten Daten). */
  maxLevel: 100,
  /** Höchste Stufe jedes Skillbaum-Upgrades. */
  maxUpgradeLevel: 20,
} as const;

// ---------------------------------------------------------------- Level-Cap und New Game+

/** Höchstes Gesamtlevel eines Hundes auf dieser Prestige-Stufe: 50 + 5 je Stufe. */
export function dogLevelCapFor(prestigeLevel: number): number {
  return DOG_LEVEL_CAP + Math.max(0, prestigeLevel) * PRESTIGE.levelCapPerPrestige;
}

/** Höchstes Level-Cap, das überhaupt vorkommen kann (für das Prüfen fremder Arena-Teams). */
export const MAX_DOG_LEVEL_CAP = dogLevelCapFor(PRESTIGE.maxLevel);

/** Multiplikator für HP und Angriff der Kampagnen-Gegner: +20 % je Prestige-Stufe. */
export function newGamePlusMultiplier(prestigeLevel: number): number {
  return 1 + Math.max(0, prestigeLevel) * PRESTIGE.enemyBonusPerPrestige;
}

// ---------------------------------------------------------------- Alpha-Kristalle

/** Was in die Kristall-Ausbeute einfließt. stagesStar1 bis 3 zählen die Erde, alphaStar1 bis 3 die Alpha-Dimension. */
export interface CrystalSources {
  stagesStar1: number;
  stagesStar2: number;
  stagesStar3: number;
  alphaStar1?: number;
  alphaStar2?: number;
  alphaStar3?: number;
  treasures: number;
  kennelRank: number;
  /** Multiplikator des Pharao-Napfs (1 = ohne Bonus). */
  crystalBonus?: number;
}

/** Ausbeute einer Wiedergeburt, aufgeschlüsselt nach Quelle. */
export interface CrystalYield {
  star1: number;
  star2: number;
  star3: number;
  alpha1: number;
  alpha2: number;
  alpha3: number;
  treasures: number;
  rank: number;
  /** Zuschlag des Pharao-Napfs auf alle anderen Quellen. */
  pharaoh: number;
  total: number;
}

/** Kristalle je Alpha-Stage auf einer Sterne-Stufe (doppelt so viele wie auf der Erde). */
export function alphaCrystalsPerStage(star: 1 | 2 | 3): number {
  return PRESTIGE.crystalsPerStage[star] * PRESTIGE.alphaStageFactor;
}

export function crystalYield(sources: CrystalSources): CrystalYield {
  const star1 = sources.stagesStar1 * PRESTIGE.crystalsPerStage[1];
  const star2 = sources.stagesStar2 * PRESTIGE.crystalsPerStage[2];
  const star3 = sources.stagesStar3 * PRESTIGE.crystalsPerStage[3];
  const alpha1 = Math.max(0, sources.alphaStar1 ?? 0) * alphaCrystalsPerStage(1);
  const alpha2 = Math.max(0, sources.alphaStar2 ?? 0) * alphaCrystalsPerStage(2);
  const alpha3 = Math.max(0, sources.alphaStar3 ?? 0) * alphaCrystalsPerStage(3);
  const treasures = sources.treasures * PRESTIGE.crystalsPerTreasure;
  const rank = Math.floor(Math.max(0, sources.kennelRank) / PRESTIGE.ranksPerCrystal);
  const base = star1 + star2 + star3 + alpha1 + alpha2 + alpha3 + treasures + rank;
  const pharaoh = Math.round(base * Math.max(0, (sources.crystalBonus ?? 1) - 1));
  return { star1, star2, star3, alpha1, alpha2, alpha3, treasures, rank, pharaoh, total: base + pharaoh };
}

// ---------------------------------------------------------------- Skillbaum

export type PrestigeUpgradeId = 'wisdom' | 'boneInstinct' | 'veteran' | 'treasureMagnet' | 'feeding';

export const PRESTIGE_UPGRADE_ORDER: ReadonlyArray<PrestigeUpgradeId> = ['wisdom', 'boneInstinct', 'veteran', 'treasureMagnet', 'feeding'];

export interface PrestigeUpgradeDef {
  name: string;
  icon: string;
  /** Wirkung je Stufe als kurzer Text. */
  perLevel: string;
  description: string;
  /** Grundpreis in Alpha-Kristallen für Stufe 1. */
  baseCost: number;
  /** Aufschlag je bereits gekaufter Stufe. */
  costStep: number;
}

export const PRESTIGE_UPGRADES: Record<PrestigeUpgradeId, PrestigeUpgradeDef> = {
  wisdom: {
    name: 'Alpha-Weisheit',
    icon: '📜',
    perLevel: '+15 % XP aus allen Kämpfen',
    description: 'Beschleunigt das Leveln in jedem neuen Durchlauf enorm.',
    baseCost: 25,
    costStep: 15,
  },
  boneInstinct: {
    name: 'Knochen-Instinkt',
    icon: '🦴',
    perLevel: '+5 % Goldene Knochen aus Stages und Dojo',
    description: 'Mehr Knochen für Kapseln, Booster und Hütten-Skins.',
    baseCost: 20,
    costStep: 12,
  },
  veteran: {
    name: 'Kriegs-Veteran',
    icon: '🎖️',
    perLevel: '+10 % HP und Angriff für alle Hunde',
    description: 'Das Rudel erinnert sich an jede Schlacht.',
    baseCost: 30,
    costStep: 18,
  },
  treasureMagnet: {
    name: 'Schatz-Magnet',
    icon: '🧲',
    perLevel: '+5 % Schatz-Fundchance',
    description: 'Welt-Schätze tauchen bei Wiederholungs-Siegen häufiger auf.',
    baseCost: 15,
    costStep: 10,
  },
  feeding: {
    name: 'Meister-Fütterung',
    icon: '🥩',
    perLevel: '+150 Start-Leckerlis und +8 % Leckerli-Regeneration',
    description: 'Schneller Start in jeden Kampf.',
    baseCost: 25,
    costStep: 15,
  },
};

export type PrestigeUpgrades = Record<PrestigeUpgradeId, number>;

export function createPrestigeUpgrades(): PrestigeUpgrades {
  return { wisdom: 0, boneInstinct: 0, veteran: 0, treasureMagnet: 0, feeding: 0 };
}

/** Kristall-Preis der nächsten Stufe; null am Maximum. */
export function prestigeUpgradeCost(id: PrestigeUpgradeId, level: number): number | null {
  if (level >= PRESTIGE.maxUpgradeLevel) return null;
  const def = PRESTIGE_UPGRADES[id];
  return def.baseCost + def.costStep * Math.max(0, level);
}

/** Dauerhafte Wirkungen des Skillbaums. */
export interface PrestigeEffects {
  /** Multiplikator für XP aus Kämpfen. */
  xp: number;
  /** Multiplikator für Knochen aus Stages und Dojo. */
  bones: number;
  /** Zusätzliche HP und Angriff der Hunde als Anteil (0,1 = +10 %). */
  dogPower: number;
  /** Zusätzliche Schatz-Fundchance als Anteil. */
  treasureChance: number;
  /** Zusätzliche Leckerlis zu Kampfbeginn. */
  startTreats: number;
  /** Zusätzliche Leckerli-Regeneration als Anteil. */
  regen: number;
}

export function prestigeEffects(upgrades: PrestigeUpgrades): PrestigeEffects {
  return {
    xp: 1 + 0.15 * upgrades.wisdom,
    bones: 1 + 0.05 * upgrades.boneInstinct,
    dogPower: 0.1 * upgrades.veteran,
    treasureChance: 0.05 * upgrades.treasureMagnet,
    startTreats: 150 * upgrades.feeding,
    regen: 0.08 * upgrades.feeding,
  };
}

// ---------------------------------------------------------------- Abzeichen

export type PrestigeBadgeTier = 'bronze' | 'silver' | 'gold' | 'cosmic';

export interface PrestigeBadgeDef {
  /** Kurzform wie „P3“. */
  label: string;
  tier: PrestigeBadgeTier;
  icon: string;
  title: string;
  /** Hintergrund (CSS) und Textfarbe des Abzeichens. */
  background: string;
  color: string;
}

/** Abzeichen vor dem Zwinger-Namen; null ohne Prestige. */
export function prestigeBadge(level: number): PrestigeBadgeDef | null {
  if (!Number.isFinite(level) || level < 1) return null;
  const label = `P${Math.floor(level)}`;
  if (level >= 5) {
    return {
      label,
      tier: 'cosmic',
      icon: '🐺',
      title: `Prestige ${Math.floor(level)}: Kosmischer Alpha-Wolf`,
      background: 'linear-gradient(135deg, #3b0764, #4c6ef5 55%, #22d3ee)',
      color: '#ffffff',
    };
  }
  if (level >= 3) {
    return { label, tier: 'gold', icon: '👑', title: `Prestige ${level}: Gold-Krone`, background: 'linear-gradient(135deg, #fff3bf, #fab005)', color: '#5c3d00' };
  }
  if (level >= 2) {
    return { label, tier: 'silver', icon: '⭐', title: 'Prestige 2: Silber-Stern', background: 'linear-gradient(135deg, #f8f9fa, #adb5bd)', color: '#212529' };
  }
  return { label, tier: 'bronze', icon: '⭐', title: 'Prestige 1: Bronze-Stern', background: 'linear-gradient(135deg, #ffd8a8, #c2410c)', color: '#ffffff' };
}

/** Prestige-Stufe aus Server- oder Spielstand-Daten, auf den gültigen Bereich begrenzt. */
export function sanitizePrestigeLevel(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(PRESTIGE.maxLevel, Math.floor(value)));
}

/** Gesamtwirkung eines Upgrades auf einer Stufe als kurzer Text, z. B. „+45 % XP“. */
export function prestigeUpgradeEffect(id: PrestigeUpgradeId, level: number): string {
  const effects = prestigeEffects({ ...createPrestigeUpgrades(), [id]: level });
  const percent = (share: number) => `+${Math.round(share * 100)} %`;
  switch (id) {
    case 'wisdom':
      return `${percent(effects.xp - 1)} XP`;
    case 'boneInstinct':
      return `${percent(effects.bones - 1)} Knochen`;
    case 'veteran':
      return `${percent(effects.dogPower)} HP & ATK`;
    case 'treasureMagnet':
      return `${percent(effects.treasureChance)} Schatz-Chance`;
    case 'feeding':
      return `+${effects.startTreats} Start-Leckerlis · ${percent(effects.regen)} Regeneration`;
  }
}
