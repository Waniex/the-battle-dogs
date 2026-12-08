import { DOG_TAG_INFO, DOG_TAG_ORDER, ENEMIES, getDogDef } from '../game/config';
import type { Progress } from '../game/progress';
import {
  DOJO_BOOST_FACTOR,
  EVENT_INFO,
  TIER_NAMES,
  WEEKDAY_EVENTS,
  WEEKDAY_NAMES,
  WEEK_ORDER,
  crazedDogOfWeek,
  eventStagesFor,
  type EventStageDef,
  type Weekday,
} from '../data/events';
import { stageBosses, stageEnemies } from '../data/stages';
import type { DogTagKind } from '../game/types';
import { BigButton } from './GameScreen';
import { UnitIcon } from './UnitIcon';

interface EventCalendarProps {
  progress: Progress;
  /** Tatsächliches Datum; bestimmt den Rudel-Boss der Woche. */
  now: Date;
  /** Wochentag, dessen Event gerade gilt (echt oder simuliert). */
  weekday: Weekday;
  /** Simulierter Wochentag oder null, wenn der echte Kalender gilt. */
  simulated: Weekday | null;
  onSimulate: (day: Weekday | null) => void;
  onPrepare: (event: EventStageDef) => void;
  onOpenDojo: () => void;
  onBack: () => void;
}

function Paws({ count }: { count: number }) {
  return (
    <span className="text-xs tracking-tight" aria-label={`Schwierigkeit ${count} von 5`}>
      {'🐾'.repeat(count)}
      <span className="opacity-25">{'🐾'.repeat(5 - count)}</span>
    </span>
  );
}

function TagChips({ tags, bonus }: { tags: Partial<Record<DogTagKind, number>>; bonus?: EventStageDef['bonusTag'] }) {
  const kinds = DOG_TAG_ORDER.filter((kind) => (tags[kind] ?? 0) > 0);
  if (kinds.length === 0 && !bonus) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {kinds.map((kind) => (
        <span
          key={kind}
          className="rounded border-2 bg-white px-1 text-xs font-black tabular-nums"
          style={{ borderColor: DOG_TAG_INFO[kind].color, color: DOG_TAG_INFO[kind].color }}
        >
          🏷️ {tags[kind]}× {DOG_TAG_INFO[kind].name.replace('-Marke', '')}
        </span>
      ))}
      {bonus && (
        <span
          className="rounded border-2 border-dashed bg-white px-1 text-xs font-black tabular-nums"
          style={{ borderColor: DOG_TAG_INFO[bonus.kind].color, color: DOG_TAG_INFO[bonus.kind].color }}
        >
          {Math.round(bonus.chance * 100)} %: +1 {DOG_TAG_INFO[bonus.kind].name.replace('-Marke', '')}
        </span>
      )}
    </span>
  );
}

/** Karte eines Event-Kampfes mit Schauplatz, Gegnern, Belohnung und Start-Knopf. */
function EventCard({ event, progress, onPrepare }: { event: EventStageDef; progress: Progress; onPrepare: () => void }) {
  const bosses = stageBosses(event);
  const enemies = stageEnemies(event).filter((kind) => !bosses.includes(kind));
  const crazedOwned = event.crazedDog ? progress.crazedDogs.includes(event.crazedDog) : false;
  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border-4 border-stone-900 bg-white shadow-[0_5px_0_0_#1c1917]">
      <div
        className="flex items-end justify-between gap-2 px-3 py-2"
        style={{ background: `linear-gradient(${event.theme.skyTop}, ${event.theme.skyBottom} 75%, ${event.theme.grass} 75%)` }}
      >
        <div>
          {event.kind !== 'crazedBoss' && (
            <span className="rounded bg-stone-900 px-2 py-0.5 text-xs font-black text-white">
              Stufe {event.tier} · {TIER_NAMES[event.tier]}
            </span>
          )}
          <h3
            className="mt-1 text-lg font-black leading-tight text-white"
            style={{ textShadow: '0 2px 0 #1c1917, 0 0 6px #1c1917' }}
          >
            {event.name}
          </h3>
        </div>
        {bosses.map((kind) => (
          <UnitIcon key={kind} kind={kind} className="h-20 w-auto shrink-0 drop-shadow-[0_0_8px_rgba(190,75,219,0.9)]" />
        ))}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <p className="text-sm font-semibold text-stone-600">{event.subtitle}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Paws count={event.difficulty} />
          {enemies.map((kind) => (
            <span key={kind} title={ENEMIES[kind].name}>
              <UnitIcon kind={kind} className="h-7 w-auto" />
            </span>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm font-black tabular-nums">
          <span className="rounded-lg border-2 border-stone-900 bg-yellow-200 px-2">⭐ {event.xpReward} XP</span>
          <span className="rounded-lg border-2 border-stone-900 bg-amber-200 px-2">🦴 {event.boneReward}</span>
          <TagChips tags={event.tagDrops} bonus={event.bonusTag} />
        </div>
        {event.crazedDog && (
          <div
            className={`flex items-center gap-3 rounded-xl border-2 px-2 py-1 ${
              crazedOwned ? 'border-emerald-600 bg-emerald-50' : 'border-violet-700 bg-violet-50'
            }`}
          >
            <UnitIcon kind={event.crazedDog} className="h-12 w-auto shrink-0" />
            <div className="text-xs font-bold">
              <div className="text-sm font-black">
                {getDogDef(event.crazedDog, 'normal').name}
                {crazedOwned ? ' · freigeschaltet ✓' : ' · Belohnung für den ersten Sieg'}
              </div>
              <div className="text-stone-600">
                🦴 {getDogDef(event.crazedDog, 'normal').cost} · {getDogDef(event.crazedDog, 'normal').role}: extrem schnell
                mit sehr hoher Angriffsrate.
              </div>
            </div>
          </div>
        )}
        <div className="mt-auto pt-1">
          <BigButton onClick={onPrepare}>Vorbereiten</BigButton>
        </div>
      </div>
    </article>
  );
}

/** Event-Kalender: Wochenplan, heutiges Event mit seinen Kämpfen und der Test-Schalter für den Wochentag. */
export function EventCalendar({
  progress,
  now,
  weekday,
  simulated,
  onSimulate,
  onPrepare,
  onOpenDojo,
  onBack,
}: EventCalendarProps) {
  const kind = WEEKDAY_EVENTS[weekday];
  const info = EVENT_INFO[kind];
  const events = eventStagesFor(weekday, now);
  const weekBoss = crazedDogOfWeek(now);
  const realDay = now.getDay() as Weekday;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-4 p-4 text-stone-900">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black">📅 Event-Kalender</h1>
          <p className="text-sm font-semibold text-stone-600">
            Jeden Tag ein anderes Event. Heute ist {WEEKDAY_NAMES[weekday]}
            {simulated !== null && ' (simuliert)'}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-sm font-black tabular-nums">
          <span className="rounded-xl border-4 border-stone-900 bg-yellow-300 px-3 py-1 shadow-[0_3px_0_0_#1c1917]">
            ⭐ {progress.xp}
          </span>
          <span className="rounded-xl border-4 border-stone-900 bg-amber-300 px-3 py-1 shadow-[0_3px_0_0_#1c1917]">
            🦴 {progress.bones}
          </span>
          {DOG_TAG_ORDER.map((tag) => (
            <span
              key={tag}
              title={DOG_TAG_INFO[tag].name}
              className="rounded-xl border-4 bg-white px-2 py-1 shadow-[0_3px_0_0_#1c1917]"
              style={{ borderColor: DOG_TAG_INFO[tag].color }}
            >
              🏷️ {progress.dogTags[tag]}
            </span>
          ))}
        </div>
      </header>

      {/* Wochenplan Montag bis Sonntag */}
      <section className="grid grid-cols-7 gap-1.5">
        {WEEK_ORDER.map((day) => {
          const dayInfo = EVENT_INFO[WEEKDAY_EVENTS[day]];
          const active = day === weekday;
          return (
            <button
              key={day}
              type="button"
              disabled={simulated === null}
              onClick={() => onSimulate(day)}
              title={simulated === null ? dayInfo.summary : `${WEEKDAY_NAMES[day]} simulieren`}
              className={`flex flex-col items-center gap-0.5 rounded-xl border-4 px-1 py-2 text-center transition ${
                active
                  ? 'border-stone-900 text-white shadow-[0_4px_0_0_#1c1917]'
                  : 'border-stone-300 bg-white text-stone-700'
              } ${simulated !== null && !active ? 'hover:border-stone-900' : ''} disabled:cursor-default`}
              style={active ? { backgroundColor: dayInfo.color } : undefined}
            >
              <span className="text-[11px] font-black uppercase">{WEEKDAY_NAMES[day].slice(0, 2)}</span>
              <span className="text-2xl" aria-hidden>
                {dayInfo.icon}
              </span>
              <span className="hidden text-[11px] font-bold leading-tight sm:block">{dayInfo.name}</span>
            </button>
          );
        })}
      </section>

      {/* Test-Schalter */}
      <section className="flex flex-wrap items-center gap-3 rounded-2xl border-4 border-dashed border-stone-400 bg-white px-3 py-2">
        <label className="flex cursor-pointer items-center gap-2 text-sm font-black">
          <input
            type="checkbox"
            className="h-5 w-5 accent-violet-600"
            checked={simulated !== null}
            onChange={(event) => onSimulate(event.target.checked ? realDay : null)}
          />
          Wochentag simulieren (Test)
        </label>
        <span className="text-xs font-semibold text-stone-500">
          {simulated === null
            ? `Es gilt der echte Kalender (${WEEKDAY_NAMES[realDay]}).`
            : 'Tippe oben auf einen Tag, um sein Event auszuprobieren. Gilt bis zum Neuladen der Seite.'}
        </span>
      </section>

      {/* Heutiges Event */}
      <section
        className="rounded-2xl border-4 border-stone-900 px-4 py-3 text-white shadow-[0_5px_0_0_#1c1917]"
        style={{ backgroundColor: info.color }}
      >
        <h2 className="text-2xl font-black" style={{ textShadow: '0 2px 0 #1c1917' }}>
          {info.icon} {info.name}
        </h2>
        <p className="text-sm font-bold" style={{ textShadow: '0 1px 0 #1c1917' }}>
          {info.summary}
        </p>
      </section>

      {kind === 'dojoBoost' ? (
        <section className="flex flex-col items-center gap-3 rounded-2xl border-4 border-stone-900 bg-white p-5 text-center shadow-[0_5px_0_0_#1c1917]">
          <div className="text-5xl" aria-hidden>
            🥋🦴🦴
          </div>
          <p className="max-w-lg text-base font-semibold text-stone-700">
            Heute zahlt der Dojo-Meister doppelt: Jeder Durchgang bringt {DOJO_BOOST_FACTOR}× Goldene Knochen, auch die
            einmaligen Rang-Prämien.
          </p>
          <BigButton onClick={onOpenDojo}>Zum Dojo</BigButton>
        </section>
      ) : (
        <section className={`grid gap-4 ${events.length > 1 ? 'md:grid-cols-3' : 'mx-auto w-full max-w-md'}`}>
          {events.map((event) => (
            <EventCard key={event.id} event={event} progress={progress} onPrepare={() => onPrepare(event)} />
          ))}
        </section>
      )}

      {kind !== 'crazedBoss' && (
        <p className="text-center text-xs font-semibold text-stone-500">
          Rudel-Boss dieses Wochenende: {getDogDef(weekBoss, 'normal').name}
          {progress.crazedDogs.includes(weekBoss) ? ' (schon freigeschaltet)' : ''}.
        </p>
      )}

      <div className="flex justify-center pb-4">
        <BigButton variant="secondary" onClick={onBack}>
          Zurück
        </BigButton>
      </div>
    </main>
  );
}
