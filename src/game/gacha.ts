import { DOGS, DOG_ORDER } from './config';
import type { Progress } from './progress';
import type { DogId, Rarity } from './types';

/** Hundehütten-Kapseln: Kosten, Mengen und Ziehungs-Chancen. Reine Logik ohne DOM. */
export const GACHA = {
  singleCost: 150,
  multiCost: 1500,
  /** 10 + 1 Kapseln. */
  multiCount: 11,
  rates: { rare: 0.7, super: 0.25, ultra: 0.05 },
} as const;

/** Seltenheiten, die in Kapseln vorkommen; Start- und Exklusiv-Hunde gibt es dort nicht. */
export type CapsuleRarity = Exclude<Rarity, 'starter' | 'exclusive' | 'crazed'>;

export const RARITY_INFO: Record<CapsuleRarity, { label: string; color: string }> = {
  rare: { label: 'Selten', color: '#339af0' },
  super: { label: 'Super Selten', color: '#fcc419' },
  ultra: { label: 'Ultra Selten', color: '#f06595' },
};

export interface PullResult {
  id: DogId;
  rarity: CapsuleRarity;
  /** true, wenn der Hund mit dieser Kapsel neu freigeschaltet wurde. */
  isNew: boolean;
}

/** Alle Kapsel-Hunde einer Seltenheit. */
export function capsulePool(rarity: CapsuleRarity): DogId[] {
  return DOG_ORDER.filter((id) => DOGS[id].rarity === rarity);
}

function rollRarity(random: () => number, atLeastSuper: boolean): CapsuleRarity {
  const roll = random();
  if (roll < GACHA.rates.ultra) return 'ultra';
  if (atLeastSuper) return 'super';
  return roll < GACHA.rates.ultra + GACHA.rates.super ? 'super' : 'rare';
}

function rollDog(random: () => number, atLeastSuper: boolean): DogId {
  const pool = capsulePool(rollRarity(random, atLeastSuper));
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
}

/**
 * Würfelt die Hunde einer Ziehung aus.
 * Bei der 10+1-Ziehung ist mindestens eine Kapsel Super Selten oder besser:
 * Fällt bis zur letzten Kapsel keine, wird die letzte entsprechend gezogen.
 */
export function rollCapsules(kind: 'single' | 'multi', random: () => number): DogId[] {
  if (kind === 'single') return [rollDog(random, false)];
  const dogs: DogId[] = [];
  for (let i = 0; i < GACHA.multiCount; i++) {
    const isLast = i === GACHA.multiCount - 1;
    const needsGuarantee = isLast && !dogs.some((id) => DOGS[id].rarity !== 'rare');
    dogs.push(rollDog(random, needsGuarantee));
  }
  return dogs;
}

/**
 * Bezahlt und zieht Kapseln. Neue Hunde werden freigeschaltet,
 * Duplikate landen als einlösbare Ersatz-Kapseln im Fortschritt.
 * Liefert null, wenn die Goldenen Knochen nicht reichen.
 */
export function pullCapsules(
  progress: Progress,
  kind: 'single' | 'multi',
  random: () => number,
): { progress: Progress; results: PullResult[] } | null {
  const cost = kind === 'single' ? GACHA.singleCost : GACHA.multiCost;
  if (progress.bones < cost) return null;

  const owned = [...progress.owned];
  const spares = { ...progress.spares };
  const results: PullResult[] = rollCapsules(kind, random).map((id) => {
    const isNew = !owned.includes(id);
    if (isNew) owned.push(id);
    else spares[id] += 1;
    return { id, rarity: DOGS[id].rarity as CapsuleRarity, isNew };
  });

  return { progress: { ...progress, bones: progress.bones - cost, owned, spares }, results };
}
