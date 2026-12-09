import { PrestigeBadge } from './PrestigeBadge';
import { useCallback, useEffect, useState } from 'react';
import { DECK_SIZE, getDogDef } from '../game/config';
import { ARENA, aiOpponents, isRevengeOpen, type ArenaDefenseEntry, type ArenaOpponent, type DefenseLogEntry } from '../game/arena';
import { timeAgo } from '../game/ticker';
import { activeForm, averageDeckLevel, defenseSnapshot, totalDogLevel, type Progress } from '../game/progress';
import type { DogId } from '../game/types';
import { fetchArenaLadder, fetchOpponents, fetchOwnDefense, saveDefense, type ArenaLadderEntry } from '../lib/arena';
import type { PlayerAccount } from '../lib/auth';
import { BigButton } from './GameScreen';
import { UnitIcon } from './UnitIcon';

interface ArenaScreenProps {
  progress: Progress;
  account: PlayerAccount | null;
  /** true, wenn Supabase eingerichtet ist. */
  online: boolean;
  onSetDefense: (defense: DogId[]) => void;
  /** Vom Server gemeldete Wertung übernehmen. */
  onRatingSynced: (rating: number) => void;
  onChallenge: (opponent: ArenaOpponent) => void;
  /** Verteidigungs-Log: echte Angriffe (online) oder Demo-Angriffe; null, solange es lädt. */
  defenseLog: DefenseLogView | null;
  onReloadLog: () => void;
  onRevenge: (entry: DefenseLogEntry) => void;
  onRequestLogin: () => void;
  onBack: () => void;
}

export interface DefenseLogView {
  entries: DefenseLogEntry[];
  demo: boolean;
  /** Hinweis, z. B. warum Demo-Daten gezeigt werden. */
  note: string | null;
  /** Ein Login würde echte Angriffe zeigen. */
  canLogin: boolean;
}

type ArenaTab = 'fight' | 'log';

type SearchState =
  | { state: 'idle' }
  | { state: 'loading' }
  | { state: 'done'; opponents: ArenaOpponent[]; note: string | null };

/** Verteidiger mit Level und Form, wie sie Gegner sehen. */
export function DefenseRow({ defense, size = 'h-10' }: { defense: ReadonlyArray<ArenaDefenseEntry>; size?: string }) {
  return (
    <ol className="flex flex-wrap items-end gap-1.5">
      {defense.map((entry, index) => (
        <li key={entry.dog} className="flex flex-col items-center leading-none" title={getDogDef(entry.dog, entry.form).name}>
          <UnitIcon kind={entry.dog} form={entry.form} className={`${size} w-auto`} />
          <span className="text-[10px] font-black tabular-nums text-stone-600">
            {index + 1}. Lv {entry.level}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Verteidigungs-Log: die letzten 20 Angriffe auf den eigenen Zwinger, mit Rache-Knopf bei Niederlagen. */
function DefenseLogPanel({
  log,
  onReload,
  onRevenge,
  onRequestLogin,
}: {
  log: DefenseLogView | null;
  onReload: () => void;
  onRevenge: (entry: DefenseLogEntry) => void;
  onRequestLogin: () => void;
}) {
  const now = new Date();
  return (
    <section className="rounded-2xl border-4 border-stone-900 bg-white p-3 shadow-[0_5px_0_0_#1c1917]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-black">
          🛡️ Verteidigungs-Log{' '}
          <span className="text-sm font-bold text-stone-600">· die letzten {ARENA.logSize} Angriffe auf deinen Zwinger</span>
        </h2>
        <button
          type="button"
          onClick={onReload}
          className="rounded-xl border-2 border-stone-900 bg-sky-200 px-3 py-1 text-xs font-black shadow-[0_3px_0_0_#1c1917] transition hover:bg-sky-100 active:translate-y-0.5 active:shadow-none"
        >
          ↻ Aktualisieren
        </button>
      </div>
      <p className="mt-1 text-xs font-semibold text-stone-600">
        Hat dich jemand besiegt, kannst du dich mit genau seinem Angriffs-Deck messen. Ein Rache-Sieg bringt doppelte
        Arena-Punkte (+{ARENA.revengeRating}).
      </p>
      {log?.note && (
        <p className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border-2 border-dashed border-stone-400 bg-stone-50 px-2 py-1 text-xs font-bold text-stone-600">
          {log.note}
          {log.canLogin && (
            <button type="button" onClick={onRequestLogin} className="underline decoration-2 underline-offset-2">
              Anmelden
            </button>
          )}
        </p>
      )}
      {!log ? (
        <p className="mt-3 animate-pulse text-sm font-bold text-stone-500">Lade Angriffe …</p>
      ) : log.entries.length === 0 ? (
        <p className="mt-3 rounded-xl bg-stone-100 px-3 py-4 text-center text-sm font-bold text-stone-600">
          Noch hat niemand deinen Zwinger angegriffen. Stelle ein starkes Verteidigungs-Team auf!
        </p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          {log.entries.map((entry) => {
            const open = isRevengeOpen(entry);
            return (
              <li
                key={entry.id}
                className={`flex flex-col gap-2 rounded-xl border-2 p-2 sm:flex-row sm:items-center ${
                  entry.defenderWon ? 'border-emerald-600 bg-emerald-50' : open ? 'border-red-600 bg-red-50' : 'border-stone-300 bg-stone-50'
                }`}
              >
                <span
                  className={`w-fit shrink-0 rounded-lg border-2 border-stone-900 px-2 py-0.5 text-xs font-black ${
                    entry.defenderWon ? 'bg-emerald-300' : 'bg-red-300'
                  }`}
                >
                  {entry.defenderWon ? '🛡️ Verteidigt' : '💥 Verloren'}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-black">
                    {entry.attackerName} <span className="text-xs font-bold text-stone-600">· 🏆 {entry.attackerRating}</span>
                  </div>
                  <div className="text-xs font-bold text-stone-600">
                    {timeAgo(entry.createdAt, now)} · Angreifer {entry.ratingChange >= 0 ? '+' : ''}
                    {entry.ratingChange}
                  </div>
                </div>
                <DefenseRow defense={entry.attackerDeck} size="h-8" />
                <div className="shrink-0">
                  {open ? (
                    <button
                      type="button"
                      onClick={() => onRevenge(entry)}
                      className="animate-pulse rounded-xl border-4 border-stone-900 bg-red-600 px-3 py-1.5 text-sm font-black text-white shadow-[0_3px_0_0_#1c1917] transition hover:bg-red-500 active:translate-y-0.5 active:shadow-none"
                    >
                      RACHE! (2x Punkte)
                    </button>
                  ) : entry.avenged ? (
                    <span className="rounded-lg border-2 border-stone-900 bg-lime-300 px-2 py-1 text-xs font-black">✓ Gerächt</span>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Zwinger-Arena: Verteidigungs-Team aufstellen und hochladen, Gegner suchen, Rangliste, Verteidigungs-Log. */
export function ArenaScreen({
  progress,
  account,
  online,
  onSetDefense,
  onRatingSynced,
  onChallenge,
  defenseLog,
  onReloadLog,
  onRevenge,
  onRequestLogin,
  onBack,
}: ArenaScreenProps) {
  const [tab, setTab] = useState<ArenaTab>('fight');
  const [search, setSearch] = useState<SearchState>({ state: 'idle' });
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [hasOnlineTeam, setHasOnlineTeam] = useState<boolean | null>(null);
  const [ladder, setLadder] = useState<ArenaLadderEntry[] | null>(null);
  const userId = account?.id ?? null;
  const defense = progress.arenaDefense;
  const snapshot = defenseSnapshot(progress);

  // Beim Öffnen: Server-Wertung übernehmen und die Rangliste laden.
  useEffect(() => {
    if (!online) return;
    let active = true;
    if (userId) {
      void fetchOwnDefense(userId)
        .then((own) => {
          if (!active) return;
          setHasOnlineTeam(own !== null);
          if (own) onRatingSynced(own.rating);
        })
        .catch(() => active && setHasOnlineTeam(null));
    }
    void fetchArenaLadder(userId)
      .then((entries) => active && setLadder(entries))
      .catch(() => active && setLadder(null));
    return () => {
      active = false;
    };
  }, [online, userId, onRatingSynced]);

  const toggle = (id: DogId) => {
    if (defense.includes(id)) onSetDefense(defense.filter((dog) => dog !== id));
    else if (defense.length < DECK_SIZE) onSetDefense([...defense, id]);
  };

  const move = (id: DogId, direction: -1 | 1) => {
    const index = defense.indexOf(id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= defense.length) return;
    const next = [...defense];
    [next[index], next[target]] = [next[target], next[index]];
    onSetDefense(next);
  };

  const upload = useCallback(async () => {
    if (!userId) {
      onRequestLogin();
      return;
    }
    if (!progress.kennelName) {
      setUploadMessage('Wähle zuerst im Konto-Menü einen Zwinger-Namen. Unter ihm sehen dich andere Spieler.');
      return;
    }
    if (snapshot.length === 0) return;
    setUploading(true);
    setUploadMessage(null);
    try {
      const rating = await saveDefense(userId, progress.kennelName, snapshot, progress.prestigeLevel);
      onRatingSynced(rating);
      setHasOnlineTeam(true);
      setUploadMessage('Verteidigung gespeichert. Andere Spieler können dich jetzt herausfordern.');
    } catch {
      setUploadMessage('Hochladen fehlgeschlagen. Ist supabase/arena_season.sql im Supabase-Projekt ausgeführt?');
    } finally {
      setUploading(false);
    }
  }, [userId, progress.kennelName, snapshot, onRatingSynced, onRequestLogin]);

  const findOpponents = useCallback(async () => {
    setSearch({ state: 'loading' });
    const level = averageDeckLevel(progress);
    const seed = Math.floor(Math.random() * 1_000_000_000);
    let real: ArenaOpponent[] = [];
    let note: string | null = null;
    if (online) {
      try {
        real = await fetchOpponents(userId, progress.arenaRating);
        if (real.length < ARENA.opponentCount) note = 'Gerade sind nicht genug Spieler in deiner Wertung, KI-Rudel springen ein.';
      } catch {
        note = 'Die Online-Arena ist nicht erreichbar, du kämpfst gegen KI-Rudel.';
      }
    } else {
      note = 'Offline-Modus: Du kämpfst gegen KI-Rudel.';
    }
    const fillers = aiOpponents(seed, progress.arenaRating, level, ARENA.opponentCount - real.length);
    setSearch({ state: 'done', opponents: [...real, ...fillers].sort((a, b) => a.rating - b.rating), note });
  }, [online, userId, progress]);

  const ranked = online && userId !== null && hasOnlineTeam === true;
  const openRevenges = defenseLog ? defenseLog.entries.filter(isRevengeOpen).length : 0;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-4 p-4 text-stone-900">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-4 border-stone-900 bg-gradient-to-b from-orange-400 to-amber-200 px-4 py-3 shadow-[0_5px_0_0_#1c1917]">
        <div>
          <h1 className="text-3xl font-black">⚔️ Zwinger-Arena</h1>
          <p className="text-sm font-bold text-stone-800">
            Fordere die Verteidigungs-Teams anderer Spieler heraus. Sieg +{ARENA.winRating}, Niederlage −
            {ARENA.lossRating} Arena-Punkte.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-sm font-black tabular-nums">
          <span className="rounded-xl border-4 border-stone-900 bg-white px-3 py-1 text-xl shadow-[0_3px_0_0_#1c1917]">
            🏆 {progress.arenaRating}
          </span>
          <span className="rounded-xl border-4 border-stone-900 bg-white px-3 py-1 shadow-[0_3px_0_0_#1c1917]">
            {progress.arenaWins} S · {progress.arenaLosses} N
          </span>
        </div>
      </header>

      {!ranked && (
        <p className="rounded-xl border-2 border-dashed border-stone-400 bg-white px-3 py-2 text-xs font-bold text-stone-600">
          {!online
            ? 'Ohne Online-Verbindung zählt die Wertung nur in diesem Spielstand.'
            : !userId
              ? 'Melde dich an und lade deine Verteidigung hoch, damit deine Kämpfe online gewertet werden.'
              : 'Lade deine Verteidigung einmal hoch; erst dann wertet der Server deine Kämpfe.'}
        </p>
      )}

      <div className="flex gap-2" role="tablist" aria-label="Arena-Bereiche">
        {(
          [
            ['fight', '⚔️ Kampf & Team', 0],
            ['log', '🛡️ Verteidigungs-Log', openRevenges],
          ] as const
        ).map(([id, label, badge]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`relative rounded-xl border-4 border-stone-900 px-4 py-1.5 text-sm font-black shadow-[0_3px_0_0_#1c1917] transition active:translate-y-0.5 active:shadow-none ${
              tab === id ? 'bg-orange-400 text-white' : 'bg-white hover:bg-orange-50'
            }`}
          >
            {label}
            {badge > 0 && (
              <span className="absolute -right-2 -top-2 grid h-6 min-w-6 animate-bounce place-items-center rounded-full border-2 border-stone-900 bg-red-500 px-1 text-xs font-black text-white">
                {badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === 'log' && (
        <DefenseLogPanel log={defenseLog} onReload={onReloadLog} onRevenge={onRevenge} onRequestLogin={onRequestLogin} />
      )}

      {tab === 'fight' && (
      <>
      {/* Verteidigungs-Team */}
      <section className="rounded-2xl border-4 border-stone-900 bg-white p-3 shadow-[0_5px_0_0_#1c1917]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-black">
            🛡️ Dein Verteidigungs-Team{' '}
            <span className="text-sm font-bold text-stone-600">
              · {defense.length} / {DECK_SIZE} · Spawn-Reihenfolge von links nach rechts
            </span>
          </h2>
          {defense.join() !== progress.deck.join() && (
            <button
              type="button"
              onClick={() => onSetDefense([...progress.deck])}
              className="rounded-xl border-2 border-stone-900 bg-sky-200 px-3 py-1 text-xs font-black shadow-[0_3px_0_0_#1c1917] transition hover:bg-sky-100 active:translate-y-0.5 active:shadow-none"
            >
              Kampf-Deck übernehmen
            </button>
          )}
        </div>
        <p className="mt-1 text-xs font-semibold text-stone-600">
          Greift dich jemand an, schickt deine Hütte diese Hunde der Reihe nach los, sobald genug Leckerlis da sind.
          Ein günstiger Hund vorn sorgt für frühen Druck.
        </p>
        <ol className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {Array.from({ length: DECK_SIZE }, (_, index) => {
            const id = defense[index];
            if (!id) {
              return (
                <li
                  key={`empty-${index}`}
                  className="flex min-h-32 items-center justify-center rounded-xl border-2 border-dashed border-stone-400 text-xs font-bold text-stone-400"
                >
                  Platz {index + 1} frei
                </li>
              );
            }
            const form = activeForm(progress, id);
            const def = getDogDef(id, form);
            return (
              <li key={id} className="relative flex flex-col items-center rounded-xl border-2 border-stone-900 bg-orange-100 px-1 pb-1.5 pt-1">
                <span className="absolute left-1 top-1 rounded bg-stone-900 px-1.5 text-[10px] font-black text-white">
                  {index + 1}
                </span>
                <UnitIcon kind={id} form={form} className="h-12 w-auto" />
                <span className="text-center text-xs font-black leading-tight">{def.name}</span>
                <span className="text-[10px] font-bold text-stone-600">
                  Lv {totalDogLevel(progress, id)} · 🦴 {def.cost}
                </span>
                <div className="mt-1 flex gap-1">
                  {(
                    [
                      ['◀', 'Früher losschicken', index === 0, () => move(id, -1)],
                      ['✕', 'Aus dem Team nehmen', false, () => toggle(id)],
                      ['▶', 'Später losschicken', index === defense.length - 1, () => move(id, 1)],
                    ] as const
                  ).map(([label, title, disabled, action]) => (
                    <button
                      key={label}
                      type="button"
                      title={title}
                      aria-label={title}
                      disabled={disabled}
                      onClick={action}
                      className="h-7 w-7 rounded-lg border-2 border-stone-900 bg-white text-xs font-black disabled:opacity-30"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </li>
            );
          })}
        </ol>
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {progress.owned.map((id) => {
            const inTeam = defense.includes(id);
            const form = activeForm(progress, id);
            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => toggle(id)}
                  disabled={!inTeam && defense.length >= DECK_SIZE}
                  title={getDogDef(id, form).name}
                  className={`flex items-center gap-1 rounded-lg border-2 px-1.5 py-0.5 text-xs font-black transition disabled:opacity-40 ${
                    inTeam ? 'border-stone-900 bg-orange-200' : 'border-stone-300 bg-stone-50 hover:bg-white'
                  }`}
                >
                  <UnitIcon kind={id} form={form} className="h-7 w-auto" />
                  {inTeam ? '✓' : '+'}
                </button>
              </li>
            );
          })}
        </ul>
        {online && (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={uploading || snapshot.length === 0}
              onClick={() => void upload()}
              className="rounded-xl border-4 border-stone-900 bg-lime-300 px-4 py-1.5 text-sm font-black shadow-[0_3px_0_0_#1c1917] transition hover:bg-lime-200 active:translate-y-0.5 active:shadow-none disabled:opacity-50"
            >
              {uploading ? 'Speichere …' : userId ? '☁️ Verteidigung online speichern' : '☁️ Anmelden und hochladen'}
            </button>
            {uploadMessage && <span className="text-xs font-bold text-stone-700">{uploadMessage}</span>}
          </div>
        )}
      </section>

      {/* Gegnersuche */}
      <section className="rounded-2xl border-4 border-stone-900 bg-white p-3 shadow-[0_5px_0_0_#1c1917]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-black">🔍 Gegner suchen</h2>
          <button
            type="button"
            disabled={search.state === 'loading'}
            onClick={() => void findOpponents()}
            className="rounded-xl border-4 border-stone-900 bg-yellow-300 px-4 py-1.5 text-sm font-black shadow-[0_3px_0_0_#1c1917] transition hover:bg-yellow-200 active:translate-y-0.5 active:shadow-none disabled:opacity-50"
          >
            {search.state === 'loading' ? 'Suche …' : search.state === 'done' ? 'Neue Gegner suchen' : 'Gegner suchen'}
          </button>
        </div>
        {search.state === 'idle' && (
          <p className="mt-1 text-xs font-semibold text-stone-600">
            Die Suche bietet drei Rudel mit ähnlicher Wertung an. Stärkere Gegner bringen mehr Goldene Knochen.
          </p>
        )}
        {search.state === 'done' && (
          <>
            {search.note && <p className="mt-1 text-xs font-bold text-amber-700">{search.note}</p>}
            <ul className="mt-2 grid gap-3 md:grid-cols-3">
              {search.opponents.map((opponent) => (
                <li
                  key={opponent.id}
                  className="flex flex-col gap-2 rounded-xl border-4 border-stone-900 bg-amber-50 p-2 shadow-[0_3px_0_0_#1c1917]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-base font-black leading-tight">
                        <PrestigeBadge level={opponent.prestige ?? 0} />
                        {opponent.name}
                      </div>
                      <div className="text-xs font-bold text-stone-600">
                        {opponent.ai ? '🤖 KI-Rudel' : '🐾 Spieler'} · 🏆 {opponent.rating}
                      </div>
                    </div>
                    <span
                      className={`rounded px-1.5 text-[10px] font-black ${
                        opponent.rating > progress.arenaRating + 20
                          ? 'bg-red-200'
                          : opponent.rating < progress.arenaRating - 20
                            ? 'bg-emerald-200'
                            : 'bg-stone-200'
                      }`}
                    >
                      {opponent.rating > progress.arenaRating + 20
                        ? 'stärker'
                        : opponent.rating < progress.arenaRating - 20
                          ? 'schwächer'
                          : 'ebenbürtig'}
                    </span>
                  </div>
                  <DefenseRow defense={opponent.defense} />
                  <BigButton onClick={() => onChallenge(opponent)}>Herausfordern</BigButton>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {/* Rangliste */}
      {ladder && ladder.length > 0 && (
        <section className="rounded-2xl border-4 border-stone-900 bg-white p-3 shadow-[0_5px_0_0_#1c1917]">
          <h2 className="mb-1 text-lg font-black">🏆 Arena-Rangliste</h2>
          <ol className="grid gap-1 sm:grid-cols-2">
            {ladder.map((entry) => (
              <li
                key={`${entry.rank}-${entry.name}`}
                className={`flex items-center gap-2 rounded-lg px-2 py-0.5 text-sm font-bold ${entry.own ? 'bg-yellow-200' : 'bg-stone-100'}`}
              >
                <span className="w-6 text-right font-black">{entry.rank}.</span>
                <span className="min-w-0 flex-1 truncate">
                  <PrestigeBadge level={entry.prestige} />
                  {entry.name}
                </span>
                <span className="font-black tabular-nums">{entry.rating}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
      </>
      )}

      <div className="flex justify-center pb-4">
        <BigButton variant="secondary" onClick={onBack}>
          Zurück
        </BigButton>
      </div>
    </main>
  );
}
