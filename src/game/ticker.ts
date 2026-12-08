import { DOGS, getDogDef, isUberRarity } from './config';
import { seededRandom } from './arena';
import type { DogId } from './types';

/**
 * Globaler Live-Jubel-Ticker: Arten von Meldungen, ihr Text und die Demo-Meldungen für den Offline-Modus.
 * Dieselben Grenzen prüft die Datenbank (Tabelle global_ticker_events, supabase/social_v6.sql).
 */

export type TickerKind = 'ultra_pull' | 'true_form' | 'crazed_boss' | 'dojo_wave';

export const TICKER = {
  /** So viele Meldungen zeigt und lädt der Ticker. */
  size: 15,
  /** Ab dieser Dojo-Welle gibt es eine Meldung. */
  dojoWave: 15,
  /** Level der True Form. */
  trueFormLevel: 20,
  detailMax: 60,
} as const;

export interface TickerEvent {
  id: string;
  name: string;
  kind: TickerKind;
  detail: string;
  value: number | null;
  /** ISO-Zeitpunkt. */
  createdAt: string;
}

/** Neue Meldung, bevor sie geschrieben wird. */
export interface TickerDraft {
  kind: TickerKind;
  detail: string;
  value: number | null;
}

export function isTickerKind(value: unknown): value is TickerKind {
  return value === 'ultra_pull' || value === 'true_form' || value === 'crazed_boss' || value === 'dojo_wave';
}

/** Entfernt Zeichen, die der Server ablehnt, und kürzt auf 60 Zeichen. */
export function cleanTickerDetail(raw: string): string {
  return raw
    .replace(/[^A-Za-z0-9ÄÖÜäöüß .,:!?()+×-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, TICKER.detailMax);
}

/** Meldung für Ultra- und Legend-Seltene Hunde aus einer Ziehung; null ohne sie. */
export function ultraPullDraft(dogs: ReadonlyArray<DogId>): TickerDraft | null {
  const ultras = dogs.filter((id) => isUberRarity(DOGS[id].rarity));
  if (ultras.length === 0) return null;
  const counts = new Map<DogId, number>();
  for (const id of ultras) counts.set(id, (counts.get(id) ?? 0) + 1);
  const detail = [...counts.entries()]
    .map(([id, count]) => (count > 1 ? `${count}× ${DOGS[id].name}` : DOGS[id].name))
    .join(', ');
  return { kind: 'ultra_pull', detail: cleanTickerDetail(detail), value: ultras.length };
}

export function trueFormDraft(id: DogId, level: number): TickerDraft | null {
  if (level < TICKER.trueFormLevel) return null;
  return { kind: 'true_form', detail: cleanTickerDetail(getDogDef(id, 'true').name), value: level };
}

export function crazedBossDraft(bossName: string): TickerDraft {
  return { kind: 'crazed_boss', detail: cleanTickerDetail(bossName), value: null };
}

export function dojoWaveDraft(wave: number): TickerDraft | null {
  if (wave < TICKER.dojoWave) return null;
  return { kind: 'dojo_wave', detail: '', value: wave };
}

export type TickerHighlight = 'rainbow' | 'gold' | 'violet' | 'plain';

/** Anzeige einer Meldung: Symbol, Text und Hervorhebung. */
export function describeTicker(event: TickerEvent): { icon: string; text: string; highlight: TickerHighlight } {
  switch (event.kind) {
    case 'ultra_pull':
      return {
        icon: '🌈',
        text: `${event.name} zieht ${event.value && event.value > 1 ? 'Ultra-Seltene' : 'einen Ultra-Seltenen'}: ${event.detail}!`,
        highlight: 'rainbow',
      };
    case 'true_form':
      return { icon: '👑', text: `${event.name} schaltet die True Form ${event.detail} frei (Level ${event.value ?? 20})!`, highlight: 'gold' };
    case 'crazed_boss':
      return { icon: '💀', text: `${event.name} besiegt den Rudel-Boss ${event.detail}!`, highlight: 'violet' };
    case 'dojo_wave':
      return { icon: '🥋', text: `${event.name} erreicht Welle ${event.value ?? TICKER.dojoWave} im Dojo!`, highlight: 'plain' };
  }
}

/** Fügt Meldungen zusammen: neueste zuerst, ohne Doppelte, höchstens TICKER.size. */
export function mergeTicker(current: ReadonlyArray<TickerEvent>, incoming: ReadonlyArray<TickerEvent>): TickerEvent[] {
  const seen = new Set<string>();
  return [...incoming, ...current]
    .filter((event) => {
      if (seen.has(event.id)) return false;
      seen.add(event.id);
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, TICKER.size);
}

// ---------------------------------------------------------------- Demo-Meldungen (Offline-Modus)

const DEMO_NAMES: ReadonlyArray<string> = [
  'Meister Wuffel', 'Rudel Nordwind', 'Bellissima', 'Pfotenpaul', 'Knochenkönig', 'Leckerli-Lisa',
  'Gassi-Gerd', 'Wedelwolf', 'Mopsmama', 'Dackelpower', 'Hundeflüsterer', 'Schnauze',
];

const DEMO_BOSSES: ReadonlyArray<string> = ['Verrückter Dackel', 'Verrückter Mops', 'Verrückter Windhund'];

/**
 * Glaubwürdige Meldungen der letzten Stunden für den Offline-Modus. Sie hängen von der aktuellen Stunde ab,
 * damit der Ticker über den Tag hinweg wechselt.
 */
export function demoTickerEvents(now: Date): TickerEvent[] {
  const hour = Math.floor(now.getTime() / 3_600_000);
  // Bezugspunkt ist der Beginn der Stunde: So bleiben die Meldungen eine Stunde lang gleich und liegen nie in der Zukunft.
  const anchor = hour * 3_600_000;
  const random = seededRandom(hour);
  const ultras = dogsOfRarity('ultra');
  const trueDogs = dogsOfRarity('super').concat(ultras);
  const events: TickerEvent[] = [];
  let minutesAgo = 1 + Math.floor(random() * 4);
  for (let i = 0; i < TICKER.size; i++) {
    const name = DEMO_NAMES[Math.floor(random() * DEMO_NAMES.length)];
    const roll = random();
    let draft: TickerDraft;
    if (roll < 0.35) {
      const dog = ultras[Math.floor(random() * ultras.length)];
      draft = { kind: 'ultra_pull', detail: DOGS[dog].name, value: 1 };
    } else if (roll < 0.55) {
      const dog = trueDogs[Math.floor(random() * trueDogs.length)];
      draft = { kind: 'true_form', detail: getDogDef(dog, 'true').name, value: 20 };
    } else if (roll < 0.75) {
      draft = { kind: 'crazed_boss', detail: DEMO_BOSSES[Math.floor(random() * DEMO_BOSSES.length)], value: null };
    } else {
      draft = { kind: 'dojo_wave', detail: '', value: TICKER.dojoWave + Math.floor(random() * 12) };
    }
    events.push({
      id: `demo-${hour}-${i}`,
      name,
      ...draft,
      createdAt: new Date(anchor - minutesAgo * 60_000).toISOString(),
    });
    minutesAgo += 2 + Math.floor(random() * 9);
  }
  return events;
}

function dogsOfRarity(rarity: 'super' | 'ultra'): DogId[] {
  return (Object.keys(DOGS) as DogId[]).filter((id) => DOGS[id].rarity === rarity);
}

/** „vor 3 Min." / „vor 2 Std." für die Ticker-Anzeige. */
export function timeAgo(iso: string, now: Date): string {
  const minutes = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return 'gerade eben';
  if (minutes < 60) return `vor ${minutes} Min.`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `vor ${hours} Std.`;
  return `vor ${Math.floor(hours / 24)} T.`;
}
