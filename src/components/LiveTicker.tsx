import { useEffect, useMemo, useState } from 'react';
import { demoTickerEvents, describeTicker, mergeTicker, timeAgo, type TickerEvent, type TickerHighlight } from '../game/ticker';
import { fetchTicker, subscribeTicker } from '../lib/ticker';

interface LiveTickerProps {
  /** true, wenn Supabase eingerichtet ist. */
  online: boolean;
  /** Eigene Meldungen, die nur lokal angezeigt werden (Offline-Modus oder fehlgeschlagener Upload). */
  localEvents: ReadonlyArray<TickerEvent>;
}

type TickerMode = 'loading' | 'live' | 'online' | 'demo';

const HIGHLIGHT_CLASS: Record<TickerHighlight, string> = {
  rainbow: 'ticker-rainbow font-black',
  gold: 'font-black text-amber-300',
  violet: 'font-black text-violet-300',
  plain: 'font-bold text-stone-100',
};

/** Sekunden Laufzeit je Meldung im Band. */
const SECONDS_PER_EVENT = 7;

/**
 * Schmaler Nachrichten-Ticker ganz oben im Hauptmenü: große Erfolge aller Online-Spieler.
 * Online lädt er die letzten 15 Meldungen und hört per Supabase Realtime auf neue; ohne Server zeigt er Demo-Meldungen.
 */
export function LiveTicker({ online, localEvents }: LiveTickerProps) {
  const [mode, setMode] = useState<TickerMode>(online ? 'loading' : 'demo');
  const [remote, setRemote] = useState<TickerEvent[]>([]);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!online) return;
    let active = true;
    let unsubscribe: (() => void) | null = null;
    fetchTicker()
      .then((events) => {
        if (!active) return;
        setRemote(events);
        setMode('online');
        unsubscribe = subscribeTicker(
          (event) => active && setRemote((current) => mergeTicker(current, [event])),
          (live) => active && setMode(live ? 'live' : 'online'),
        );
      })
      .catch(() => {
        if (active) setMode('demo');
      });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [online]);

  const demoHour = Math.floor(now.getTime() / 3_600_000);
  const events = useMemo(() => {
    const base = mode === 'demo' ? demoTickerEvents(new Date(demoHour * 3_600_000)) : remote;
    return mergeTicker(base, localEvents);
  }, [mode, remote, localEvents, demoHour]);

  const badge =
    mode === 'live'
      ? { label: 'LIVE', className: 'bg-red-600 text-white', dot: 'animate-pulse bg-white' }
      : mode === 'demo'
        ? { label: 'DEMO', className: 'bg-stone-600 text-stone-100', dot: 'bg-stone-300' }
        : { label: 'ONLINE', className: 'bg-amber-500 text-stone-900', dot: 'bg-stone-900' };

  return (
    <section
      aria-label="Live-Ticker: große Erfolge aller Spieler"
      className="relative flex w-full max-w-6xl items-center overflow-hidden rounded-xl border-2 border-amber-400 bg-gradient-to-r from-stone-950 via-stone-900 to-stone-950 shadow-[0_3px_0_0_#1c1917]"
    >
      <span
        className={`z-10 flex shrink-0 items-center gap-1.5 self-stretch px-2.5 text-[11px] font-black tracking-widest ${badge.className}`}
        title={mode === 'demo' ? 'Ohne Server: Beispiel-Meldungen' : 'Meldungen aller Online-Spieler'}
      >
        <span className={`h-2 w-2 rounded-full ${badge.dot}`} aria-hidden />
        {badge.label}
      </span>
      <div className="relative min-w-0 flex-1 overflow-hidden py-1.5">
        {mode === 'loading' ? (
          <span className="px-3 text-xs font-bold text-stone-300">Lade Jubel-Meldungen …</span>
        ) : events.length === 0 ? (
          <span className="px-3 text-xs font-bold text-stone-300">
            Noch keine großen Erfolge diese Woche. Zieh einen Ultra-Seltenen oder schaffe Welle 15 im Dojo!
          </span>
        ) : (
          <div
            className="ticker-track flex w-max"
            style={{ ['--ticker-duration' as string]: `${Math.max(20, events.length * SECONDS_PER_EVENT)}s` }}
          >
            {[0, 1].map((copy) => (
              <ul key={copy} className="flex shrink-0" aria-hidden={copy === 1}>
                {events.map((event) => {
                  const view = describeTicker(event);
                  return (
                    <li key={`${copy}-${event.id}`} className="flex items-center gap-1.5 whitespace-nowrap px-5 text-sm">
                      <span aria-hidden>{view.icon}</span>
                      <span className={HIGHLIGHT_CLASS[view.highlight]}>{view.text}</span>
                      <span className="text-[11px] font-semibold text-stone-400">{timeAgo(event.createdAt, now)}</span>
                      <span className="pl-5 text-amber-500/60" aria-hidden>
                        ✦
                      </span>
                    </li>
                  );
                })}
              </ul>
            ))}
          </div>
        )}
        <span className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-stone-950 to-transparent" aria-hidden />
        <span className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-stone-950 to-transparent" aria-hidden />
      </div>
    </section>
  );
}
