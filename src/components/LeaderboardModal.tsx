import { PrestigeBadge } from './PrestigeBadge';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { KENNEL_NAME_MAX, kennelNameError, normalizeKennelName } from '../game/kennel';
import type { Progress } from '../game/progress';
import type { PlayerAccount } from '../lib/auth';
import {
  LEADERBOARD_SIZE,
  bestDojoRun,
  fetchLeaderboard,
  fetchOwnScore,
  offlineLeaderboard,
  deckLevelSum,
  submitDojoScore,
  type LeaderboardData,
  type LeaderboardEntry,
} from '../lib/leaderboard';
import { UnitIcon } from './UnitIcon';

/** Ergebnis beim Speichern des Zwinger-Namens: gespeichert oder nicht, dazu ggf. ein Hinweis. */
export interface KennelNameResult {
  saved: boolean;
  message: string | null;
}

interface LeaderboardModalProps {
  progress: Progress;
  /** Ob Supabase eingerichtet ist; sonst zeigt die Liste KI-Rivalen. */
  configured: boolean;
  account: PlayerAccount | null;
  /** Speichert den Zwinger-Namen und trägt den Rekord ein. */
  onSetKennelName: (name: string) => Promise<KennelNameResult>;
  /** Öffnet den Login-Dialog. */
  onRequestLogin: () => void;
  onClose: () => void;
}

type LoadState = { state: 'loading' } | { state: 'ready'; data: LeaderboardData } | { state: 'error'; message: string };

function formatPoints(score: number): string {
  return score.toLocaleString('de-DE');
}

/** Pokal-Stil der ersten drei Plätze. */
const PODIUM: Record<number, { medal: string; row: string; badge: string }> = {
  1: { medal: '🥇', row: 'bg-yellow-200', badge: 'bg-yellow-400' },
  2: { medal: '🥈', row: 'bg-stone-200', badge: 'bg-stone-300' },
  3: { medal: '🥉', row: 'bg-orange-200', badge: 'bg-orange-300' },
};

function EntryRow({ entry }: { entry: LeaderboardEntry }) {
  const podium = PODIUM[entry.rank];
  return (
    <li
      className={`flex items-center gap-2 rounded-xl border-2 px-2 py-1.5 ${
        entry.own ? 'border-stone-900 bg-lime-200' : `border-transparent ${podium ? podium.row : 'bg-white'}`
      }`}
    >
      <span
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-stone-900 text-sm font-black tabular-nums ${
          podium ? podium.badge : 'bg-stone-100'
        }`}
        aria-label={`Platz ${entry.rank}`}
      >
        {podium ? <span className="text-lg leading-none">{podium.medal}</span> : entry.rank}
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate font-black">
          <PrestigeBadge level={entry.prestige} />
          {entry.name}
          {entry.own && <span className="ml-1 text-xs font-bold text-lime-800">(du)</span>}
        </div>
        <div className="text-xs font-bold text-stone-600">{entry.wave > 0 ? `Welle ${entry.wave}` : 'Welle –'}</div>
      </div>
      <div className="hidden shrink-0 items-end sm:flex" aria-label="Deck">
        {entry.deck.map((id) => (
          <span key={id} className="-ml-1 first:ml-0 grid h-8 w-8 place-items-center rounded-full border-2 border-stone-900 bg-amber-50">
            <UnitIcon kind={id} className="h-6 w-auto" />
          </span>
        ))}
      </div>
      <div className="w-24 shrink-0 text-right font-black tabular-nums">{formatPoints(entry.score)}</div>
    </li>
  );
}

/**
 * Globale Dojo-Bestenliste: Top 50 mit Pokalen, Welle und Deck jedes Spielers; der eigene Rang steht
 * immer unten fixiert. Ohne Server zeigt sie eine Beispielliste mit KI-Rivalen.
 */
export function LeaderboardModal({
  progress,
  configured,
  account,
  onSetKennelName,
  onRequestLogin,
  onClose,
}: LeaderboardModalProps) {
  const [load, setLoad] = useState<LoadState>({ state: 'loading' });
  const [editing, setEditing] = useState(progress.kennelName === '');
  const [nameInput, setNameInput] = useState(progress.kennelName);
  const [nameError, setNameError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const userId = account?.id ?? null;
  const kennelName = progress.kennelName;
  const { dojoHighscore, dojoRuns } = progress;
  const best = useMemo(() => bestDojoRun({ dojoHighscore, dojoRuns }), [dojoHighscore, dojoRuns]);
  const bestScore = best?.score ?? 0;
  const deckLevel = best ? deckLevelSum(progress, best.deck) : 0;
  const prestige = progress.prestigeLevel;

  const loadOnline = useCallback(async (): Promise<LeaderboardData> => {
    // Selbstheilung: Ein lokaler Rekord, der online fehlt oder dort schlechter ist, wird nachgereicht.
    if (userId && kennelName && best) {
      const online = await fetchOwnScore(userId);
      if (online === null || online < best.score) {
        // Rate-Limit oder Ablehnung verhindern nicht das Anzeigen der Liste.
        await submitDojoScore({
          name: kennelName,
          run: best,
          seasonId: null,
          deckLevel,
          prestige,
        }).catch(() => undefined);
      }
    }
    return fetchLeaderboard(userId);
  }, [userId, kennelName, best, deckLevel, prestige]);

  useEffect(() => {
    if (!configured) return;
    let active = true;
    setLoad({ state: 'loading' });
    loadOnline()
      .then((data) => {
        if (active) setLoad({ state: 'ready', data });
      })
      .catch(() => {
        if (active) setLoad({ state: 'error', message: 'Die Bestenliste konnte nicht geladen werden. Prüfe deine Verbindung.' });
      });
    return () => {
      active = false;
    };
  }, [configured, loadOnline, reloadKey]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Offline gibt es nichts zu laden: Die Beispielliste entsteht direkt aus dem Spielstand.
  const current: LoadState = configured ? load : { state: 'ready', data: offlineLeaderboard(progress) };

  const saveName = async (event: FormEvent) => {
    event.preventDefault();
    const name = normalizeKennelName(nameInput);
    const problem = kennelNameError(name);
    if (problem) {
      setNameError(problem);
      return;
    }
    setSaving(true);
    setNameError(null);
    setNotice(null);
    const result = await onSetKennelName(name);
    setSaving(false);
    if (!result.saved) {
      setNameError(result.message ?? 'Der Name konnte nicht gespeichert werden.');
      return;
    }
    setNotice(result.message);
    setNameInput(name);
    setEditing(false);
    setReloadKey((key) => key + 1);
  };

  let footer: string;
  if (current.state !== 'ready') footer = '';
  else if (current.data.own) {
    footer = `Dein Rang: #${current.data.own.rank} – ${formatPoints(current.data.own.score)} Pkt.`;
  } else if (configured && !account) footer = 'Melde dich an, um in der Bestenliste zu erscheinen.';
  else if (!kennelName) footer = 'Wähle einen Zwinger-Namen, um mitzuspielen.';
  else if (bestScore === 0) footer = 'Noch kein Dojo-Rekord. Ab ins Training!';
  else footer = 'Dein Rekord wird gerade eingetragen …';

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/75" role="dialog" aria-modal="true" aria-labelledby="leaderboard-title">
      <div className="flex h-full items-center justify-center p-3 sm:p-4">
        <div className="flex max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-3xl border-4 border-stone-900 bg-amber-50 text-stone-900 shadow-[0_6px_0_0_#1c1917]">
          {/* Kopf */}
          <div className="flex items-start justify-between gap-3 border-b-4 border-stone-900 bg-fuchsia-200 p-4">
            <div>
              <h2 id="leaderboard-title" className="text-2xl font-black">
                🏆 Globale Dojo-Bestenliste
              </h2>
              <p className="text-sm font-semibold text-stone-700">
                {configured
                  ? `Die besten ${LEADERBOARD_SIZE} Hundetrainer weltweit, sortiert nach Punkten.`
                  : 'Offline-Beispielliste: Miss dich mit den KI-Rivalen der Hundeschule.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Schließen"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border-4 border-stone-900 bg-white text-lg font-black shadow-[0_3px_0_0_#1c1917] active:translate-y-0.5 active:shadow-none"
            >
              ✕
            </button>
          </div>

          {/* Zwinger-Name */}
          <div className="border-b-4 border-stone-900 bg-white px-4 py-3">
            {editing ? (
              <form onSubmit={saveName} className="flex flex-col gap-2" noValidate>
                <label htmlFor="kennel-name" className="text-sm font-black">
                  {kennelName ? 'Neuer Zwinger-Name' : 'Wähle deinen Zwinger-Namen'}
                  <span className="ml-1 font-semibold text-stone-500">(3 bis {KENNEL_NAME_MAX} Zeichen, für alle sichtbar)</span>
                </label>
                <div className="flex gap-2">
                  <input
                    id="kennel-name"
                    value={nameInput}
                    maxLength={KENNEL_NAME_MAX + 4}
                    autoComplete="off"
                    onChange={(event) => setNameInput(event.target.value)}
                    placeholder="z. B. Rudel Sonnenschein"
                    className="min-w-0 flex-1 rounded-xl border-4 border-stone-900 bg-white px-3 py-2 font-semibold outline-none focus:border-orange-500"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="shrink-0 rounded-xl border-4 border-stone-900 bg-yellow-300 px-4 font-black shadow-[0_3px_0_0_#1c1917] active:translate-y-0.5 active:shadow-none disabled:opacity-60"
                  >
                    {saving ? '…' : 'Speichern'}
                  </button>
                  {kennelName && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(false);
                        setNameInput(kennelName);
                        setNameError(null);
                      }}
                      className="shrink-0 rounded-xl border-4 border-stone-900 bg-white px-3 font-black shadow-[0_3px_0_0_#1c1917] active:translate-y-0.5 active:shadow-none"
                    >
                      Abbrechen
                    </button>
                  )}
                </div>
                {nameError && (
                  <p className="text-sm font-bold text-red-600" role="alert">
                    {nameError}
                  </p>
                )}
              </form>
            ) : (
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="font-semibold">
                  Dein Zwinger: <b className="text-base">{kennelName}</b>
                  {bestScore > 0 && (
                    <span className="ml-2 font-bold text-stone-500">Rekord {formatPoints(bestScore)} Pkt.</span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="shrink-0 rounded-lg border-2 border-stone-900 bg-white px-2 py-0.5 font-black hover:bg-stone-100"
                >
                  ✏️ Ändern
                </button>
              </div>
            )}
            {notice && !editing && (
              <p className="mt-1 text-sm font-bold text-amber-700" role="status">
                {notice}
              </p>
            )}
          </div>

          {/* Liste */}
          <div className="min-h-[12rem] flex-1 overflow-y-auto p-3">
            {current.state === 'loading' && (
              <p className="py-10 text-center font-black text-stone-500" role="status">
                Lade Bestenliste …
              </p>
            )}
            {current.state === 'error' && (
              <div className="flex flex-col items-center gap-3 py-8 text-center">
                <p className="font-bold text-red-600" role="alert">
                  {current.message}
                </p>
                <button
                  type="button"
                  onClick={() => setReloadKey((key) => key + 1)}
                  className="rounded-xl border-4 border-stone-900 bg-white px-4 py-2 font-black shadow-[0_3px_0_0_#1c1917] active:translate-y-0.5 active:shadow-none"
                >
                  Nochmal versuchen
                </button>
              </div>
            )}
            {current.state === 'ready' &&
              (current.data.entries.length === 0 ? (
                <p className="py-10 text-center font-black text-stone-500">
                  Noch keine Einträge. Hol dir Platz 1!
                </p>
              ) : (
                <ol className="flex flex-col gap-1.5">
                  {current.data.entries.map((entry) => (
                    <EntryRow key={`${entry.rank}-${entry.name}`} entry={entry} />
                  ))}
                </ol>
              ))}
          </div>

          {/* Eigener Rang, immer sichtbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t-4 border-stone-900 bg-lime-300 px-4 py-3">
            <span className="text-lg font-black tabular-nums">{footer || '…'}</span>
            {configured && !account && (
              <button
                type="button"
                onClick={onRequestLogin}
                className="rounded-xl border-4 border-stone-900 bg-white px-3 py-1 text-sm font-black shadow-[0_3px_0_0_#1c1917] active:translate-y-0.5 active:shadow-none"
              >
                ☁️ Anmelden
              </button>
            )}
            {current.state === 'ready' && current.data.offline && (
              <span className="text-xs font-bold text-lime-900">Offline · Rivalen sind KI-Hundetrainer</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
