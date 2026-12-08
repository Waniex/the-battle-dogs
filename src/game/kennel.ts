/**
 * Zwinger-Name: der öffentliche Spielername in der globalen Dojo-Bestenliste.
 * Dieselben Regeln prüft die Datenbank (supabase/dojo_leaderboard.sql) noch einmal.
 */

export const KENNEL_NAME_MIN = 3;
export const KENNEL_NAME_MAX = 16;

const ALLOWED = /^[A-Za-z0-9ÄÖÜäöüß _-]+$/;

/** Entfernt Leerzeichen am Rand und fasst mehrere Leerzeichen zu einem zusammen. */
export function normalizeKennelName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

/** Deutsche Fehlermeldung für einen ungültigen Namen, null wenn er passt. Erwartet einen normalisierten Namen. */
export function kennelNameError(name: string): string | null {
  if (name.length < KENNEL_NAME_MIN) return `Der Zwinger-Name braucht mindestens ${KENNEL_NAME_MIN} Zeichen.`;
  if (name.length > KENNEL_NAME_MAX) return `Der Zwinger-Name darf höchstens ${KENNEL_NAME_MAX} Zeichen haben.`;
  if (!ALLOWED.test(name)) return 'Erlaubt sind Buchstaben (auch Umlaute), Ziffern, Leerzeichen, - und _.';
  return null;
}

/** Gültiger, normalisierter Name oder '' (für das Laden von Spielständen). */
export function sanitizeKennelName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const name = normalizeKennelName(raw);
  return kennelNameError(name) === null ? name : '';
}
