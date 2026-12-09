export type NavTab = 'campaign' | 'kennel' | 'gacha' | 'modes' | 'more';

export const NAV_TABS: ReadonlyArray<{ id: NavTab; icon: string; label: string }> = [
  { id: 'campaign', icon: '🗺️', label: 'Kampagne' },
  { id: 'kennel', icon: '🐕', label: 'Zwinger' },
  { id: 'gacha', icon: '🎁', label: 'Kapseln' },
  { id: 'modes', icon: '⚔️', label: 'Modi' },
  { id: 'more', icon: '🏆', label: 'Mehr' },
];

interface BottomNavProps {
  active: NavTab;
  /** Roter Punkt: dort wartet etwas (Duplikate, Rache, Truhe, Belohnung …). */
  badges: Partial<Record<NavTab, boolean>>;
  /** Gesperrte Reiter mit kurzem Hinweis, z. B. „ab 1-5“. */
  locked: Partial<Record<NavTab, string>>;
  onSelect: (tab: NavTab) => void;
}

/** Feste Navigationsleiste am unteren Rand mit den fünf Hauptbereichen. */
export function BottomNav({ active, badges, locked, onSelect }: BottomNavProps) {
  return (
    <nav
      aria-label="Hauptbereiche"
      className="fixed inset-x-0 bottom-0 z-40 border-t-4 border-stone-900 bg-amber-50/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <ul className="mx-auto grid max-w-3xl grid-cols-5">
        {NAV_TABS.map((tab) => {
          const hint = locked[tab.id];
          const selected = tab.id === active;
          return (
            <li key={tab.id}>
              <button
                type="button"
                disabled={hint !== undefined}
                aria-current={selected ? 'page' : undefined}
                aria-label={hint ? `${tab.label}: gesperrt, ${hint}` : tab.label}
                title={hint ? `${tab.label}: ${hint}` : tab.label}
                onClick={() => onSelect(tab.id)}
                className={`relative flex w-full flex-col items-center gap-0.5 px-1 pb-1.5 pt-1.5 font-black transition short:pb-1 short:pt-1 ${
                  hint
                    ? 'cursor-not-allowed text-stone-400'
                    : selected
                      ? 'bg-orange-400 text-white'
                      : 'text-stone-800 hover:bg-amber-100'
                }`}
              >
                <span className={`text-xl leading-none short:text-lg ${hint ? 'grayscale' : ''}`} aria-hidden>
                  {hint ? '🔒' : tab.icon}
                </span>
                <span className="text-[11px] leading-tight sm:text-xs">{tab.label}</span>
                {hint && <span className="text-[9px] leading-none text-stone-500">{hint}</span>}
                {!hint && badges[tab.id] && (
                  <span
                    className="absolute right-[18%] top-1 h-3 w-3 rounded-full border-2 border-stone-900 bg-red-500"
                    aria-hidden
                  />
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
