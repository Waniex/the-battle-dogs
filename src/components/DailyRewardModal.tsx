import { useEffect, useState } from 'react';
import { DAILY_BONUS_DOG, DOGS } from '../game/config';
import {
  DAILY_REWARDS,
  canClaimDaily,
  nextDailyDay,
  stampedDays,
  type DailyClaim,
  type DailyReward,
} from '../game/daily';
import type { Progress } from '../game/progress';
import { UnitIcon } from './UnitIcon';

interface DailyRewardModalProps {
  progress: Progress;
  /** Heutiges Datum als YYYY-MM-DD. */
  today: string;
  /** Holt den heutigen Stempel ab; null, wenn das nicht (mehr) geht. */
  onClaim: () => DailyClaim | null;
  onClose: () => void;
}

function rewardLabel(reward: DailyReward): string {
  const parts: string[] = [];
  if (reward.xp > 0) parts.push(`+${reward.xp.toLocaleString('de-DE')} XP`);
  if (reward.bones > 0) parts.push(`+${reward.bones.toLocaleString('de-DE')} 🦴`);
  return parts.join(' · ');
}

/** 7-Tage-Stempelkarte mit Abhol-Knopf; nach dem Abholen zeigt sie, was es gab. */
export function DailyRewardModal({ progress, today, onClaim, onClose }: DailyRewardModalProps) {
  const [claim, setClaim] = useState<DailyClaim | null>(null);
  const claimable = canClaimDaily(progress, today);
  const stamped = stampedDays(progress, today);
  const nextDay = nextDailyDay(progress);
  const bonusDogOwned = progress.owned.includes(DAILY_BONUS_DOG);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleClaim = () => {
    const result = onClaim();
    if (result) setClaim(result);
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="daily-title"
    >
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="w-full max-w-2xl rounded-3xl border-4 border-stone-900 bg-amber-50 p-4 text-stone-900 shadow-[0_6px_0_0_#1c1917] sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="daily-title" className="text-2xl font-black sm:text-3xl">
                🎁 Tägliche Belohnung
              </h2>
              <p className="text-sm font-semibold text-stone-600">
                Jeden Tag ein Stempel. Verpasste Tage verfallen nicht, die Karte geht einfach weiter.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Schließen"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border-4 border-stone-900 bg-white text-lg font-black shadow-[0_3px_0_0_#1c1917] active:translate-y-0.5 active:shadow-none"
            >
              ✕
            </button>
          </div>

          {/* Stempelkarte */}
          <ol className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-7">
            {DAILY_REWARDS.map((reward) => {
              const done = reward.day <= (claim ? claim.reward.day : stamped);
              const justStamped = claim?.reward.day === reward.day;
              const isNext = !claim && claimable && reward.day === nextDay;
              const grand = reward.day === 7;
              return (
                <li
                  key={reward.day}
                  className={`relative flex flex-col items-center gap-1 rounded-2xl border-4 p-2 text-center ${
                    grand ? 'col-span-4 sm:col-span-1' : ''
                  } ${isNext ? 'border-orange-500 bg-yellow-100 shadow-[0_0_0_3px_#fdba74]' : 'border-stone-900 bg-white'} ${
                    done ? 'bg-emerald-50' : ''
                  }`}
                >
                  <span className="text-xs font-black uppercase text-stone-500">Tag {reward.day}</span>
                  {grand ? (
                    <UnitIcon kind={DAILY_BONUS_DOG} className="h-12 w-14" />
                  ) : (
                    <span className="text-2xl" aria-hidden="true">
                      {reward.xp > 0 ? '⭐' : '🦴'}
                    </span>
                  )}
                  <span className="text-xs font-black leading-tight">{rewardLabel(reward)}</span>
                  {grand && !bonusDogOwned && (
                    <span className="text-[10px] font-black leading-tight text-orange-600">
                      + {DOGS[DAILY_BONUS_DOG].name}
                    </span>
                  )}
                  {done && (
                    <span
                      className={`absolute inset-0 grid place-items-center rounded-xl bg-emerald-500/15 ${
                        justStamped ? 'animate-[stamp_0.35s_ease-out]' : ''
                      }`}
                      aria-label="gestempelt"
                    >
                      <span className="rotate-[-14deg] rounded-full border-4 border-emerald-600 bg-white/80 px-2 text-lg font-black text-emerald-700">
                        🐾
                      </span>
                    </span>
                  )}
                </li>
              );
            })}
          </ol>

          {/* Abholen oder Ergebnis */}
          <div className="mt-5 flex flex-col items-center gap-3 text-center">
            {claim ? (
              <>
                <div className="rounded-2xl border-4 border-stone-900 bg-yellow-300 px-5 py-2 text-xl font-black shadow-[0_4px_0_0_#1c1917]">
                  Tag {claim.reward.day}: {rewardLabel(claim.reward)}
                </div>
                {claim.unlockedDog && (
                  <div className="flex items-center gap-3 rounded-2xl border-4 border-stone-900 bg-white px-4 py-2 shadow-[0_4px_0_0_#1c1917]">
                    <UnitIcon kind={claim.unlockedDog} className="h-14 w-16" />
                    <div className="text-left">
                      <div className="text-xs font-black uppercase text-orange-600">Exklusiver Bonus-Hund</div>
                      <div className="text-lg font-black">{DOGS[claim.unlockedDog].name} ist eingezogen!</div>
                    </div>
                  </div>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-2xl border-4 border-stone-900 bg-white px-6 py-3 text-lg font-black shadow-[0_5px_0_0_#1c1917] active:translate-y-1 active:shadow-none"
                >
                  Weiter
                </button>
              </>
            ) : claimable ? (
              <button
                type="button"
                onClick={handleClaim}
                className="animate-pulse rounded-2xl border-4 border-stone-900 bg-yellow-300 px-8 py-3 text-xl font-black shadow-[0_5px_0_0_#1c1917] hover:bg-yellow-200 active:translate-y-1 active:shadow-none"
              >
                Tag {nextDay} abholen: {rewardLabel(DAILY_REWARDS[nextDay - 1])}
              </button>
            ) : (
              <p className="rounded-2xl border-4 border-stone-900 bg-white px-5 py-3 font-black shadow-[0_4px_0_0_#1c1917]">
                Heute schon abgeholt. Morgen wartet Tag {nextDay}: {rewardLabel(DAILY_REWARDS[nextDay - 1])}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
