import { TICKER, isTickerKind, type TickerDraft, type TickerEvent } from '../game/ticker';
import { supabase } from './supabaseClient';

/**
 * Globaler Live-Ticker in Supabase (Tabelle global_ticker_events mit Realtime, supabase/social_v6.sql).
 * Lesen dürfen alle, schreiben nur angemeldete Spieler mit Zwinger-Name.
 */

const TABLE = 'global_ticker_events';

function requireClient() {
  if (!supabase) throw new Error('Der Live-Ticker ist nicht eingerichtet.');
  return supabase;
}

interface Row {
  id: number;
  trainer_name: string;
  kind: string;
  detail: string;
  value: number | null;
  created_at: string;
}

function toEvent(raw: unknown): TickerEvent | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const row = raw as Row;
  if (!isTickerKind(row.kind) || typeof row.trainer_name !== 'string' || typeof row.created_at !== 'string') return null;
  return {
    id: `db-${row.id}`,
    name: row.trainer_name,
    kind: row.kind,
    detail: typeof row.detail === 'string' ? row.detail : '',
    value: typeof row.value === 'number' ? row.value : null,
    createdAt: row.created_at,
  };
}

/** Die letzten 15 Meldungen, neueste zuerst. */
export async function fetchTicker(): Promise<TickerEvent[]> {
  const { data, error } = await requireClient()
    .from(TABLE)
    .select('id, trainer_name, kind, detail, value, created_at')
    .order('created_at', { ascending: false })
    .limit(TICKER.size);
  if (error) throw error;
  return ((data ?? []) as unknown[]).map(toEvent).filter((event): event is TickerEvent => event !== null);
}

/** Schreibt eine eigene Meldung. Der Server setzt Zeitstempel und lässt höchstens eine pro 5 Sekunden zu. */
export async function postTickerEvent(userId: string, trainerName: string, draft: TickerDraft): Promise<void> {
  const { error } = await requireClient().from(TABLE).insert({
    user_id: userId,
    trainer_name: trainerName,
    kind: draft.kind,
    detail: draft.detail,
    value: draft.value,
  });
  if (error) throw error;
}

/**
 * Abonniert neue Meldungen in Echtzeit (postgres_changes, INSERT). `onStatus` meldet, ob die Verbindung steht.
 * Liefert eine Funktion zum Abbestellen.
 */
export function subscribeTicker(onEvent: (event: TickerEvent) => void, onStatus: (live: boolean) => void): () => void {
  const client = requireClient();
  const channel = client
    .channel('ticker')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: TABLE }, (payload) => {
      const event = toEvent(payload.new);
      if (event) onEvent(event);
    })
    .subscribe((status) => onStatus(status === 'SUBSCRIBED'));
  return () => {
    void client.removeChannel(channel);
  };
}
