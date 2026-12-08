import { DOG_ORDER } from './config';

/**
 * Langzeit-Wirtschaft ab v8: Level-Kurve bis Level 50, Technologie-Labor, Zwinger-Rang mit Meilensteinen
 * und der XP-Opferschrein. Reine Zahlen und Formeln ohne Spielstand; die Anwendung auf den Fortschritt
 * steht in progress.ts.
 */

// ---------------------------------------------------------------- Level-Kurve

/** Höchstes Gesamtlevel eines Hundes (gekaufte Level plus Bonus-Level aus Duplikaten). */
export const DOG_LEVEL_CAP = 50;

/**
 * XP-Kosten für den Schritt von `level` auf `level + 1`:
 * Level 1 bis 10 günstig wie bisher, 11 bis 20 moderat steigend, ab 21 exponentiell mit Faktor 1,22 pro Level.
 */
export function tieredUpgradeCost(baseCost: number, level: number): number {
  if (level <= 10) return Math.round((baseCost * Math.pow(level, 1.2)) / 10) * 10;
  if (level <= 20) return Math.round((baseCost * Math.pow(level, 1.2) * (1 + 0.04 * (level - 10))) / 10) * 10;
  return Math.floor(baseCost * Math.pow(1.22, level - 1));
}

// ---------------------------------------------------------------- Technologie-Labor

export type TechId = 'house' | 'regen' | 'silo' | 'xpCollar' | 'treasureNose' | 'towerCooling';

export const TECH_ORDER: ReadonlyArray<TechId> = ['house', 'regen', 'silo', 'xpCollar', 'treasureNose', 'towerCooling'];

export const MAX_TECH_LEVEL = 30;

export interface TechDef {
  name: string;
  icon: string;
  summary: string;
  /** Grundpreis für die Kostenkurve. */
  baseCost: number;
  /**
   * Startstufe: Hüttenpanzerung und Fressnapf-Turbo stammen aus den alten Basis-Upgrades und beginnen bei 1
   * (Stufe 1 = kein Bonus), die vier neuen Technologien beginnen bei 0.
   */
  minLevel: 0 | 1;
}

export const TECHS: Record<TechId, TechDef> = {
  house: {
    name: 'Hundehütten-Panzerung',
    icon: '🛡️',
    summary: '+20 % Hütten-HP pro Stufe',
    baseCost: 60,
    minLevel: 1,
  },
  regen: {
    name: 'Fressnapf-Turbo',
    icon: '🥣',
    summary: '+8 % Leckerli-Regeneration pro Stufe',
    baseCost: 70,
    minLevel: 1,
  },
  silo: {
    name: 'Leckerli-Silo',
    icon: '🏺',
    summary: '+3 % maximale Leckerli-Kapazität pro Stufe',
    baseCost: 80,
    minLevel: 0,
  },
  xpCollar: {
    name: 'Wissenschafts-Halsband',
    icon: '🎓',
    summary: '+3 % XP aus allen Kämpfen pro Stufe (bis +90 %)',
    baseCost: 120,
    minLevel: 0,
  },
  treasureNose: {
    name: 'Schatz-Spürnase',
    icon: '👃',
    summary: '+2 Prozentpunkte Schatz-Fundchance pro Stufe',
    baseCost: 100,
    minLevel: 0,
  },
  towerCooling: {
    name: 'Turm-Kühlung',
    icon: '❄️',
    summary: '−1,5 % Ladezeit aller Hütten-Aufsätze pro Stufe',
    baseCost: 90,
    minLevel: 0,
  },
};

/** XP-Kosten der nächsten Stufe einer Technologie; null beim Maximum. */
export function techUpgradeCost(id: TechId, level: number): number | null {
  if (level >= MAX_TECH_LEVEL) return null;
  const tech = TECHS[id];
  // Die Kurve zählt gekaufte Stufen, damit beide Startstufen gleich teuer beginnen.
  return tieredUpgradeCost(tech.baseCost, level - tech.minLevel + 1);
}

/** HP der Hundehütte: +20 % pro Stufe über 1. */
export function houseHpMultiplier(level: number): number {
  return 1 + 0.2 * (level - 1);
}

/** Leckerli-Regeneration: +8 % pro Stufe über 1. */
export function regenMultiplier(level: number): number {
  return 1 + 0.08 * (level - 1);
}

/** Leckerli-Silo: Lager des Fressnapfs, +3 % pro Stufe. */
export function siloMultiplier(level: number): number {
  return 1 + 0.03 * level;
}

/** Wissenschafts-Halsband: XP-Faktor, +3 % pro Stufe. */
export function xpCollarMultiplier(level: number): number {
  return 1 + 0.03 * level;
}

/** Schatz-Spürnase: zusätzliche Fundchance in Prozentpunkten (0,02 pro Stufe). */
export function treasureNoseBonus(level: number): number {
  return 0.02 * level;
}

/** Turm-Kühlung: Faktor auf die Ladezeit der Hütten-Aufsätze, −1,5 % pro Stufe. */
export function towerCoolingMultiplier(level: number): number {
  return 1 - 0.015 * level;
}

/** Kurzbeschreibung der Wirkung einer Technologie auf einer Stufe. */
export function describeTech(id: TechId, level: number): string {
  switch (id) {
    case 'house':
      return `${Math.round(houseHpMultiplier(level) * 100)} % Hütten-HP`;
    case 'regen':
      return `${Math.round(regenMultiplier(level) * 100)} % Leckerli-Regeneration`;
    case 'silo':
      return `+${Math.round((siloMultiplier(level) - 1) * 100)} % Leckerli-Lager`;
    case 'xpCollar':
      return `+${Math.round((xpCollarMultiplier(level) - 1) * 100)} % XP`;
    case 'treasureNose':
      return `+${Math.round(treasureNoseBonus(level) * 100)} % Schatz-Fundchance`;
    case 'towerCooling':
      return `−${formatPercent((1 - towerCoolingMultiplier(level)) * 100)} % Aufsatz-Ladezeit`;
  }
}

function formatPercent(value: number): string {
  return (Math.round(value * 10) / 10).toLocaleString('de-DE');
}

// ---------------------------------------------------------------- Zwinger-Rang

/** Alle so viele Ränge gibt es einen Meilenstein. */
export const RANK_STEP = 25;

/** Höchster Zwinger-Rang: alle Hunde auf Level 50. */
export const MAX_KENNEL_RANK = DOG_ORDER.length * DOG_LEVEL_CAP;

export type RankRewardKind = 'startTreats' | 'dogHp' | 'dogAtk' | 'bones';

export interface RankMilestone {
  rank: number;
  kind: RankRewardKind;
  /** Leckerlis, Anteil (0,05 = +5 %) oder Goldene Knochen. */
  amount: number;
}

/** Knochenpaket je 100 Ränge: genau eine 10+1-Kapselziehung. */
export const RANK_BONE_PACK = 1500;

/**
 * Meilensteine im Viererzyklus: Start-Leckerlis (beim ersten Mal 500, danach je 200), +5 % Hunde-HP,
 * +5 % Hunde-Angriff und ein einmaliges Knochenpaket.
 */
export const RANK_MILESTONES: ReadonlyArray<RankMilestone> = Array.from(
  { length: Math.floor(MAX_KENNEL_RANK / RANK_STEP) },
  (_, index): RankMilestone => {
    const rank = (index + 1) * RANK_STEP;
    switch (index % 4) {
      case 0:
        return { rank, kind: 'startTreats', amount: index === 0 ? 500 : 200 };
      case 1:
        return { rank, kind: 'dogHp', amount: 0.05 };
      case 2:
        return { rank, kind: 'dogAtk', amount: 0.05 };
      default:
        return { rank, kind: 'bones', amount: RANK_BONE_PACK };
    }
  },
);

export function describeRankMilestone(milestone: RankMilestone): string {
  switch (milestone.kind) {
    case 'startTreats':
      return `+${milestone.amount} Start-Leckerlis`;
    case 'dogHp':
      return `+${Math.round(milestone.amount * 100)} % Hunde-HP`;
    case 'dogAtk':
      return `+${Math.round(milestone.amount * 100)} % Hunde-Angriff`;
    case 'bones':
      return `Knochenpaket: ${milestone.amount.toLocaleString('de-DE')} 🦴 (eine 10+1-Ziehung)`;
  }
}

export function rankMilestoneIcon(kind: RankRewardKind): string {
  return kind === 'startTreats' ? '🍖' : kind === 'dogHp' ? '❤️' : kind === 'dogAtk' ? '⚔️' : '🦴';
}

/** Dauerhafte Kampf-Boni aller bis zu diesem Rang erreichten Meilensteine. */
export function rankBonuses(rank: number): { startTreats: number; dogHp: number; dogAtk: number } {
  const bonuses = { startTreats: 0, dogHp: 0, dogAtk: 0 };
  for (const milestone of RANK_MILESTONES) {
    if (milestone.rank > rank) break;
    if (milestone.kind !== 'bones') bonuses[milestone.kind] += milestone.amount;
  }
  return bonuses;
}

/** Knochenpakete der Meilensteine über `paidUpTo` bis einschließlich `rank`. */
export function rankBonePacks(paidUpTo: number, rank: number): RankMilestone[] {
  return RANK_MILESTONES.filter((milestone) => milestone.kind === 'bones' && milestone.rank > paidUpTo && milestone.rank <= rank);
}

/** Nächster noch nicht erreichter Meilenstein, oder null am Maximum. */
export function nextRankMilestone(rank: number): RankMilestone | null {
  return RANK_MILESTONES.find((milestone) => milestone.rank > rank) ?? null;
}

// ---------------------------------------------------------------- XP-Opferschrein

/** Die drei Opfer-Stufen am Glücks-Altar. */
export const SHRINE_DONATIONS: ReadonlyArray<number> = [10_000, 100_000, 500_000];

export const SHRINE_MAX_LEVEL = 20;

/** Gespendete XP, die für ein Schrein-Level nötig sind: 10.000 × (1 + 2 + … + Level). */
export function shrineXpForLevel(level: number): number {
  return (10_000 * level * (level + 1)) / 2;
}

/** Schrein-Level zu einer gespendeten XP-Summe (0 bis SHRINE_MAX_LEVEL). */
export function shrineLevelFor(donatedXp: number): number {
  let level = 0;
  while (level < SHRINE_MAX_LEVEL && donatedXp >= shrineXpForLevel(level + 1)) level++;
  return level;
}

/** Zusätzliche Chance auf Super- oder Ultra-Seltene in Kapseln: +0,5 Prozentpunkte pro Schrein-Level. */
export function shrineGachaBonus(level: number): number {
  return 0.005 * level;
}

/** Zusätzliche Chance auf Bonus-Hundemarken: +2 Prozentpunkte pro Schrein-Level. */
export function shrineTagBonus(level: number): number {
  return 0.02 * level;
}
