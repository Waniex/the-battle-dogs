import { prestigeBadge } from '../game/prestige';

/**
 * Prestige-Abzeichen vor einem Zwinger-Namen: P1 Bronze-Stern, P2 Silber-Stern, P3 und P4 Gold-Krone,
 * ab P5 der Kosmische Alpha-Wolf. Ohne Prestige wird nichts angezeigt.
 */
export function PrestigeBadge({ level, className = '' }: { level: number; className?: string }) {
  const badge = prestigeBadge(level);
  if (!badge) return null;
  return (
    <span
      className={`mr-1 inline-flex shrink-0 items-center gap-0.5 rounded-md border-2 border-stone-900 px-1 align-middle text-[10px] font-black leading-4 ${
        badge.tier === 'cosmic' ? 'shadow-[0_0_6px_1px_rgba(76,110,245,0.75)]' : ''
      } ${className}`}
      style={{ background: badge.background, color: badge.color }}
      title={badge.title}
      aria-label={badge.title}
    >
      <span aria-hidden>{badge.icon}</span>
      {badge.label}
    </span>
  );
}
