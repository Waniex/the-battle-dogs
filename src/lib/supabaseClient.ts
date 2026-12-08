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
