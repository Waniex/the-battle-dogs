import { DECK_SIZE, getDogDef } from './config';
import type { DogForm, DogId, Trait, UnitDef } from './types';

/**
 * Deck-Analyse für die Kampfvorbereitung: Welche Hunde kontern welche Attribute,
 * welche Attribute einer Stage deckt ein Deck ab, und welches Deck wäre empfehlenswert.
 * Reine Logik ohne DOM-Zugriff.
 */

const TRAIT_ORDER: ReadonlyArray<Trait> = ['NORMAL', 'FELINE', 'ARMORED', 'AIRBORNE', 'BOSS'];

/** Wie ein Hund gegen ein Attribut hilft, als kurzer Text für die Oberfläche. */
export interface CounterHint {
  trait: Trait;
  how: string;
  /**
   * Wie viel der Konter bringt: 3 = besiegt das Attribut zuverlässig (3× Schaden, Krit gegen Panzer),
   * 2 = deutlich besser (stark, resistent), 1 = Unterstützung (Statuseffekte, Druckwellen-Immunität).
   */
  weight: 1 | 2 | 3;
}

/**
 * Alle Attribute, gegen die ein Hund etwas Besonderes kann:
 * mehr Schaden, weniger erlittener Schaden, Krit gegen Panzerung, Statuseffekte
 * oder Immunität gegen die Druckwellen der Bosse.
 */
export function counterHints(def: UnitDef): CounterHint[] {
  const hints: CounterHint[] = [];
  // Pro Attribut zählt der stärkste Konter; sein Text steht vorn.
  const add = (trait: Trait, how: string, weight: 1 | 2 | 3) => {
    const existing = hints.find((hint) => hint.trait === trait);
    if (!existing) hints.push({ trait, how, weight });
    else if (weight > existing.weight) Object.assign(existing, { how, weight });
  };
  for (const ability of def.abilities) {
    switch (ability.type) {
      case 'MASSIVE_DAMAGE':
        for (const trait of ability.traits) add(trait, '3× Schaden', 3);
        break;
      case 'STRONG_AGAINST':
        for (const trait of ability.traits) add(trait, 'stark', 2);
        break;
      case 'CRIT':
        add('ARMORED', 'Krit bricht Panzer', 3);
        break;
      case 'RESISTANT':
        for (const trait of ability.traits) add(trait, 'resistent', 2);
        break;
      case 'SLOW':
        for (const trait of ability.traits) add(trait, 'bremst', 1);
        break;
      case 'FREEZE':
        for (const trait of ability.traits) add(trait, 'friert ein', 1);
        break;
      case 'KNOCKBACK':
        for (const trait of ability.traits) add(trait, 'Rückstoß', 1);
        break;
      case 'WAVE_IMMUNE':
        add('BOSS', 'druckwellen-immun', 1);
        break;
    }
  }
  return hints.sort((a, b) => TRAIT_ORDER.indexOf(a.trait) - TRAIT_ORDER.indexOf(b.trait));
}

export function counterTraits(def: UnitDef): Trait[] {
  return counterHints(def).map((hint) => hint.trait);
}

/** Für jedes gesuchte Attribut die Hunde des Decks, die es kontern. NORMAL gilt immer als abgedeckt. */
export function deckCoverage(
  deck: ReadonlyArray<DogId>,
  forms: Record<DogId, DogForm>,
  traits: ReadonlyArray<Trait>,
): Record<Trait, DogId[]> {
  const coverage = { NORMAL: [], FELINE: [], ARMORED: [], AIRBORNE: [], BOSS: [] } as Record<Trait, DogId[]>;
  for (const id of deck) {
    const countered = counterTraits(getDogDef(id, forms[id]));
    for (const trait of traits) if (countered.includes(trait)) coverage[trait].push(id);
  }
  return coverage;
}

/** Attribute der Stage, gegen die kein Hund im Deck einen Konter hat. Gegen Normal hilft jeder Hund. */
export function uncoveredTraits(
  deck: ReadonlyArray<DogId>,
  forms: Record<DogId, DogForm>,
  traits: ReadonlyArray<Trait>,
): Trait[] {
  const coverage = deckCoverage(deck, forms, traits);
  return traits.filter((trait) => trait !== 'NORMAL' && coverage[trait].length === 0);
}

/** Stärkster Konter des Decks gegen ein Attribut: 0 = keiner, sonst das Gewicht aus counterHints. */
export function bestCounterWeight(
  deck: ReadonlyArray<DogId>,
  forms: Record<DogId, DogForm>,
  trait: Trait,
): number {
  let best = 0;
  for (const id of deck) {
    for (const hint of counterHints(getDogDef(id, forms[id]))) if (hint.trait === trait) best = Math.max(best, hint.weight);
  }
  return best;
}

/**
 * Schlägt ein Deck für die gegebenen Attribute vor:
 * 1. der günstigste eigene Hund als Blocker,
 * 2. gierig der Hund, der den Konter-Wert des Decks am stärksten erhöht. Pro Attribut zählt der
 *    stärkste Konter (Gewicht 1 bis 3), multipliziert mit der Häufigkeit des Attributs in der Stage,
 * 3. aufgefüllt mit den Hunden, die insgesamt am meisten zu den Attributen der Stage beitragen.
 * Das Ergebnis ist nach Leckerli-Kosten sortiert, damit günstige Hunde auf den vorderen Tasten liegen.
 *
 * `importance` gewichtet die Attribute (z. B. nach Anteil der Gegner); fehlt es, zählt jedes gleich.
 */
export function suggestDeck(
  owned: ReadonlyArray<DogId>,
  forms: Record<DogId, DogForm>,
  traits: ReadonlyArray<Trait>,
  importance: Partial<Record<Trait, number>> = {},
): DogId[] {
  const cost = (id: DogId) => getDogDef(id, forms[id]).cost;
  const wanted: Trait[] = traits.filter((trait) => trait !== 'NORMAL');
  const share = (trait: Trait) => importance[trait] ?? 1;
  const deckValue = (deck: ReadonlyArray<DogId>) =>
    wanted.reduce((sum, trait) => sum + share(trait) * bestCounterWeight(deck, forms, trait), 0);
  const ownValue = (id: DogId) =>
    counterHints(getDogDef(id, forms[id]))
      .filter((hint) => wanted.includes(hint.trait))
      .reduce((sum, hint) => sum + share(hint.trait) * hint.weight, 0);

  const pool = [...owned].sort((a, b) => cost(a) - cost(b));
  if (pool.length === 0) return [];
  const deck: DogId[] = [pool[0]];

  while (deck.length < DECK_SIZE) {
    const current = deckValue(deck);
    let best: DogId | null = null;
    let bestGain = 1e-9;
    for (const id of pool) {
      if (deck.includes(id)) continue;
      const gain = deckValue([...deck, id]) - current;
      // Bei Gleichstand gewinnt der Hund mit mehr eigenem Konter-Wert, danach der günstigere (pool ist sortiert).
      if (gain > bestGain + 1e-9 || (best && Math.abs(gain - bestGain) <= 1e-9 && ownValue(id) > ownValue(best))) {
        best = id;
        bestGain = gain;
      }
    }
    if (!best) break;
    deck.push(best);
  }

  const rest = pool
    .filter((id) => !deck.includes(id))
    .sort((a, b) => ownValue(b) - ownValue(a) || cost(a) - cost(b));
  for (const id of rest) {
    if (deck.length >= DECK_SIZE) break;
    deck.push(id);
  }
  return deck.sort((a, b) => cost(a) - cost(b));
}
