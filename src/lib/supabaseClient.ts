import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Supabase-Client für Login und Cloud-Spielstand.
 * URL und Anon-Key kommen aus den Vite-Umgebungsvariablen (.env.local). Fehlen sie,
 * ist `supabase` null und das Spiel läuft im reinen Gast-Modus mit localStorage weiter.
 *
 * Der Anon-Key ist für den Browser gedacht; geschützt werden die Daten durch die
 * Row Level Security der Tabelle player_saves (siehe supabase/setup.sql).
 */

const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function create(): SupabaseClient | null {
  if (!isHttpUrl(url) || anonKey.length === 0) return null;
  try {
    return createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        // Kein OAuth-Redirect im Spiel: Sitzungsdaten in der URL werden ignoriert.
        detectSessionInUrl: false,
        storageKey: 'battle-dogs-auth',
      },
    });
  } catch {
    return null;
  }
}

export const supabase: SupabaseClient | null = create();

/** true, wenn Login und Cloud-Spielstand verfügbar sind. */
export const isCloudConfigured = supabase !== null;

/** Spalte mit der Prestige-Stufe in Bestenlisten, Arena und Rudeln (ab v10, supabase/prestige_v10.sql). */
export const PRESTIGE_COLUMN = 'prestige_level';

/** Ob ein Supabase-Fehler auf eine fehlende Spalte hinweist, z. B. weil prestige_v10.sql noch nicht lief. */
export function isMissingColumnError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const code = (error as { code?: unknown }).code;
  return code === '42703' || code === 'PGRST204';
}

/** Hat der Server in dieser Sitzung schon gemeldet, dass die Prestige-Spalte fehlt? Dann gleich ohne fragen. */
let prestigeColumnMissing = false;

/**
 * Führt eine Abfrage erst mit der Prestige-Spalte aus; kennt der Server die Spalte noch nicht,
 * läuft sie ein zweites Mal ohne und alle weiteren Abfragen der Sitzung direkt ohne.
 * So funktionieren Server mit und ohne prestige_v10.sql.
 */
export async function withPrestigeFallback<T extends { error: unknown }>(run: (withPrestige: boolean) => PromiseLike<T>): Promise<T> {
  if (prestigeColumnMissing) return run(false);
  const first = await run(true);
  if (!first.error || !isMissingColumnError(first.error)) return first;
  prestigeColumnMissing = true;
  return run(false);
}

/** Setzt die Merk-Variable zurück (nur für Tests). */
export function resetPrestigeColumnCheck(): void {
  prestigeColumnMissing = false;
}

/** Zeile zum Schreiben, auf Wunsch mit der Prestige-Spalte. */
export function prestigeRow(row: Record<string, unknown>, withPrestige: boolean, prestige: number): Record<string, unknown> {
  return withPrestige ? { ...row, [PRESTIGE_COLUMN]: prestige } : row;
}
