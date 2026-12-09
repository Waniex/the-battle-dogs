import { TRAIT_INFO } from '../game/combat';
import { ENEMIES } from '../game/config';
import { DOJO, DOJO_ARENA, DOJO_RANKS, dojoRankForScore } from '../game/dojo';
import type { Progress } from '../game/progress';
import { stageEnemies, stageTraits } from '../data/stages';
import { BigButton } from './GameScreen';
import { UnitIcon } from './UnitIcon';

function formatDate(iso: string): string {
  const date = new Date(iso);
  return iso && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' })
    : '–';
}

interface DojoPanelProps {
  progress: Progress;
  /** Knochen-Faktor des heutigen Events (1 = kein Dojo-Boost). */
  boneFactor: number;
  showLeaderboard: boolean;
  onPrepare: () => void;
  onLeaderboard: () => void;
}

/** Hundeschul-Dojo: 3-Minuten-Endlosmodus mit Rängen, Rekord und den eigenen besten Durchgängen. */
export function DojoPanel({ progress, boneFactor, showLeaderboard, onPrepare, onLeaderboard }: DojoPanelProps) {
  const dojoRank = dojoRankForScore(progress.dojoHighscore);
  return (
    <section className="flex w-full flex-col gap-3 overflow-hidden rounded-2xl border-4 border-stone-900 bg-white shadow-[0_5px_0_0_#1c1917] lg:flex-row lg:items-stretch">
      <div
        className="flex shrink-0 flex-col justify-end px-4 py-3 lg:w-56"
        style={{
          background: `linear-gradient(${DOJO_ARENA.theme.skyTop}, ${DOJO_ARENA.theme.skyBottom} 70%, ${DOJO_ARENA.theme.grass} 70%)`,
        }}
      >
        <span className="w-fit rounded bg-stone-900 px-2 py-0.5 text-xs font-black text-white">Endlosmodus</span>
        <h2 className="mt-1 text-2xl font-black leading-tight text-stone-900">🥋 Hundeschul-Dojo</h2>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-3">
        <p className="text-sm font-semibold text-stone-600">
          {DOJO.duration / 60} Minuten gegen den unzerstörbaren Meister-Kratzbaum. Jeder Schadenspunkt an Gegnern und
          Kratzbaum zählt als Punkt. Alle {DOJO.waveInterval} Sekunden, oder sobald eine Welle besiegt ist, kommt die
          nächste, jedes Mal {Math.round(DOJO.scalingPerWave * 100)} % stärker.
        </p>
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-[10px] font-black uppercase tracking-wide text-stone-500">Wellen-Rotation</span>
          {stageTraits(DOJO_ARENA).map((trait) => (
            <span
              key={trait}
              className="rounded border border-stone-900 px-1.5 text-[10px] font-black uppercase text-stone-900"
              style={{ backgroundColor: TRAIT_INFO[trait].color }}
            >
              {TRAIT_INFO[trait].label}
            </span>
          ))}
          {stageEnemies(DOJO_ARENA).map((kind) => (
            <span key={kind} title={ENEMIES[kind].name}>
              <UnitIcon kind={kind} className="h-7 w-auto" />
            </span>
          ))}
        </div>
        <ul className="flex flex-wrap gap-1.5 text-xs font-bold">
          {DOJO_RANKS.map((rank) => {
            const reached = progress.dojoHighscore >= rank.minScore;
            return (
              <li
                key={rank.id}
                className={`rounded-lg border-2 px-2 py-0.5 tabular-nums ${
                  reached ? 'border-stone-900 bg-fuchsia-200' : 'border-dashed border-stone-400 text-stone-500'
                }`}
              >
                {reached ? '✓ ' : ''}
                {rank.name} · ab {rank.minScore.toLocaleString('de-DE')}
                {rank.milestoneBones > 0 && !progress.dojoRanks.includes(rank.id) && ` · 🦴 ${rank.milestoneBones}`}
              </li>
            );
          })}
        </ul>
      </div>
      <div className="flex shrink-0 flex-col items-center justify-center gap-2 p-3 lg:w-48">
        <div className="text-center text-sm font-black tabular-nums">
          Rekord: {progress.dojoHighscore.toLocaleString('de-DE')} Punkte
          <div className="text-xs font-bold text-stone-600">{dojoRank.name}</div>
        </div>
        <BigButton onClick={onPrepare}>Dojo vorbereiten</BigButton>
        {boneFactor > 1 && (
          <span className="animate-pulse rounded-lg border-2 border-stone-900 bg-pink-400 px-2 py-0.5 text-xs font-black text-white">
            🥋 Dojo-Boost: {boneFactor}× Knochen
          </span>
        )}
        {showLeaderboard && (
          <button
            type="button"
            onClick={onLeaderboard}
            className="w-full rounded-xl border-4 border-stone-900 bg-yellow-300 px-3 py-1.5 text-sm font-black shadow-[0_3px_0_0_#1c1917] transition active:translate-y-0.5 active:shadow-none"
          >
            🏆 Globale Bestenliste
          </button>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-1 border-t-4 border-stone-900 p-3 lg:w-80 lg:border-l-4 lg:border-t-0">
        <h3 className="text-sm font-black">📜 Deine besten Durchgänge</h3>
        {progress.dojoRuns.length === 0 ? (
          <p className="text-xs font-semibold text-stone-500">Noch kein Durchgang. Der Meister wartet.</p>
        ) : (
          <ol className="flex flex-col gap-1">
            {progress.dojoRuns.map((run, index) => (
              <li
                key={`${run.date}-${index}`}
                className={`flex items-center gap-2 rounded-lg px-1.5 py-0.5 text-xs font-bold ${
                  index === 0 ? 'bg-yellow-200' : 'bg-stone-100'
                }`}
              >
                <span className="w-4 text-center font-black">{index + 1}.</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-black tabular-nums">
                    {run.score.toLocaleString('de-DE')} P
                    <span className="font-bold text-stone-600">
                      {run.wave > 0 && ` · Welle ${run.wave}`} · {formatDate(run.date)}
                    </span>
                  </span>
                  <span className="block truncate text-[10px] text-stone-600">
                    {DOJO_RANKS.find((rank) => rank.id === run.rank)?.name}
                  </span>
                </span>
                <span className="flex shrink-0">
                  {run.deck.map((id) => (
                    <UnitIcon key={id} kind={id} className="h-5 w-auto" />
                  ))}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
