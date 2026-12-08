import type { AuthError, User } from '@supabase/supabase-js';
import { supabase } from './supabaseClient';

/** Angemeldeter Spieler, so wie ihn die Oberfläche braucht. */
export interface PlayerAccount {
  id: string;
  email: string;
}

export type SignUpResult =
  /** Konto angelegt und sofort angemeldet. */
  | { status: 'signed-in'; account: PlayerAccount }
  /** Konto angelegt, Supabase verlangt erst die Bestätigung per E-Mail. */
  | { status: 'confirm-email' };

function toAccount(user: User): PlayerAccount {
  return { id: user.id, email: user.email ?? '' };
}

/** Übersetzt Supabase-Fehler in verständliche deutsche Hinweise. */
export function describeAuthError(error: unknown): string {
  const authError = error as Partial<AuthError> | null;
  const code = authError?.code ?? '';
  const message = (authError?.message ?? '').toLowerCase();
  if (code === 'invalid_credentials' || message.includes('invalid login credentials')) {
    return 'E-Mail oder Passwort stimmt nicht.';
  }
  if (code === 'email_not_confirmed' || message.includes('email not confirmed')) {
    return 'Bitte bestätige zuerst deine E-Mail-Adresse über den Link in der Bestätigungs-Mail.';
  }
  if (code === 'user_already_exists' || message.includes('already registered')) {
    return 'Für diese E-Mail gibt es schon ein Konto. Melde dich stattdessen an.';
  }
  if (code === 'weak_password' || message.includes('password should be')) {
    return 'Das Passwort ist zu schwach. Nimm mindestens 6 Zeichen.';
  }
  if (code === 'email_address_invalid' || message.includes('invalid email') || message.includes('is invalid')) {
    return 'Diese E-Mail-Adresse sieht ungültig aus.';
  }
  if (code.startsWith('over_') || message.includes('rate limit')) {
    return 'Zu viele Versuche in kurzer Zeit. Warte bitte einen Moment.';
  }
  if (message.includes('failed to fetch') || message.includes('network')) {
    return 'Keine Verbindung zum Server. Prüfe deine Internetverbindung.';
  }
  return 'Das hat nicht geklappt. Versuch es bitte noch einmal.';
}

function requireClient() {
  if (!supabase) throw new Error('Cloud-Speicher ist nicht eingerichtet.');
  return supabase;
}

export async function signIn(email: string, password: string): Promise<PlayerAccount> {
  const { data, error } = await requireClient().auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
  return toAccount(data.user);
}

export async function signUp(email: string, password: string): Promise<SignUpResult> {
  // Der Bestätigungslink führt zurück zur Seite, auf der registriert wurde
  // (die Adresse muss in Supabase unter Authentication → URL Configuration erlaubt sein).
  const { data, error } = await requireClient().auth.signUp({
    email: email.trim(),
    password,
    options: { emailRedirectTo: `${window.location.origin}${window.location.pathname}` },
  });
  if (error) throw error;
  if (data.session && data.user) return { status: 'signed-in', account: toAccount(data.user) };
  return { status: 'confirm-email' };
}

export async function signOut(): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

/** Bereits gespeicherte Sitzung (z. B. nach einem Neuladen der Seite), sonst null. */
export async function currentAccount(): Promise<PlayerAccount | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session ? toAccount(data.session.user) : null;
}

/** Meldet An- und Abmeldungen (auch aus anderen Tabs); liefert eine Abmelde-Funktion. */
export function onAccountChange(callback: (account: PlayerAccount | null) => void): () => void {
  if (!supabase) return () => undefined;
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session ? toAccount(session.user) : null);
  });
  return () => data.subscription.unsubscribe();
}
