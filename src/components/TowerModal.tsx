import type { Progress } from '../game/progress';
import { hasTowerBadge, milestoneText, pendingMilestone, towerState } from '../game/tower';
import {
  FLOOR_MODIFIERS,
  TOWER_BADGE,
  TOWER_FLOORS,
  TOWER_FLOOR_COUNT,
  TOWER_MILESTONES,
  getTowerFloor,
  towerFloorEnemies,
  type TowerFloorDef,
} from '../data/towerFloors';
import { ModalShell } from './ModalShell';
import { UnitIcon } from './UnitIcon';

const MONTH_NAMES = [
  'Januar',
  'Februar',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Dezember',
];

/** „Dezember 2026“ aus „2026-12“. */
function monthLabel(monthId: string): string {
  const [year, month] = monthId.split('-').map(Number);
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

/** Ganze Tage bis zum nächsten Monatsersten (Ortszeit), mindestens 1. */
function daysUntilReset(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return Math.max(1, Math.ceil((next.getTime() - now.getTime()) / 86_400_000));
}

/** Pfoten-Reihe für die Schwierigkeit. */
function paws(difficulty: number): string {
  return '🐾'.repeat(difficulty);
}

interface TowerModalProps {
  progress: Progress;
  now: Date;
  onStart: (floor: TowerFloorDef) => void;
  onSimulateReset: () => void;
  onClose: () => void;
}

/** Kratzbaum-Turm: 50 Etagen pro Monat, jede mit eigener Sonderregel und Meilenstein-Belohnungen. */
export function TowerModal({ progress, now, onStart, onSimulateReset, onClose }: TowerModalProps) {
  const state = towerState(progress, now);
  const floor = getTowerFloor(state.floor);
  const cleared = state.finished ? TOWER_FLOOR_COUNT : state.floor - 1;
  const milestone = state.finished ? null : pendingMilestone(progress, floor.floor, state.monthId);
  const rule = FLOOR_MODIFIERS[floor.floorModifier];
  // Turm-Ansicht von oben nach unten: Etagen 41–50 oben, 1–10 unten.
  const rows = [4, 3, 2, 1, 0].map((row) => TOWER_FLOORS.slice(row * 10, row * 10 + 10));

  return (
    <ModalShell
      titleId="tower-title"
      title={
        <span className="flex flex-wrap items-center gap-2">
          🗼 Kratzbaum-Turm
          {hasTowerBadge(progress) && (
            <span
              className="rounded-full border-2 border-stone-900 bg-amber-300 px-2 text-xs font-black"
              title={`${TOWER_BADGE.description} (${progress.towerConquests.length}× geschafft)`}
            >
              {TOWER_BADGE.icon} {TOWER_BADGE.name}
            </span>
          )}
        </span>
      }
      subtitle={`${monthLabel(state.monthId)} · Neustart auf Etage 1 in ${daysUntilReset(now)} ${daysUntilReset(now) === 1 ? 'Tag' : 'Tagen'}`}
      onClose={onClose}
    >
      <div className="flex items-center gap-2 text-sm font-black">
        <span className="shrink-0">
          Etage {cleared} / {TOWER_FLOOR_COUNT}
        </span>
        <span className="h-3 flex-1 overflow-hidden rounded-full border-2 border-stone-900 bg-stone-200">
          <span className="block h-full bg-gradient-to-r from-amber-400 to-orange-500" style={{ width: `${(cleared / TOWER_FLOOR_COUNT) * 100}%` }} />
        </span>
      </div>

      {state.finished ? (
        <section className="mt-3 rounded-2xl border-4 border-stone-900 bg-gradient-to-b from-yellow-100 to-amber-300 p-4 text-center shadow-[0_5px_0_0_#1c1917]">
          <div className="text-4xl">{TOWER_BADGE.icon}</div>
          <h3 className="text-xl font-black">Turm bezwungen!</h3>
          <p className="text-sm font-semibold">
            Alle 50 Etagen geschafft. Ab dem 1. {MONTH_NAMES[(now.getMonth() + 1) % 12]} wartet ein frischer Aufstieg.
          </p>
        </section>
      ) : (
        <section className="mt-3 rounded-2xl border-4 border-stone-900 bg-white p-3 shadow-[0_5px_0_0_#1c1917]">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-lg font-black leading-tight">{floor.name}</h3>
              <div className="text-xs font-bold text-stone-600">
                Schwierigkeit {paws(floor.difficulty)} · Sieg: ⭐ {floor.xpReward.toLocaleString('de-DE')} XP · 🦴 {floor.boneReward}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onStart(floor)}
              className="rounded-xl border-4 border-stone-900 bg-orange-400 px-4 py-2 text-base font-black shadow-[0_4px_0_0_#1c1917] transition hover:bg-orange-300 active:translate-y-1 active:shadow-none"
            >
              Etage {floor.floor} betreten ▶
            </button>
          </div>
          <div className="mt-2 flex items-start gap-2 rounded-xl border-2 border-stone-900 bg-violet-100 p-2">
            <span className="text-2xl leading-none">{rule.icon}</span>
            <span>
              <span className="block text-sm font-black">Etagen-Regel: {rule.label}</span>
              <span className="block text-xs font-semibold text-stone-700">{rule.description}</span>
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-end gap-1">
            {towerFloorEnemies(floor).map((kind) => (
              <UnitIcon key={kind} kind={kind} className="h-10 w-auto rounded-md border border-stone-300 bg-sky-50" />
            ))}
          </div>
          {milestone && (
            <div className="mt-2 rounded-xl border-2 border-stone-900 bg-yellow-100 px-2 py-1 text-xs font-black">
              🏁 Meilenstein dieser Etage: {milestoneText(milestone)}
              {milestone.note ? ` · ${milestone.note}` : ''}
            </div>
          )}
        </section>
      )}

      <h3 className="mt-4 text-sm font-black uppercase tracking-wide text-stone-600">Meilensteine im {MONTH_NAMES[now.getMonth()]}</h3>
      <ul className="mt-1 grid gap-1 sm:grid-cols-5">
        {Object.entries(TOWER_MILESTONES).map(([key, reward]) => {
          const at = Number(key);
          const paid = pendingMilestone(progress, at, state.monthId) === null;
          return (
            <li
              key={key}
              className={`rounded-xl border-2 border-stone-900 px-2 py-1 text-xs font-bold ${paid ? 'bg-emerald-100' : cleared + 1 === at ? 'bg-yellow-100' : 'bg-white'}`}
            >
              <span className="block font-black">
                {paid ? '✅' : '🏁'} Etage {at}
              </span>
              {milestoneText(reward)}
            </li>
          );
        })}
      </ul>

      <h3 className="mt-4 text-sm font-black uppercase tracking-wide text-stone-600">Der Turm</h3>
      <div className="mt-1 flex flex-col gap-1 rounded-2xl border-4 border-stone-900 bg-gradient-to-b from-indigo-900 via-violet-700 to-amber-600 p-2">
        {rows.map((row) => (
          <div key={row[0].floor} className="grid grid-cols-10 gap-1">
            {row.map((entry) => {
              const done = entry.floor <= cleared;
              const current = !state.finished && entry.floor === state.floor;
              return (
                <div
                  key={entry.floor}
                  title={`${entry.name} · ${FLOOR_MODIFIERS[entry.floorModifier].label}`}
                  className={`flex flex-col items-center rounded-md border-2 py-0.5 text-[10px] font-black leading-tight ${
                    current
                      ? 'animate-pulse border-stone-900 bg-orange-300 text-stone-900'
                      : done
                        ? 'border-emerald-900 bg-emerald-300 text-emerald-950'
                        : 'border-stone-900/40 bg-white/25 text-white'
                  }`}
                >
                  <span>{entry.floor}</span>
                  <span className="text-xs">{TOWER_MILESTONES[entry.floor] ? '🏁' : FLOOR_MODIFIERS[entry.floorModifier].icon}</span>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <details className="mt-4 rounded-xl border-2 border-dashed border-stone-400 bg-white/60 p-2 text-xs">
        <summary className="cursor-pointer font-black text-stone-600">🧪 Test-Werkzeuge</summary>
        <p className="mt-1 font-semibold text-stone-600">
          Setzt den Turm wie zu einem neuen Monat auf Etage 1 zurück. Meilensteine, die in diesem Kalendermonat schon
          ausgezahlt wurden, gibt es dabei nicht noch einmal.
        </p>
        <button
          type="button"
          onClick={onSimulateReset}
          className="mt-2 rounded-lg border-2 border-stone-900 bg-white px-2 py-1 font-black shadow-[0_2px_0_0_#1c1917] transition hover:bg-stone-100 active:translate-y-0.5 active:shadow-none"
        >
          Monats-Reset simulieren
        </button>
      </details>
    </ModalShell>
  );
}
