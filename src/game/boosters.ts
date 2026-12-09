/**
 * Taktische Kampf-Booster: Verbrauchs-Items, die vor einem Kampf mit Goldenen Knochen aktiviert werden
 * und genau für diesen Kampf gelten.
 */

export type BoosterId = 'treasureRadar' | 'maxBowl' | 'fortressShield' | 'sniper';

export const BOOSTER_ORDER: ReadonlyArray<BoosterId> = ['treasureRadar', 'maxBowl', 'fortressShield', 'sniper'];

export interface BoosterDef {
  name: string;
  icon: string;
  /** Preis in Goldenen Knochen. */
  cost: number;
  description: string;
  /** Wirkt nur in Kampagnen-Stages (der Schatz-Radar braucht einen Welt-Schatz). */
  stageOnly: boolean;
}

export const BOOSTERS: Record<BoosterId, BoosterDef> = {
  treasureRadar: {
    name: '100%-Schatz-Radar',
    icon: '📡',
    cost: 150,
    description: 'Ein Sieg bringt garantiert den Gold-Schatz der Stage.',
    stageOnly: true,
  },
  maxBowl: {
    name: 'Max-Napf-Start',
    icon: '🍲',
    cost: 100,
    description: 'Der Kampf beginnt mit dem Fressnapf auf Level 8.',
    stageOnly: false,
  },
  fortressShield: {
    name: 'Festungs-Schild',
    icon: '🛡️',
    cost: 50,
    description: 'Die Hundehütte startet mit +30 % Bonus-HP.',
    stageOnly: false,
  },
  sniper: {
    name: 'Scharfschützen-Hund',
    icon: '🎯',
    cost: 100,
    description: 'Schießt alle 8 Sekunden vom Hüttendach auf den stärksten Gegner und stößt ihn zurück.',
    stageOnly: false,
  },
};

/** Festungs-Schild: Faktor auf die maximalen HP der eigenen Hütte. */
export const FORTRESS_SHIELD = { hpFactor: 1.3 } as const;

/** Scharfschütze: Takt, Schaden (Grundwert plus Anteil der Max-HP des Ziels, dazu immer ein Krit). */
export const SNIPER = {
  interval: 8,
  baseDamage: 120,
  maxHpShare: 0.04,
  /** Rückstoß-Weite; Bosse und standhafte Gegner bleiben stehen. */
  knockback: 90,
} as const;

/** Gesamtpreis einer Booster-Auswahl. */
export function boosterCost(ids: ReadonlyArray<BoosterId>): number {
  return ids.reduce((sum, id) => sum + BOOSTERS[id].cost, 0);
}

/** Ob ein Booster in diesem Kampf wirken kann. */
export function isBoosterAvailable(id: BoosterId, stageBattle: boolean): boolean {
  return stageBattle || !BOOSTERS[id].stageOnly;
}

export function isBoosterId(value: unknown): value is BoosterId {
  return typeof value === 'string' && (BOOSTER_ORDER as ReadonlyArray<string>).includes(value);
}
