import type { ArenaDef } from '../data/stages';
import type { EnemyId, Trait } from './types';

/**
 * Hundeschul-Dojo: 3-Minuten-Endlosmodus gegen den unzerstörbaren Meister-Kratzbaum.
 * Reine Regeln und Daten; die Simulation selbst läuft in der GameEngine (mode 'DOJO').
 */
export const DOJO = {
  /** Kampfdauer in Sekunden. */
  duration: 180,
  /** Spätestens nach so vielen Sekunden kommt die nächste Welle. */
  waveInterval: 25,
  /** Ist eine Welle komplett besiegt, folgt die nächste nach dieser kurzen Pause. */
  clearDelay: 1.5,
  /** Zuwachs an HP und Schaden pro Welle: 1 + (Welle - 1) * 0,25. */
  scalingPerWave: 0.25,
} as const;

/** Thema einer Dojo-Welle: ein Attribut oder ein gemischter Schwarm. */
export type DojoWaveTheme = Trait | 'MIXED';

const ROTATION: ReadonlyArray<DojoWaveTheme> = ['NORMAL', 'FELINE', 'AIRBORNE', 'ARMORED', 'BOSS', 'MIXED'];

export const DOJO_THEME_LABEL: Record<DojoWaveTheme, string> = {
  NORMAL: 'Normal',
  FELINE: 'Katze',
  AIRBORNE: 'Fliegend',
  ARMORED: 'Gepanzert',
  BOSS: 'Boss',
  MIXED: 'Gemischter Schwarm',
};

export function dojoWaveTheme(wave: number): DojoWaveTheme {
  return ROTATION[(Math.max(1, wave) - 1) % ROTATION.length];
}

/** Multiplikator für HP und Schaden der Gegner in Welle n. */
export function dojoWaveScale(wave: number): number {
  return 1 + (Math.max(1, wave) - 1) * DOJO.scalingPerWave;
}

function repeat(kind: EnemyId, count: number): EnemyId[] {
  return Array.from({ length: count }, () => kind);
}

/** Gegner der Dojo-Welle n. Mit jedem Durchlauf der Rotation wächst die Zahl leicht. */
export function composeDojoWave(wave: number): EnemyId[] {
  const round = Math.floor((Math.max(1, wave) - 1) / ROTATION.length);
  switch (dojoWaveTheme(wave)) {
    case 'NORMAL':
      return [...repeat('wollmaus', Math.min(3 + round, 6)), ...repeat('brieftraeger', Math.min(round, 2))];
    case 'FELINE':
      return repeat('strassenkater', Math.min(2 + round, 5));
    case 'AIRBORNE':
      return repeat('taube', Math.min(2 + round, 4));
    case 'ARMORED':
      return [...repeat('saugroboter', Math.min(1 + round, 3)), ...repeat('wollmaus', 2)];
    case 'BOSS':
      return [round % 2 === 0 ? 'oberkater' : 'drspritze', ...repeat('wollmaus', 2)];
    default:
      return [
        ...repeat('wollmaus', 2),
        'strassenkater',
        'taube',
        'saugroboter',
        ...repeat('brieftraeger', Math.min(1 + round, 2)),
      ];
  }
}

export const DOJO_ARENA: ArenaDef = {
  name: 'Hundeschul-Dojo',
  enemyBaseName: 'Meister-Kratzbaum',
  enemyBaseHp: 1,
  firstWaveAt: 2,
  waveInterval: DOJO.waveInterval,
  spawnGap: 0.6,
  enemyScale: 1,
  scalingPerWave: DOJO.scalingPerWave,
  boss: 'oberkater',
  bossScale: 0.3,
  theme: {
    skyTop: '#c92a2a',
    skyBottom: '#ffe8cc',
    hills: '#f4a261',
    grass: '#d9a066',
    dirt: '#a8703c',
    dirtSpots: '#8a5a2e',
    skyline: 'city',
    time: 'day',
  },
  compose: composeDojoWave,
};

// ---------------------------------------------------------------- Ränge

export type DojoRankId = 'welpe' | 'faehrte' | 'wachhund' | 'alpha';

export interface DojoRank {
  id: DojoRankId;
  name: string;
  /** Ab diesem Punktestand gilt der Rang. */
  minScore: number;
  /** Belohnung für jeden Durchgang, der mit diesem Rang endet. */
  xp: number;
  bones: number;
  /** Einmalige Knochen-Prämie, wenn der Rang zum ersten Mal erreicht wird. */
  milestoneBones: number;
}

/** Aufsteigend nach Punkten sortiert. */
export const DOJO_RANKS: ReadonlyArray<DojoRank> = [
  { id: 'welpe', name: 'Welpen-Anfänger', minScore: 0, xp: 40, bones: 0, milestoneBones: 0 },
  { id: 'faehrte', name: 'Fährtenleser', minScore: 6000, xp: 120, bones: 20, milestoneBones: 150 },
  { id: 'wachhund', name: 'Wachhund-Meister', minScore: 40000, xp: 250, bones: 40, milestoneBones: 300 },
  { id: 'alpha', name: 'Alpha-Legende', minScore: 150000, xp: 450, bones: 80, milestoneBones: 600 },
];

export function dojoRankForScore(score: number): DojoRank {
  let rank = DOJO_RANKS[0];
  for (const candidate of DOJO_RANKS) if (score >= candidate.minScore) rank = candidate;
  return rank;
}

/** Der nächsthöhere Rang, oder null beim höchsten. */
export function nextDojoRank(score: number): DojoRank | null {
  return DOJO_RANKS.find((rank) => rank.minScore > score) ?? null;
}
