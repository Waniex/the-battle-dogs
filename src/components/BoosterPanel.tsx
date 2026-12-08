import { BOOSTERS, BOOSTER_ORDER, boosterCost, isBoosterAvailable, type BoosterId } from '../game/boosters';

interface BoosterPanelProps {
  /** Verfügbare Goldene Knochen. */
  bones: number;
  selected: ReadonlyArray<BoosterId>;
  /** Kampagnen-Stage: nur dort kann der Schatz-Radar wirken. */
  stageBattle: boolean;
  onToggle: (id: BoosterId) => void;
}

/** Auswahl der Kampf-Booster in der Kampfvorbereitung; bezahlt wird erst beim Kampfstart. */
export function BoosterPanel({ bones, selected, stageBattle, onToggle }: BoosterPanelProps) {
  const total = boosterCost(selected);
  return (
    <section className="rounded-2xl border-4 border-stone-900 bg-white p-3 shadow-[0_5px_0_0_#1c1917]">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-black">
          Kampf-Booster <span className="text-sm font-bold text-stone-600">· gelten nur für diesen Kampf</span>
        </h2>
        <span
          className={`rounded-lg border-2 border-stone-900 px-2 py-0.5 text-sm font-black tabular-nums ${
            total > bones ? 'bg-red-200 text-red-800' : 'bg-amber-200'
          }`}
        >
          Auswahl: 🦴 {total} von {bones}
        </span>
      </div>
      <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {BOOSTER_ORDER.map((id) => {
          const booster = BOOSTERS[id];
          const active = selected.includes(id);
          const available = isBoosterAvailable(id, stageBattle);
          const affordable = active || total + booster.cost <= bones;
          const disabled = !available || !affordable;
          return (
            <li key={id}>
              <button
                type="button"
                aria-pressed={active}
                disabled={disabled}
                onClick={() => onToggle(id)}
                className={`flex h-full w-full flex-col gap-0.5 rounded-xl border-2 p-2 text-left transition ${
                  active
                    ? 'border-stone-900 bg-lime-200 shadow-[0_3px_0_0_#1c1917]'
                    : disabled
                      ? 'cursor-not-allowed border-stone-300 bg-stone-100 opacity-60'
                      : 'border-stone-400 bg-stone-50 hover:bg-white'
                }`}
              >
                <span className="flex items-center gap-1.5 text-sm font-black leading-tight">
                  <span className="text-xl">{booster.icon}</span>
                  {booster.name}
                </span>
                <span className="text-[11px] font-semibold text-stone-700">{booster.description}</span>
                <span className="mt-auto flex items-center justify-between pt-1 text-xs font-black">
                  <span className="rounded bg-stone-900 px-1.5 py-0.5 tabular-nums text-white">🦴 {booster.cost}</span>
                  {active ? (
                    <span className="text-emerald-700">✓ aktiv</span>
                  ) : !available ? (
                    <span className="text-stone-500">nur in Stages</span>
                  ) : !affordable ? (
                    <span className="text-red-700">zu wenig 🦴</span>
                  ) : (
                    <span className="text-stone-500">+ wählen</span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
