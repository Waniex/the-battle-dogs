import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { describeAuthError, signIn, signUp, type PlayerAccount } from '../lib/auth';
import { KENNEL_NAME_MAX, kennelNameError, normalizeKennelName } from '../game/kennel';
import type { Progress } from '../game/progress';
import type { KennelNameResult } from './LeaderboardModal';
import type { CloudSave, CloudSyncStatus } from '../storage';

interface AuthModalProps {
  /** Ob Supabase-URL und Anon-Key gesetzt sind. */
  configured: boolean;
  account: PlayerAccount | null;
  syncStatus: CloudSyncStatus;
  /** Erfolgreich angemeldet oder registriert (mit sofortiger Sitzung). */
  onSignedIn: (account: PlayerAccount) => void;
  onSignOut: () => Promise<void>;
  onSyncNow: () => void;
  /** Aktueller Zwinger-Name für die Bestenliste ('' = noch keiner). */
  kennelName: string;
  onSetKennelName: (name: string) => Promise<KennelNameResult>;
  onClose: () => void;
}

type Mode = 'login' | 'register';

const MIN_PASSWORD_LENGTH = 6;

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? '–'
    : date.toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
}

/** Rahmen für Login- und Konflikt-Dialog: dunkler Hintergrund, Karte mit Titel und Schließen-Knopf. */
function ModalFrame({
  title,
  labelId,
  onClose,
  children,
}: {
  title: string;
  labelId: string;
  onClose?: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!onClose) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/75" role="dialog" aria-modal="true" aria-labelledby={labelId}>
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl border-4 border-stone-900 bg-amber-50 p-5 text-stone-900 shadow-[0_6px_0_0_#1c1917]">
          <div className="mb-3 flex items-start justify-between gap-3">
            <h2 id={labelId} className="text-2xl font-black">
              {title}
            </h2>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Schließen"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border-4 border-stone-900 bg-white text-lg font-black shadow-[0_3px_0_0_#1c1917] active:translate-y-0.5 active:shadow-none"
              >
                ✕
              </button>
            )}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

function SyncBadge({ status }: { status: CloudSyncStatus }) {
  switch (status.state) {
    case 'syncing':
      return <span className="font-bold text-sky-700">☁️ Synchronisiere …</span>;
    case 'synced':
      return <span className="font-bold text-emerald-700">✓ Gesichert {formatTimestamp(status.updatedAt)}</span>;
    case 'error':
      return <span className="font-bold text-red-600">⚠ Letzte Synchronisation fehlgeschlagen</span>;
    default:
      return <span className="font-bold text-stone-500">Noch nicht synchronisiert</span>;
  }
}

const inputClass =
  'w-full rounded-xl border-4 border-stone-900 bg-white px-3 py-2 text-base font-semibold outline-none focus:border-orange-500';

/** Zwinger-Name für die globale Bestenliste, änderbar im Konto-Dialog. */
function KennelNameField({ current, onSave }: { current: string; onSave: (name: string) => Promise<KennelNameResult> }) {
  const [value, setValue] = useState(current);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'error' | 'info'; text: string } | null>(null);
  const unchanged = normalizeKennelName(value) === current;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const name = normalizeKennelName(value);
    const problem = kennelNameError(name);
    if (problem) {
      setMessage({ tone: 'error', text: problem });
      return;
    }
    setSaving(true);
    setMessage(null);
    const result = await onSave(name);
    setSaving(false);
    setValue(name);
    if (!result.saved) setMessage({ tone: 'error', text: result.message ?? 'Der Name konnte nicht gespeichert werden.' });
    else setMessage({ tone: 'info', text: result.message ?? 'Zwinger-Name gespeichert.' });
  };

  return (
    <form onSubmit={save} className="mt-3 flex flex-col gap-1 rounded-2xl border-4 border-stone-900 bg-white p-3" noValidate>
      <label htmlFor="kennel-name" className="text-sm font-black">
        🏆 Zwinger-Name für die Bestenliste
      </label>
      <div className="flex gap-2">
        <input
          id="kennel-name"
          type="text"
          value={value}
          maxLength={KENNEL_NAME_MAX}
          placeholder="z. B. Rudel Sonnenschein"
          onChange={(event) => {
            setValue(event.target.value);
            setMessage(null);
          }}
          className={inputClass}
        />
        <button
          type="submit"
          disabled={saving || unchanged}
          className="shrink-0 rounded-xl border-4 border-stone-900 bg-yellow-300 px-3 font-black shadow-[0_3px_0_0_#1c1917] active:translate-y-0.5 active:shadow-none disabled:opacity-50"
        >
          {saving ? '…' : 'Speichern'}
        </button>
      </div>
      {message && (
        <p
          className={`text-sm font-bold ${message.tone === 'error' ? 'text-red-600' : 'text-emerald-700'}`}
          role={message.tone === 'error' ? 'alert' : 'status'}
        >
          {message.text}
        </p>
      )}
    </form>
  );
}

/**
 * Account- und Cloud-Save-Dialog: Anmelden oder Registrieren per E-Mail und Passwort,
 * im angemeldeten Zustand Sync-Status, manuelle Synchronisation und Abmelden.
 * Ohne Supabase-Konfiguration erklärt er freundlich, dass nur der Gast-Modus verfügbar ist.
 */
export function AuthModal({
  configured,
  account,
  syncStatus,
  onSignedIn,
  onSignOut,
  onSyncNow,
  kennelName,
  onSetKennelName,
  onClose,
}: AuthModalProps) {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  if (!configured) {
    return (
      <ModalFrame title="☁️ Cloud-Save" labelId="auth-title" onClose={onClose}>
        <p className="font-semibold">
          Der Cloud-Speicher ist für dieses Spiel noch nicht eingerichtet. Kein Problem: Du spielst im
          <b> Gast-Modus</b>, und dein Fortschritt wird wie gewohnt in diesem Browser gespeichert.
        </p>
        <p className="mt-3 rounded-xl border-2 border-dashed border-stone-400 bg-white p-3 text-sm font-semibold text-stone-600">
          Für Entwickler: Trage <code>VITE_SUPABASE_URL</code> und <code>VITE_SUPABASE_ANON_KEY</code> in eine Datei
          <code> .env.local</code> ein (Vorlage: <code>.env.example</code>) und starte den Dev-Server neu.
        </p>
        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full rounded-2xl border-4 border-stone-900 bg-yellow-300 px-6 py-3 text-lg font-black shadow-[0_5px_0_0_#1c1917] active:translate-y-1 active:shadow-none"
        >
          Alles klar
        </button>
      </ModalFrame>
    );
  }

  if (account) {
    return (
      <ModalFrame title="☁️ Dein Konto" labelId="auth-title" onClose={onClose}>
        <p className="font-semibold">
          Angemeldet als <b className="break-all">{account.email}</b>
        </p>
        <p className="mt-1 text-sm">
          <SyncBadge status={syncStatus} />
        </p>
        <p className="mt-3 text-sm font-semibold text-stone-600">
          Nach jedem Sieg, jeder Kapsel-Ziehung und jeder Tagesbelohnung wird dein Spielstand automatisch gesichert.
        </p>
        <KennelNameField current={kennelName} onSave={onSetKennelName} />
        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={onSyncNow}
            disabled={syncStatus.state === 'syncing'}
            className="rounded-2xl border-4 border-stone-900 bg-yellow-300 px-6 py-3 text-lg font-black shadow-[0_5px_0_0_#1c1917] active:translate-y-1 active:shadow-none disabled:opacity-60"
          >
            Jetzt synchronisieren
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onSignOut();
              } catch (reason) {
                setError(describeAuthError(reason));
              } finally {
                setBusy(false);
              }
            }}
            className="rounded-2xl border-4 border-stone-900 bg-white px-6 py-3 text-lg font-black shadow-[0_5px_0_0_#1c1917] active:translate-y-1 active:shadow-none disabled:opacity-60"
          >
            Abmelden
          </button>
          <p className="text-xs font-semibold text-stone-500">
            Nach dem Abmelden spielst du als Gast weiter; der Stand in diesem Browser bleibt erhalten.
          </p>
          {error && <p className="font-bold text-red-600">{error}</p>}
        </div>
      </ModalFrame>
    );
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setInfo(null);
    if (!email.includes('@')) {
      setError('Bitte gib eine gültige E-Mail-Adresse ein.');
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Das Passwort braucht mindestens ${MIN_PASSWORD_LENGTH} Zeichen.`);
      return;
    }
    if (mode === 'register' && password !== repeat) {
      setError('Die beiden Passwörter stimmen nicht überein.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'login') {
        onSignedIn(await signIn(email, password));
      } else {
        const result = await signUp(email, password);
        if (result.status === 'signed-in') {
          onSignedIn(result.account);
        } else {
          setInfo('Fast geschafft! Wir haben dir eine Bestätigungs-Mail geschickt. Klicke auf den Link und melde dich dann hier an.');
          setMode('login');
          setPassword('');
          setRepeat('');
        }
      }
    } catch (reason) {
      setError(describeAuthError(reason));
    } finally {
      setBusy(false);
    }
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setInfo(null);
  };

  return (
    <ModalFrame title="☁️ Cloud-Save" labelId="auth-title" onClose={onClose}>
      <p className="mb-3 text-sm font-semibold text-stone-600">
        Mit einem Konto ist dein Rudel in der Cloud gesichert und auf jedem Gerät spielbar.
      </p>
      <div className="mb-3 grid grid-cols-2 gap-1 rounded-2xl border-4 border-stone-900 bg-white p-1" role="tablist">
        {(['login', 'register'] as const).map((entry) => (
          <button
            key={entry}
            type="button"
            role="tab"
            aria-selected={mode === entry}
            onClick={() => switchMode(entry)}
            className={`rounded-xl px-3 py-2 font-black ${mode === entry ? 'bg-yellow-300' : 'text-stone-500 hover:bg-stone-100'}`}
          >
            {entry === 'login' ? 'Anmelden' : 'Registrieren'}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
        <label className="flex flex-col gap-1 text-sm font-black">
          E-Mail
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={inputClass}
            required
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-black">
          Passwort
          <input
            type="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={inputClass}
            minLength={MIN_PASSWORD_LENGTH}
            required
          />
        </label>
        {mode === 'register' && (
          <label className="flex flex-col gap-1 text-sm font-black">
            Passwort wiederholen
            <input
              type="password"
              autoComplete="new-password"
              value={repeat}
              onChange={(event) => setRepeat(event.target.value)}
              className={inputClass}
              required
            />
          </label>
        )}
        {error && (
          <p className="rounded-xl border-2 border-red-500 bg-red-50 p-2 text-sm font-bold text-red-700" role="alert">
            {error}
          </p>
        )}
        {info && (
          <p className="rounded-xl border-2 border-emerald-500 bg-emerald-50 p-2 text-sm font-bold text-emerald-800" role="status">
            {info}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="rounded-2xl border-4 border-stone-900 bg-yellow-300 px-6 py-3 text-lg font-black shadow-[0_5px_0_0_#1c1917] active:translate-y-1 active:shadow-none disabled:opacity-60"
        >
          {busy ? 'Einen Moment …' : mode === 'login' ? 'Anmelden' : 'Konto erstellen'}
        </button>
      </form>
    </ModalFrame>
  );
}

// ---------------------------------------------------------------- Konflikt: Cloud oder lokal?

function ProgressSummary({ title, progress, note }: { title: string; progress: Progress; note: string }) {
  return (
    <div className="flex-1 rounded-2xl border-4 border-stone-900 bg-white p-3">
      <div className="text-sm font-black uppercase text-stone-500">{title}</div>
      <div className="text-xs font-semibold text-stone-500">{note}</div>
      <ul className="mt-2 space-y-0.5 text-sm font-bold tabular-nums">
        <li>⭐ {progress.xp.toLocaleString('de-DE')} XP</li>
        <li>🦴 {progress.bones.toLocaleString('de-DE')} Knochen</li>
        <li>🐕 {progress.owned.length} Hunde</li>
        <li>🗺️ {progress.clearedStages.length} Stages geschafft</li>
        <li>🥋 Dojo-Rekord {progress.dojoHighscore.toLocaleString('de-DE')}</li>
        <li>🎁 Stempelkarte Tag {progress.dailyStep}</li>
      </ul>
    </div>
  );
}

interface CloudConflictDialogProps {
  local: Progress;
  cloud: CloudSave;
  onUseCloud: () => void;
  onUseLocal: () => void;
}

/** Nach dem Login liegt in der Cloud schon ein anderer Spielstand: Der Spieler entscheidet, welcher gilt. */
export function CloudConflictDialog({ local, cloud, onUseCloud, onUseLocal }: CloudConflictDialogProps) {
  return (
    <ModalFrame title="Welcher Spielstand soll gelten?" labelId="conflict-title">
      <p className="text-sm font-semibold text-stone-600">
        In deinem Konto ist schon ein Spielstand gespeichert, der sich von dem in diesem Browser unterscheidet.
        Der andere wird dabei überschrieben.
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <ProgressSummary title="Cloud" progress={cloud.progress} note={`gesichert ${formatTimestamp(cloud.updatedAt)}`} />
        <ProgressSummary title="Dieser Browser" progress={local} note="lokaler Spielstand" />
      </div>
      <div className="mt-4 flex flex-col gap-2">
        <button
          type="button"
          onClick={onUseCloud}
          className="rounded-2xl border-4 border-stone-900 bg-yellow-300 px-6 py-3 text-lg font-black shadow-[0_5px_0_0_#1c1917] active:translate-y-1 active:shadow-none"
        >
          ☁️ Cloud-Spielstand laden
        </button>
        <button
          type="button"
          onClick={onUseLocal}
          className="rounded-2xl border-4 border-stone-900 bg-white px-6 py-3 text-lg font-black shadow-[0_5px_0_0_#1c1917] active:translate-y-1 active:shadow-none"
        >
          ⬆️ Lokalen Spielstand hochladen
        </button>
      </div>
    </ModalFrame>
  );
}
