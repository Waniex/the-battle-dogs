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

/** Krit-Chance einer Einheit; `bonus` (Quanten-Chip) wirkt nur, wenn sie überhaupt CRIT hat. */
function critChance(def: UnitDef, bonus = 0): number {
  let chance = 0;
  for (const ability of def.abilities) if (ability.type === 'CRIT') chance = Math.max(chance, ability.chance);
  return chance > 0 ? Math.min(1, chance + Math.max(0, bonus)) : 0;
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
 * `critBonus` erhöht die Krit-Chance von Einheiten, die schon CRIT haben (Quanten-Chip).
 */
export function resolveHit(
  attacker: UnitDef,
  attackDamage: number,
  target: UnitDef,
  random: () => number,
  critMultiplier: number = CRIT_MULTIPLIER,
  critBonus = 0,
): HitResult {
  const chance = critChance(attacker, critBonus);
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

/** Die Einheit nimmt keinen Schaden und ignoriert alle Effekte (Sensenmann-Kater). */
export function isUntouchable(def: UnitDef): boolean {
  return def.abilities.some((ability) => ability.type === 'UNTOUCHABLE');
}

/** Zusätzliche Reichweite der Fern-Druckwelle hinter der eigentlichen Angriffsreichweite; 0 = keine. */
export function omniReach(def: UnitDef): number {
  for (const ability of def.abilities) if (ability.type === 'OMNI_STRIKE') return Math.max(0, ability.reach);
  return 0;
}

/** Anteil der maximalen HP, den ein Treffer zusätzlich als Gift abzieht; 0 = kein Gift. */
export function toxicShare(def: UnitDef): number {
  for (const ability of def.abilities) if (ability.type === 'TOXIC') return Math.min(1, Math.max(0, ability.share));
  return 0;
}

/** Gift-Schaden eines Treffers: Anteil der maximalen HP, mindestens 1; Status-Immune bleiben verschont. */
export function toxicDamage(attacker: UnitDef, target: UnitDef, targetMaxHp: number): number {
  const share = toxicShare(attacker);
  if (share <= 0 || isStatusImmune(target) || isUntouchable(target)) return 0;
  return Math.max(1, Math.round(targetMaxHp * share));
}

/** Rückstoß-Distanz, die jeder Treffer dieser Einheit verursacht; 0 = kein Rückstoß. */
export function pushbackDistance(def: UnitDef): number {
  for (const ability of def.abilities) if (ability.type === 'PUSHBACK') return Math.max(0, ability.distance);
  return 0;
}

/** Wiederauferstehung der Einheit (Mumien-Kater) oder null. */
export function reviveAbility(def: UnitDef): { delay: number; share: number } | null {
  for (const ability of def.abilities) {
    if (ability.type === 'REVIVE') return { delay: Math.max(0, ability.delay), share: Math.min(1, Math.max(0, ability.share)) };
  }
  return null;
}

/** Heil-Aura der Einheit (Seraph-Erzengel-Kater) oder null. */
export function healAura(def: UnitDef): { interval: number; radius: number; share: number } | null {
  for (const ability of def.abilities) {
    if (ability.type === 'HEAL_AURA') {
      return { interval: Math.max(0.5, ability.interval), radius: Math.max(0, ability.radius), share: Math.min(1, Math.max(0, ability.share)) };
    }
  }
  return null;
}

/** Anteil der Max-HP, den sich die Einheit bei jedem Knockback zurückholt; 0 = keine Heilung. */
export function knockbackHealShare(def: UnitDef): number {
  for (const ability of def.abilities) if (ability.type === 'KNOCKBACK_HEAL') return Math.min(1, Math.max(0, ability.share));
  return 0;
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
      return 'Immun gegen alle Statuseffekte (Verlangsamen, Einfrieren, Rückstoß, Gift)';
    case 'OMNI_STRIKE':
      return `Fern-Druckwelle: trifft bis ${ability.reach} Einheiten hinter der Reichweite`;
    case 'TOXIC':
      return `Gift: jeder Treffer kostet zusätzlich ${Math.round(ability.share * 100)} % der maximalen HP`;
    case 'PUSHBACK':
      return 'Stößt jeden getroffenen Hund zurück';
    case 'UNTOUCHABLE':
      return 'Unbesiegbar: nimmt keinerlei Schaden';
    case 'REVIVE':
      return `Steht einmal nach ${String(ability.delay).replace('.', ',')} s mit ${Math.round(ability.share * 100)} % HP wieder auf`;
    case 'HEAL_AURA':
      return `Heilt alle ${ability.interval} s alle Verbündeten im Umkreis ${ability.radius} um ${Math.round(ability.share * 100)} % ihrer Max-HP`;
    case 'KNOCKBACK_HEAL':
      return `Heilt sich bei jedem Knockback um ${Math.round(ability.share * 100)} % der Max-HP`;
  }
}
