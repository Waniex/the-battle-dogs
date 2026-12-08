import { createDefaultProgress, sanitizeProgress, type Progress } from './game/progress';
import { supabase } from './lib/supabaseClient';

/**
 * Speicher-Manager: lokal in localStorage (Gast-Modus und Zwischenspeicher),
 * für angemeldete Spieler zusätzlich in der Supabase-Tabelle player_saves.
 */

const STORAGE_KEY = 'battle-dogs-progress-v1';
const SAVES_TABLE = 'player_saves';

/** Lädt den Fortschritt aus localStorage; bei fehlenden oder kaputten Daten gibt es einen frischen Stand. */
export function loadProgress(): Progress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? sanitizeProgress(JSON.parse(raw)) : createDefaultProgress();
  } catch {
    return createDefaultProgress();
  }
}

/** Speichert den Fortschritt. Schlägt das fehl (z. B. privater Modus), läuft das Spiel ohne Speichern weiter. */
export function saveProgress(progress: Progress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Speicher nicht verfügbar: Fortschritt gilt dann nur für diese Sitzung.
  }
}

// ---------------------------------------------------------------- Cloud

export interface CloudSave {
  progress: Progress;
  /** Zeitpunkt der letzten Änderung in der Cloud (ISO-Text, vom Server gesetzt). */
  updatedAt: string;
}

function requireClient() {
  if (!supabase) throw new Error('Cloud-Speicher ist nicht eingerichtet.');
  return supabase;
}

/** Holt den Cloud-Spielstand des Benutzers; null, wenn er noch keinen hat. */
export async function fetchCloudSave(userId: string): Promise<CloudSave | null> {
  const { data, error } = await requireClient()
    .from(SAVES_TABLE)
    .select('save_data, updated_at')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const row = data as { save_data: unknown; updated_at: string };
  return { progress: sanitizeProgress(row.save_data), updatedAt: row.updated_at };
}

/** Schreibt den Spielstand in die Cloud (anlegen oder überschreiben) und liefert den Zeitstempel. */
export async function uploadCloudSave(userId: string, progress: Progress): Promise<string> {
  const { data, error } = await requireClient()
    .from(SAVES_TABLE)
    .upsert({ user_id: userId, save_data: progress }, { onConflict: 'user_id' })
    .select('updated_at')
    .single();
  if (error) throw error;
  return (data as { updated_at: string }).updated_at;
}

/** Ob zwei Spielstände inhaltlich gleich sind (beide werden vorher bereinigt). */
export function sameProgress(a: Progress, b: Progress): boolean {
  return JSON.stringify(sanitizeProgress(a)) === JSON.stringify(sanitizeProgress(b));
}

/**
 * Hintergrund-Synchronisation: Schreibt immer den neuesten Stand; kommt während eines
 * laufenden Uploads ein neuer Stand, wird er danach hochgeladen (keine parallelen Schreibzugriffe).
 */
export class CloudSync {
  private pending: { userId: string; progress: Progress } | null = null;
  private running = false;
  private readonly onStatus: (status: CloudSyncStatus) => void;

  constructor(onStatus: (status: CloudSyncStatus) => void) {
    this.onStatus = onStatus;
  }

  push(userId: string, progress: Progress): void {
    this.pending = { userId, progress };
    if (!this.running) void this.flush();
  }

  private async flush(): Promise<void> {
    this.running = true;
    while (this.pending) {
      const job = this.pending;
      this.pending = null;
      this.onStatus({ state: 'syncing' });
      try {
        const updatedAt = await uploadCloudSave(job.userId, job.progress);
        if (!this.pending) this.onStatus({ state: 'synced', updatedAt });
      } catch {
        if (!this.pending) this.onStatus({ state: 'error' });
      }
    }
    this.running = false;
  }
}

export type CloudSyncStatus =
  | { state: 'idle' }
  | { state: 'syncing' }
  | { state: 'synced'; updatedAt: string }
  | { state: 'error' };
