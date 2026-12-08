import { DAILY_BONUS_DOG } from './config';
import type { Progress } from './progress';
import type { DogId } from './types';

/**
 * 7-Tage-Stempelkarte: einmal pro Kalendertag eine Belohnung.
 * Ein verpasster Tag setzt nichts zurück, der nächste Stempel rückt einfach um eins vor;
 * nach Tag 7 beginnt die Karte wieder bei Tag 1. Reine Logik ohne DOM.
 */

export const DAILY_DAYS = 7;

export interface DailyReward {
  day: number;
  xp: number;
  bones: number;
  /** Nur Tag 7: Bonus-Hund, sofern er noch nicht im Zwinger ist. */
  bonusDog: boolean;
}

export const DAILY_REWARDS: ReadonlyArray<DailyReward> = [
  { day: 1, xp: 500, bones: 0, bonusDog: false },
  { day: 2, xp: 0, bones: 150, bonusDog: false },
  { day: 3, xp: 1200, bones: 0, bonusDog: false },
  { day: 4, xp: 0, bones: 300, bonusDog: false },
  { day: 5, xp: 2500, bones: 0, bonusDog: false },
  { day: 6, xp: 0, bones: 500, bonusDog: false },
  { day: 7, xp: 0, bones: 1500, bonusDog: true },
];

/** Ergebnis einer Abholung für die Anzeige. */
export interface DailyClaim {
  reward: DailyReward;
  /** Hund, der mit diesem Stempel neu in den Zwinger kam. */
  unlockedDog: DogId | null;
}

/** Lokales Kalenderdatum als YYYY-MM-DD (nicht UTC, damit der Tag um Mitternacht vor Ort wechselt). */
export function localDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidDateString(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/** Heute schon abgeholt? Sonst steht ein Stempel bereit. */
export function canClaimDaily(progress: Progress, today: string): boolean {
  return progress.lastClaimDate !== today;
}

/** Tag (1 bis 7), dessen Stempel als Nächstes vergeben wird. */
export function nextDailyDay(progress: Progress): number {
  return (progress.dailyStep % DAILY_DAYS) + 1;
}

/**
 * Wie viele Felder der Karte gerade gestempelt angezeigt werden: nach einem vollen Durchgang
 * ist die Karte bis zur nächsten Abholung noch voll, danach beginnt eine neue Karte.
 */
export function stampedDays(progress: Progress, today: string): number {
  if (progress.dailyStep >= DAILY_DAYS && canClaimDaily(progress, today)) return 0;
  return progress.dailyStep;
}

/** Holt den heutigen Stempel ab; null, wenn heute schon abgeholt wurde. */
export function claimDaily(progress: Progress, today: string): { progress: Progress; claim: DailyClaim } | null {
  if (!canClaimDaily(progress, today)) return null;
  const day = nextDailyDay(progress);
  const reward = DAILY_REWARDS[day - 1];
  const unlockedDog = reward.bonusDog && !progress.owned.includes(DAILY_BONUS_DOG) ? DAILY_BONUS_DOG : null;
  return {
    progress: {
      ...progress,
      xp: progress.xp + reward.xp,
      bones: progress.bones + reward.bones,
      owned: unlockedDog ? [...progress.owned, unlockedDog] : progress.owned,
      lastClaimDate: today,
      dailyStep: day,
    },
    claim: { reward, unlockedDog },
  };
}
