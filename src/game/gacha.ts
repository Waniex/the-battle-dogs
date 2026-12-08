import { DOGS, DOG_ORDER } from './config';
import { shrineGachaBonus, shrineLevelFor } from './economy';
import type { Progress } from './progress';
import type { BannerDogId, DogId, Rarity } from './types';

/** Hundehütten-Kapseln: Kosten, Mengen und Ziehungs-Chancen. Reine Logik ohne DOM. */
export const GACHA = {
  singleCost: 150,
  multiCost: 1500,
  /** 10 + 1 Kapseln. */
  multiCount: 11,
  rates: { rare: 0.7, super: 0.25, ultra: 0.05 },
  /** Legend Selten: nur im Banner mit Legend-Hauptpreisen, geht von Selten ab. */
  legendRate: 0.005,
  /** Anteil der Ziehungen einer Seltenheit, der auf die Fokus-Hunde des Banners fällt. */
  featuredShare: 0.5,
  /** Fokus-Anteil im Banner des Tages. */
  dailyFeaturedShare: 0.75,
} as const;

/** Seltenheiten, die in Kapseln vorkommen; Start-, Exklusiv- und Verrückte Hunde gibt es dort nicht. */
export type CapsuleRarity = Exclude<Rarity, 'starter' | 'exclusive' | 'crazed'>;

/** Von häufig nach selten. */
export const CAPSULE_RARITIES: ReadonlyArray<CapsuleRarity> = ['rare', 'super', 'ultra', 'legend'];

export const RARITY_INFO: Record<CapsuleRarity, { label: string; color: string }> = {
  rare: { label: 'Selten', color: '#339af0' },
  super: { label: 'Super Selten', color: '#fcc419' },
  ultra: { label: 'Ultra Selten', color: '#f06595' },
  legend: { label: 'Legend Selten', color: '#66d9e8' },
};

// ---------------------------------------------------------------- Banner

export type BannerId = 'elemental' | 'primeval' | 'cyber';

export const BANNER_ORDER: ReadonlyArray<BannerId> = ['elemental', 'primeval', 'cyber'];

export interface BannerDef {
  id: BannerId;
  name: string;
  icon: string;
  /** Kurzer Fokus-Text unter dem Namen. */
  focus: string;
  /** Verlauf des Banner-Hintergrunds (oben, unten). */
  colors: [string, string];
  /** Banner-Hunde, die es nur in diesem Banner gibt; sie bekommen die Fokus-Chance. */
  featured: ReadonlyArray<BannerDogId>;
}

export const BANNERS: Record<BannerId, BannerDef> = {
  elemental: {
    id: 'elemental',
    name: 'Elementar-Wächter',
    icon: '⚡',
    focus: 'Konter gegen Fliegend und Gepanzert',
    colors: ['#4dabf7', '#1864ab'],
    featured: ['donnerterrier', 'felsdogge', 'sturmspitz'],
  },
  primeval: {
    id: 'primeval',
    name: 'Urzeit-Bestien',
    icon: '🦖',
    focus: 'Roher Flächenschaden und Boss-Killer',
    colors: ['#ff922b', '#862e9c'],
    featured: ['saebelzahn', 'mammut', 'raptor', 'trex'],
  },
  cyber: {
    id: 'cyber',
    name: 'Cyber- & Götter-Rudel',
    icon: '🌌',
    focus: 'Mit den Legend-Seltenen Anubis und Fenrir',
    colors: ['#3bc9db', '#5f3dc4'],
    featured: ['cyberpinscher', 'anubis', 'fenrir'],
  },
};

/** Alle Banner-Hunde; sie kommen nur in ihrem eigenen Banner vor. */
const BANNER_DOGS: ReadonlyArray<DogId> = BANNER_ORDER.flatMap((id) => BANNERS[id].featured);

export function isBannerId(value: unknown): value is BannerId {
  return typeof value === 'string' && (BANNER_ORDER as ReadonlyArray<string>).includes(value);
}

/** Banner, in dem ein Banner-Hund vorkommt; null für die allgemeinen Kapsel-Hunde. */
export function bannerOfDog(id: DogId): BannerId | null {
  return BANNER_ORDER.find((banner) => (BANNERS[banner].featured as ReadonlyArray<DogId>).includes(id)) ?? null;
}

/** Ob ein Banner Legend-Seltene enthält. */
export function bannerHasLegend(banner: BannerId): boolean {
  return BANNERS[banner].featured.some((id) => DOGS[id].rarity === 'legend');
}

/** Banner des Tages: wechselt alle 24 Stunden um Mitternacht (Ortszeit) reihum. */
export function bannerOfDay(date: Date): BannerId {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  return BANNER_ORDER[((day % BANNER_ORDER.length) + BANNER_ORDER.length) % BANNER_ORDER.length];
}

/** Millisekunden bis zum nächsten Banner-Wechsel. */
export function msUntilBannerChange(date: Date): number {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
  return next.getTime() - date.getTime();
}

// ---------------------------------------------------------------- Ziehen

export interface PullResult {
  id: DogId;
  rarity: CapsuleRarity;
  /** true, wenn der Hund mit dieser Kapsel neu freigeschaltet wurde. */
  isNew: boolean;
  /** true, wenn der Hund ein Fokus-Hund des gezogenen Banners ist. */
  featured: boolean;
}

/** Allgemeine Kapsel-Hunde einer Seltenheit (ohne Banner-Hunde). */
export function capsulePool(rarity: CapsuleRarity): DogId[] {
  return DOG_ORDER.filter((id) => DOGS[id].rarity === rarity && !BANNER_DOGS.includes(id));
}

/** Fokus-Hunde eines Banners mit dieser Seltenheit. */
export function featuredPool(banner: BannerId, rarity: CapsuleRarity): DogId[] {
  return BANNERS[banner].featured.filter((id) => DOGS[id].rarity === rarity);
}

/** Alle Hunde, die in einem Banner gezogen werden können, nach Seltenheit. */
export function bannerPool(banner: BannerId, rarity: CapsuleRarity): DogId[] {
  return [...featuredPool(banner, rarity), ...capsulePool(rarity)];
}

export type GachaRates = Record<CapsuleRarity, number>;

/**
 * Ziehungs-Chancen eines Banners. Jedes Level des XP-Opferschreins verschiebt 0,5 Prozentpunkte
 * von Selten zu Super und Ultra Selten (4 : 1); Legend Selten gibt es nur in Bannern mit Legend-Hunden.
 */
export function gachaRates(shrineLevel = 0, banner: BannerId | null = null): GachaRates {
  const bonus = shrineGachaBonus(shrineLevel);
  const legend = banner !== null && bannerHasLegend(banner) ? GACHA.legendRate : 0;
  return {
    rare: GACHA.rates.rare - bonus - legend,
    super: GACHA.rates.super + bonus * 0.8,
    ultra: GACHA.rates.ultra + bonus * 0.2,
    legend,
  };
}

function rollRarity(random: () => number, atLeastSuper: boolean, rates: GachaRates): CapsuleRarity {
  const roll = random();
  if (roll < rates.legend) return 'legend';
  if (roll < rates.legend + rates.ultra) return 'ultra';
  if (atLeastSuper) return 'super';
  return roll < rates.legend + rates.ultra + rates.super ? 'super' : 'rare';
}

function pick(pool: ReadonlyArray<DogId>, random: () => number): DogId {
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
}

function rollDog(
  random: () => number,
  atLeastSuper: boolean,
  rates: GachaRates,
  banner: BannerId | null,
  featuredShare: number,
): DogId {
  const rarity = rollRarity(random, atLeastSuper, rates);
  const general = capsulePool(rarity);
  const featured = banner ? featuredPool(banner, rarity) : [];
  if (featured.length === 0) return pick(general, random);
  if (general.length === 0) return pick(featured, random);
  return random() < featuredShare ? pick(featured, random) : pick(general, random);
}

export interface RollOptions {
  rates?: GachaRates;
  banner?: BannerId | null;
  featuredShare?: number;
}

/**
 * Würfelt die Hunde einer Ziehung aus.
 * Bei der 10+1-Ziehung ist mindestens eine Kapsel Super Selten oder besser:
 * Fällt bis zur letzten Kapsel keine, wird die letzte entsprechend gezogen.
 */
export function rollCapsules(kind: 'single' | 'multi', random: () => number, options: RollOptions = {}): DogId[] {
  const banner = options.banner ?? null;
  const rates = options.rates ?? gachaRates(0, banner);
  const share = options.featuredShare ?? GACHA.featuredShare;
  if (kind === 'single') return [rollDog(random, false, rates, banner, share)];
  const dogs: DogId[] = [];
  for (let i = 0; i < GACHA.multiCount; i++) {
    const isLast = i === GACHA.multiCount - 1;
    const needsGuarantee = isLast && !dogs.some((id) => DOGS[id].rarity !== 'rare');
    dogs.push(rollDog(random, needsGuarantee, rates, banner, share));
  }
  return dogs;
}

/** Fokus-Anteil eines Banners: Im Banner des Tages ist die Fokus-Chance erhöht. */
export function bannerFeaturedShare(banner: BannerId, now: Date): number {
  return bannerOfDay(now) === banner ? GACHA.dailyFeaturedShare : GACHA.featuredShare;
}

/**
 * Bezahlt und zieht Kapseln aus einem Banner. Neue Hunde werden freigeschaltet,
 * Duplikate landen als einlösbare Ersatz-Kapseln im Fortschritt.
 * Liefert null, wenn die Goldenen Knochen nicht reichen.
 */
export function pullCapsules(
  progress: Progress,
  kind: 'single' | 'multi',
  random: () => number,
  banner: BannerId,
  now: Date,
): { progress: Progress; results: PullResult[] } | null {
  const cost = kind === 'single' ? GACHA.singleCost : GACHA.multiCost;
  if (progress.bones < cost) return null;

  const owned = [...progress.owned];
  const spares = { ...progress.spares };
  const rates = gachaRates(shrineLevelFor(progress.shrineXp), banner);
  const featured = BANNERS[banner].featured as ReadonlyArray<DogId>;
  const dogs = rollCapsules(kind, random, { rates, banner, featuredShare: bannerFeaturedShare(banner, now) });
  const results: PullResult[] = dogs.map((id) => {
    const isNew = !owned.includes(id);
    if (isNew) owned.push(id);
    else spares[id] += 1;
    return { id, rarity: DOGS[id].rarity as CapsuleRarity, isNew, featured: featured.includes(id) };
  });

  return { progress: { ...progress, bones: progress.bones - cost, owned, spares }, results };
}
