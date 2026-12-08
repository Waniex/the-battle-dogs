import type { Ability, HitKind, StatusEffect, Trait, UnitDef } from './types';

/** Anzeige-Daten der Attribute: Name und Kennfarbe (Marker über Gegnern, Abzeichen im Menü). */
export const TRAIT_INFO: Record<Trait, { label: string; color: string }> = {
  NORMAL: { label: 'Normal', color: '#ced4da' },
  FELINE: { label: 'Katze', color: '#ff922b' },
  ARMORED: { label: 'Gepanzert', color: '#4dabf7' },
  AIRBORNE: { label: 'Fliegend', color: '#b197fc' },
  BOSS: { label: 'Boss', color: '#fa5252' },
};

export const CRIT_MULTIPLIER = 2;
const STRONG_DAMAGE = 1.5;
const STRONG_DEFENSE = 0.5;
const MASSIVE_DAMAGE = 3;
const RESISTANT_DEFENSE = 0.25;

export interface HitResult {
  amount: number;
  kind: HitKind;
}

function sharesTrait(traits: Trait[], others: Trait[]): boolean {
  return traits.some((trait) => others.includes(trait));
}

function critChance(def: UnitDef): number {
  let chance = 0;
  for (const ability of def.abilities) if (ability.type === 'CRIT') chance = Math.max(chance, ability.chance);
  return chance;
}

/** Schadens-Multiplikator des Angreifers gegen die Attribute des Ziels. */
function offenseMultiplier(attacker: UnitDef, target: UnitDef): number {
  let multiplier = 1;
  for (const ability of attacker.abilities) {
    if (ability.type === 'MASSIVE_DAMAGE' && sharesTrait(ability.traits, target.traits)) {
      multiplier = Math.max(multiplier, MASSIVE_DAMAGE);
    } else if (ability.type === 'STRONG_AGAINST' && sharesTrait(ability.traits, target.traits)) {
      multiplier = Math.max(multiplier, STRONG_DAMAGE);
    }
  }
  return multiplier;
}

/** Schadens-Multiplikator, den das Ziel durch eigene Fähigkeiten gegen den Angreifer hat. */
function defenseMultiplier(attacker: UnitDef, target: UnitDef): number {
  let multiplier = 1;
  for (const ability of target.abilities) {
    if (ability.type === 'RESISTANT' && sharesTrait(ability.traits, attacker.traits)) {
      multiplier = Math.min(multiplier, RESISTANT_DEFENSE);
    } else if (ability.type === 'STRONG_AGAINST' && sharesTrait(ability.traits, attacker.traits)) {
      multiplier = Math.min(multiplier, STRONG_DEFENSE);
    }
  }
  return multiplier;
}

/**
 * Berechnet einen Treffer zwischen zwei Einheiten.
 * ARMORED-Ziele nehmen ohne Krit exakt 1 Schaden; ein Krit durchbricht die Panzerung.
 * `random` liefert Zahlen in [0, 1) und wird nur für den Krit-Wurf benutzt.
 */
export function resolveHit(
  attacker: UnitDef,
  attackDamage: number,
  target: UnitDef,
  random: () => number,
  critMultiplier: number = CRIT_MULTIPLIER,
): HitResult {
  const chance = critChance(attacker);
  const crit = chance > 0 && random() < chance;

  if (target.traits.includes('ARMORED') && !crit) return { amount: 1, kind: 'blocked' };

  const offense = offenseMultiplier(attacker, target);
  const defense = defenseMultiplier(attacker, target);
  const amount = Math.max(1, Math.round(attackDamage * offense * defense * (crit ? critMultiplier : 1)));

  let kind: HitKind = 'normal';
  if (crit) kind = 'crit';
  else if (offense > 1) kind = 'strong';
  else if (defense < 1) kind = 'resisted';
  return { amount, kind };
}

/** Garantierter Krit ohne Angreifer-Einheit (Knochen-Mörser): durchschlägt Panzerung immer. */
export function resolveGuaranteedCrit(damage: number, critMultiplier: number = CRIT_MULTIPLIER): HitResult {
  return { amount: Math.max(1, Math.round(damage * critMultiplier)), kind: 'crit' };
}

/** Schaden ohne Angreifer-Einheit (Schall- und Druckwellen): Panzerung gilt, Fähigkeiten nicht. */
export function resolveWaveHit(damage: number, target: UnitDef): HitResult {
  if (target.traits.includes('ARMORED')) return { amount: 1, kind: 'blocked' };
  return { amount: damage, kind: 'normal' };
}

/** Dauer der Statuseffekte in Sekunden; Bosse sind nur halb so lange betroffen. */
export const STATUS = {
  slowSeconds: 2,
  slowFactor: 0.5,
  freezeSeconds: 1.5,
  bossDurationFactor: 0.5,
} as const;

/**
 * Würfelt die Statuseffekte eines Treffers aus. Jede passende Fähigkeit wird einzeln gewürfelt.
 * Bosse und KNOCKBACK_IMMUNE-Einheiten lassen sich bremsen und einfrieren, aber nicht per Fähigkeit zurückschleudern.
 */
export function rollStatusEffects(attacker: UnitDef, target: UnitDef, random: () => number): StatusEffect[] {
  const effects: StatusEffect[] = [];
  if (isStatusImmune(target)) return effects;
  const unshakable = target.traits.includes('BOSS') || isKnockbackImmune(target);
  for (const ability of attacker.abilities) {
    if (ability.type !== 'SLOW' && ability.type !== 'FREEZE' && ability.type !== 'KNOCKBACK') continue;
    // Leere Attribut-Liste = wirkt auf jedes Ziel (z. B. Laser der Drohne gegen Hunde).
    if (ability.traits.length > 0 && !sharesTrait(ability.traits, target.traits)) continue;
    if (ability.type === 'KNOCKBACK' && unshakable) continue;
    if (random() >= ability.chance) continue;
    const effect: StatusEffect =
      ability.type === 'SLOW' ? 'slow' : ability.type === 'FREEZE' ? 'freeze' : 'knockback';
    if (!effects.includes(effect)) effects.push(effect);
  }
  return effects;
}

export function isWaveImmune(def: UnitDef): boolean {
  return def.abilities.some((ability) => ability.type === 'WAVE_IMMUNE');
}

export function isKnockbackImmune(def: UnitDef): boolean {
  return def.abilities.some((ability) => ability.type === 'KNOCKBACK_IMMUNE');
}

/** Kein Statuseffekt wirkt auf diese Einheit (Mecha-Fenrir). */
export function isStatusImmune(def: UnitDef): boolean {
  return def.abilities.some((ability) => ability.type === 'STATUS_IMMUNE');
}

/** Jeder wievielte Treffer verfehlt die Einheit; 0 = weicht nie aus. */
export function evadeEvery(def: UnitDef): number {
  for (const ability of def.abilities) if (ability.type === 'EVADE') return Math.max(2, Math.floor(ability.every));
  return 0;
}

function traitList(traits: Trait[]): string {
  return traits.length === 0 ? 'alle Ziele' : traits.map((trait) => TRAIT_INFO[trait].label).join(' & ');
}

/** Kurzer deutscher Text für Menü und Tooltips. */
export function describeAbility(ability: Ability): string {
  switch (ability.type) {
    case 'STRONG_AGAINST':
      return `Stark gegen ${traitList(ability.traits)} (1,5× Schaden, ½ Schaden erlitten)`;
    case 'MASSIVE_DAMAGE':
      return `3× Schaden gegen ${traitList(ability.traits)}`;
    case 'RESISTANT':
      return `Resistent gegen ${traitList(ability.traits)} (¼ Schaden erlitten)`;
    case 'CRIT':
      return `${Math.round(ability.chance * 100)} % Krit (2× Schaden, durchbricht Panzerung)`;
    case 'WAVE_IMMUNE':
      return 'Immun gegen Boss-Druckwellen';
    case 'SLOW':
      return `${Math.round(ability.chance * 100)} % Verlangsamen gegen ${traitList(ability.traits)} (halbes Tempo, 2 s)`;
    case 'FREEZE':
      return `${Math.round(ability.chance * 100)} % Einfrieren gegen ${traitList(ability.traits)} (1,5 s)`;
    case 'KNOCKBACK':
      return `${Math.round(ability.chance * 100)} % Rückstoß gegen ${traitList(ability.traits)}`;
    case 'EVADE':
      return `Weicht jedem ${ability.every}. Treffer aus`;
    case 'KNOCKBACK_IMMUNE':
      return 'Immun gegen Rückstoß und Schubsen';
    case 'STATUS_IMMUNE':
      return 'Immun gegen alle Statuseffekte (Verlangsamen, Einfrieren, Rückstoß)';
  }
}
