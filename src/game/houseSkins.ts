/**
 * Hundehütten-Skins: dauerhafte Designs für die eigene Basis, mit Goldenen Knochen gekauft.
 * Der ausgerüstete Skin wird im Canvas gezeichnet und bringt seinen passiven Bonus in jeden Kampf.
 */

export type HouseSkinId = 'classic' | 'neon' | 'palace' | 'spaceship';

export const HOUSE_SKIN_ORDER: ReadonlyArray<HouseSkinId> = ['classic', 'neon', 'palace', 'spaceship'];

export interface HouseSkinDef {
  name: string;
  icon: string;
  /** Preis in Goldenen Knochen; 0 = von Anfang an im Besitz. */
  cost: number;
  /** Kurztext des passiven Bonus; leer = kein Bonus. */
  bonus: string;
  /** Zusätzlicher Krit-Schaden der Hunde (0,05 = +5 %). */
  critDamage: number;
  /** Zusätzliche XP aus allen Kämpfen (0,1 = +10 %). */
  xp: number;
  /** Kürzere Slot-Abklingzeit aller Hunde (0,1 = −10 %). */
  cooldown: number;
}

export const HOUSE_SKINS: Record<HouseSkinId, HouseSkinDef> = {
  classic: {
    name: 'Standard-Hundehütte',
    icon: '🏠',
    cost: 0,
    bonus: '',
    critDamage: 0,
    xp: 0,
    cooldown: 0,
  },
  neon: {
    name: 'Cyber-Neon-Bunker',
    icon: '🌃',
    cost: 1000,
    bonus: '+5 % kritischer Schaden für alle Hunde',
    critDamage: 0.05,
    xp: 0,
    cooldown: 0,
  },
  palace: {
    name: 'Goldener Kaiser-Palast',
    icon: '🏯',
    cost: 2500,
    bonus: '+10 % XP aus allen Kämpfen',
    critDamage: 0,
    xp: 0.1,
    cooldown: 0,
  },
  spaceship: {
    name: 'Galaktisches Raumschiff',
    icon: '🚀',
    cost: 5000,
    bonus: '−10 % Abklingzeit für alle Einheiten',
    critDamage: 0,
    xp: 0,
    cooldown: 0.1,
  },
};

export const DEFAULT_HOUSE_SKIN: HouseSkinId = 'classic';

export function isHouseSkinId(value: unknown): value is HouseSkinId {
  return typeof value === 'string' && (HOUSE_SKIN_ORDER as ReadonlyArray<string>).includes(value);
}
