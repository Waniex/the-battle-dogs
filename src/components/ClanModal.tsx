import { PrestigeBadge } from './PrestigeBadge';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CHEST_TIERS,
  CLAN,
  CLAN_COLORS,
  chestTierFor,
  chestWeek,
  demoClanList,
  localClanDetails,
  pointsForWeek,
  type ChestTier,
  type ClanDetails,
  type ClanSummary,
} from '../game/clan';
import { isChestClaimed, validateClanFounding, type ClanFounding, type Progress } from '../game/progress';
import { seasonId } from '../game/season';
import type { PlayerAccount } from '../lib/auth';
import {
  claimChest,
  clanErrorMessage,
  createClan,
  fetchClans,
  fetchMyClan,
  joinClan,
  leaveClan,
  syncClanPrestige,
} from '../lib/clans';

interface ClanModalProps {
  progress: Progress;
  account: PlayerAccount | null;
  /** true, wenn Supabase eingerichtet ist. */
  online: boolean;
  /** Test-Schalter „Sonntag simulieren" (wird nicht gespeichert). */
  simulateSunday: boolean;
  onSimulateSunday: (value: boolean) => void;
  onRequestLogin: () => void;
  /** Offline: Rudel gründen und bezahlen; liefert eine Fehlermeldung oder null. */
  onFoundLocal: (founding: ClanFounding) => string | null;
  /** Online: Gründungskosten abziehen, nachdem der Server das Rudel angelegt hat. */
  onPayFounding: () => void;
  onJoinLocal: (clan: ClanSummary) => void;
  onLeaveLocal: () => void;
  /** Truhe auszahlen; false, wenn sie im Spielstand schon als geöffnet steht. */
  onClaimChest: (week: string, tier: ChestTier) => boolean;
  /** Mitgliedschaft oder Punkte haben sich geändert (Hauptmenü-Knopf neu laden). */
  onChanged: () => void;
  onClose: () => void;
}

type LoadState =
  | { state: 'loading' }
  | { state: 'member'; clan: ClanDetails }
  | { state: 'none'; clans: ClanSummary[] }
  | { state: 'error'; message: string };

const MIN_RATING_OPTIONS = [0, 800, 1000, 1200, 1500, 2000];

/** Pfoten-Wappen in der Rudel-Farbe. */
export function PawCrest({ color, size = 'h-12 w-12 text-2xl' }: { color: string; size?: string }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-[40%_40%_50%_50%] border-4 border-stone-900 shadow-[0_3px_0_0_#1c1917] ${size}`}
      style={{ backgroundColor: color }}
      aria-hidden
    >
      🐾
    </span>
  );
}

function formatPoints(points: number): string {
  return points.toLocaleString('de-DE');
}

/** Tage bis Sonntag, 0 am Sonntag. */
function daysUntilSunday(now: Date): number {
  return (7 - now.getDay()) % 7;
}

/** Großer Fortschrittsbalken der Sonntags-Truhe mit den fünf Stufen. */
function ChestProgress({ points }: { points: number }) {
  const max = CHEST_TIERS[CHEST_TIERS.length - 1].points;
  const reached = chestTierFor(points);
  return (
    <div className="flex flex-col gap-2">
      <div className="relative h-7 overflow-hidden rounded-full border-4 border-stone-900 bg-stone-200">
        <div
          className="h-full bg-gradient-to-r from-amber-300 via-orange-400 to-fuchsia-500 transition-[width] duration-700"
          style={{ width: `${Math.min(100, (points / max) * 100)}%` }}
        />
        {CHEST_TIERS.slice(0, -1).map((tier) => (
          <span
            key={tier.tier}
            className="absolute inset-y-0 w-1 bg-stone-900/70"
            style={{ left: `${(tier.points / max) * 100}%` }}
            aria-hidden
          />
        ))}
        <span className="absolute inset-0 grid place-items-center text-xs font-black tabular-nums text-stone-900">
          {formatPoints(points)} / {formatPoints(max)} Rudel-Punkte
        </span>
      </div>
      <ol className="grid grid-cols-5 gap-1">
        {CHEST_TIERS.map((tier) => {
          const done = reached >= tier.tier;
          return (
            <li
              key={tier.tier}
              className={`flex flex-col items-center rounded-lg border-2 px-1 py-1 text-center ${
                done ? 'border-stone-900 bg-amber-200' : 'border-dashed border-stone-400 bg-white text-stone-500'
              }`}
            >
              <span className="text-xl" aria-hidden>
                {done ? '🎁' : '🔒'}
              </span>
              <span className="text-[11px] font-black">Stufe {tier.tier}</span>
              <span className="text-[10px] font-bold tabular-nums">{formatPoints(tier.points)} P</span>
              <span className="text-[10px] font-semibold leading-tight">{tier.note}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/**
 * Rudel-Clans: offene Rudel suchen und beitreten oder ein eigenes gründen; als Mitglied die Wochenwertung,
 * die Mitglieder und die 5-stufige Sonntags-Truhe. Ohne Anmeldung oder Server mit lokalen Demo-Rudeln.
 */
export function ClanModal({
  progress,
  account,
  online,
  simulateSunday,
  onSimulateSunday,
  onRequestLogin,
  onFoundLocal,
  onPayFounding,
  onJoinLocal,
  onLeaveLocal,
  onClaimChest,
  onChanged,
  onClose,
}: ClanModalProps) {
  const cloud = online && account !== null;
  const userId = account?.id ?? null;
  const [load, setLoad] = useState<LoadState>({ state: 'loading' });
  /** Bezugszeitpunkt der Anzeige; Neuladen setzt ihn neu. */
  const [now, setNow] = useState(() => new Date());
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'join' | 'found'>('join');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [form, setForm] = useState<ClanFounding>({ name: '', tag: '', color: CLAN_COLORS[0].id, minRating: 0 });

  const ownName = progress.kennelName || 'Du';
  const ownPrestige = progress.prestigeLevel;
  const localClan = progress.localClan;
  const reload = useCallback(() => setNow(new Date()), []);

  useEffect(() => {
    let active = true;
    if (!cloud || !userId) {
      if (localClan) setLoad({ state: 'member', clan: localClanDetails(localClan, ownName, now, simulateSunday, ownPrestige) });
      else setLoad({ state: 'none', clans: demoClanList(now, simulateSunday) });
      return;
    }
    setLoad({ state: 'loading' });
    fetchMyClan(userId, now)
      .then(async (clan) => {
        if (!active) return;
        if (clan) {
          // Die eigene Prestige-Stufe im Rudel nachtragen, wenn sie sich seit dem letzten Besuch geändert hat.
          const me = clan.members.find((member) => member.own);
          if (me && me.prestige !== ownPrestige) {
            void syncClanPrestige(userId, ownPrestige).catch(() => undefined);
            const members = clan.members.map((member) => (member.own ? { ...member, prestige: ownPrestige } : member));
            setLoad({ state: 'member', clan: { ...clan, members } });
          } else {
            setLoad({ state: 'member', clan });
          }
        } else {
          const clans = await fetchClans('', now);
          if (active) setLoad({ state: 'none', clans });
        }
      })
      .catch((error: unknown) => {
        if (active) setLoad({ state: 'error', message: clanErrorMessage(error) });
      });
    return () => {
      active = false;
    };
  }, [cloud, userId, localClan, ownName, ownPrestige, now, simulateSunday]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const runSearch = useCallback(async () => {
    if (!cloud) return;
    setBusy(true);
    try {
      const clans = await fetchClans(search, new Date());
      setLoad({ state: 'none', clans });
    } catch (error) {
      setMessage({ tone: 'error', text: clanErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  }, [cloud, search]);

  const needsName = cloud && !progress.kennelName;

  const join = useCallback(
    async (clan: ClanSummary) => {
      setMessage(null);
      if (!cloud) {
        onJoinLocal(clan);
        onChanged();
        return;
      }
      if (needsName) {
        setMessage({ tone: 'error', text: 'Wähle zuerst im Konto-Menü einen Zwinger-Namen. Unter ihm sehen dich die anderen.' });
        return;
      }
      setBusy(true);
      try {
        await joinClan(clan.id, progress.kennelName);
        setMessage({ tone: 'success', text: `Willkommen im Rudel ${clan.name}!` });
        onChanged();
        reload();
      } catch (error) {
        setMessage({ tone: 'error', text: clanErrorMessage(error) });
      } finally {
        setBusy(false);
      }
    },
    [cloud, needsName, progress.kennelName, onJoinLocal, onChanged, reload],
  );

  const found = useCallback(
    async (event: FormEvent) => {
      event.preventDefault();
      setMessage(null);
      const checked = validateClanFounding(form);
      if (!checked.ok) {
        setMessage({ tone: 'error', text: checked.error });
        return;
      }
      if (progress.bones < CLAN.foundingCost) {
        setMessage({ tone: 'error', text: `Ein Rudel kostet ${CLAN.foundingCost} Goldene Knochen.` });
        return;
      }
      if (!cloud) {
        const error = onFoundLocal(checked.value);
        if (error) setMessage({ tone: 'error', text: error });
        else onChanged();
        return;
      }
      if (needsName) {
        setMessage({ tone: 'error', text: 'Wähle zuerst im Konto-Menü einen Zwinger-Namen. Unter ihm sehen dich die anderen.' });
        return;
      }
      setBusy(true);
      try {
        const { name, tag, color, minRating } = checked.value;
        await createClan(name, tag, color, progress.kennelName, minRating);
        onPayFounding();
        setMessage({ tone: 'success', text: `Das Rudel [${tag}] ${name} ist gegründet!` });
        onChanged();
        reload();
      } catch (error) {
        setMessage({ tone: 'error', text: clanErrorMessage(error) });
      } finally {
        setBusy(false);
      }
    },
    [form, progress.bones, progress.kennelName, cloud, needsName, onFoundLocal, onPayFounding, onChanged, reload],
  );

  const leave = useCallback(async () => {
    if (!confirmLeave) {
      setConfirmLeave(true);
      return;
    }
    setConfirmLeave(false);
    setMessage(null);
    if (!cloud) {
      onLeaveLocal();
      onChanged();
      return;
    }
    setBusy(true);
    try {
      await leaveClan();
      onChanged();
      reload();
    } catch (error) {
      setMessage({ tone: 'error', text: clanErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  }, [confirmLeave, cloud, onLeaveLocal, onChanged, reload]);

  const claim = useCallback(
    async (week: string, localTier: ChestTier) => {
      setMessage(null);
      if (!cloud) {
        if (onClaimChest(week, localTier)) setMessage({ tone: 'success', text: `Truhe Stufe ${localTier} geöffnet!` });
        return;
      }
      setBusy(true);
      try {
        const result = await claimChest(week);
        onClaimChest(week, result.tier);
        setMessage({ tone: 'success', text: `Truhe Stufe ${result.tier} geöffnet!` });
        reload();
      } catch (error) {
        setMessage({ tone: 'error', text: clanErrorMessage(error) });
      } finally {
        setBusy(false);
      }
    },
    [cloud, onClaimChest, reload],
  );

  const shownClans =
    load.state === 'none'
      ? cloud
        ? load.clans
        : load.clans.filter((clan) => {
            const term = search.trim().toLowerCase();
            return !term || clan.name.toLowerCase().includes(term) || clan.tag.toLowerCase().includes(term);
          })
      : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 p-3"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clan-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border-4 border-stone-900 bg-amber-50 shadow-[0_6px_0_0_#1c1917]">
        <header className="flex items-center justify-between gap-2 border-b-4 border-stone-900 bg-gradient-to-r from-emerald-400 to-lime-300 px-4 py-2">
          <h2 id="clan-title" className="text-2xl font-black">
            🐾 Rudel-Clan
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="grid h-9 w-9 place-items-center rounded-xl border-4 border-stone-900 bg-white text-lg font-black shadow-[0_3px_0_0_#1c1917] active:translate-y-0.5 active:shadow-none"
          >
            ✕
          </button>
        </header>

        <div className="flex flex-col gap-3 overflow-y-auto p-4">
          {!cloud && (
            <p className="rounded-lg border-2 border-dashed border-stone-400 bg-white px-2 py-1 text-xs font-bold text-stone-600">
              {online
                ? 'Demo-Modus: Ohne Anmeldung spielst du mit lokalen Beispiel-Rudeln. '
                : 'Offline-Modus: Ohne Server spielst du mit lokalen Beispiel-Rudeln.'}
              {online && (
                <button type="button" onClick={onRequestLogin} className="underline decoration-2 underline-offset-2">
                  Anmelden für echte Rudel
                </button>
              )}
            </p>
          )}
          {message && (
            <p
              role="status"
              className={`rounded-lg border-2 border-stone-900 px-2 py-1 text-sm font-black ${
                message.tone === 'error' ? 'bg-red-200' : 'bg-lime-200'
              }`}
            >
              {message.text}
            </p>
          )}

          {load.state === 'loading' && <p className="animate-pulse text-sm font-bold text-stone-500">Lade Rudel …</p>}
          {load.state === 'error' && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl bg-red-100 p-3 text-sm font-bold text-red-800">
              {load.message}
              <button type="button" onClick={reload} className="rounded-lg border-2 border-stone-900 bg-white px-2 py-0.5 font-black text-stone-900">
                Nochmal
              </button>
            </div>
          )}

          {load.state === 'member' && (
            <MemberView
              clan={load.clan}
              progress={progress}
              now={now}
              simulateSunday={simulateSunday}
              onSimulateSunday={onSimulateSunday}
              busy={busy}
              confirmLeave={confirmLeave}
              onClaim={(week, tier) => void claim(week, tier)}
              onLeave={() => void leave()}
              onCancelLeave={() => setConfirmLeave(false)}
            />
          )}

          {load.state === 'none' && (
            <>
              <div className="flex gap-2" role="tablist">
                {(
                  [
                    ['join', '🔍 Rudel suchen'],
                    ['found', '🏰 Rudel gründen'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={tab === id}
                    onClick={() => setTab(id)}
                    className={`rounded-xl border-4 border-stone-900 px-3 py-1 text-sm font-black shadow-[0_3px_0_0_#1c1917] active:translate-y-0.5 active:shadow-none ${
                      tab === id ? 'bg-emerald-400' : 'bg-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {tab === 'join' && (
                <section className="flex flex-col gap-2">
                  <form
                    className="flex gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void runSearch();
                    }}
                  >
                    <input
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Name oder Kürzel suchen …"
                      aria-label="Rudel suchen"
                      className="min-w-0 flex-1 rounded-xl border-4 border-stone-900 bg-white px-3 py-1.5 text-sm font-bold"
                    />
                    {cloud && (
                      <button
                        type="submit"
                        disabled={busy}
                        className="rounded-xl border-4 border-stone-900 bg-yellow-300 px-3 py-1 text-sm font-black shadow-[0_3px_0_0_#1c1917] disabled:opacity-50"
                      >
                        Suchen
                      </button>
                    )}
                  </form>
                  {shownClans.length === 0 ? (
                    <p className="rounded-xl bg-white px-3 py-4 text-center text-sm font-bold text-stone-600">
                      Kein Rudel gefunden. Gründe doch dein eigenes!
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-2">
                      {shownClans.map((clan) => {
                        const full = clan.memberCount >= CLAN.maxMembers;
                        const tooWeak = progress.arenaRating < clan.minRating;
                        const tier = chestTierFor(clan.points);
                        return (
                          <li key={clan.id} className="flex flex-wrap items-center gap-3 rounded-xl border-4 border-stone-900 bg-white p-2 shadow-[0_3px_0_0_#1c1917]">
                            <PawCrest color={clan.color} size="h-10 w-10 text-lg" />
                            <div className="min-w-0 flex-1">
                              <div className="truncate font-black">
                                <span className="text-stone-500">[{clan.tag}]</span> {clan.name}
                              </div>
                              <div className="flex flex-wrap gap-x-3 text-xs font-bold text-stone-600">
                                <span className={full ? 'text-red-700' : ''}>
                                  👥 {clan.memberCount}/{CLAN.maxMembers}
                                </span>
                                <span className={tooWeak ? 'text-red-700' : ''}>🏆 ab {clan.minRating}</span>
                                <span>
                                  🎁 Stufe {tier}/5 · {formatPoints(clan.points)} P
                                </span>
                              </div>
                              <div className="mt-1 h-2 overflow-hidden rounded-full bg-stone-200">
                                <div
                                  className="h-full bg-gradient-to-r from-amber-300 to-fuchsia-500"
                                  style={{ width: `${Math.min(100, (clan.points / CHEST_TIERS[4].points) * 100)}%` }}
                                />
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={busy || full || tooWeak}
                              onClick={() => void join(clan)}
                              title={full ? 'Das Rudel ist voll.' : tooWeak ? `Du brauchst ${clan.minRating} Arena-Punkte.` : undefined}
                              className="rounded-xl border-4 border-stone-900 bg-lime-300 px-3 py-1 text-sm font-black shadow-[0_3px_0_0_#1c1917] transition hover:bg-lime-200 active:translate-y-0.5 active:shadow-none disabled:opacity-40"
                            >
                              {full ? 'Voll' : tooWeak ? 'Zu schwach' : 'Beitreten'}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              )}

              {tab === 'found' && (
                <form onSubmit={(event) => void found(event)} className="flex flex-col gap-3 rounded-xl border-4 border-stone-900 bg-white p-3 shadow-[0_3px_0_0_#1c1917]">
                  <div className="flex items-center gap-3">
                    <PawCrest color={form.color} />
                    <div className="min-w-0 font-black">
                      <span className="text-stone-500">[{form.tag.toUpperCase() || 'TAG'}]</span> {form.name || 'Dein Rudel'}
                    </div>
                  </div>
                  <label className="flex flex-col gap-1 text-sm font-black">
                    Name ({CLAN.nameMin}–{CLAN.nameMax} Zeichen)
                    <input
                      value={form.name}
                      maxLength={CLAN.nameMax}
                      onChange={(event) => setForm({ ...form, name: event.target.value })}
                      className="rounded-xl border-4 border-stone-900 px-3 py-1.5 font-bold"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-sm font-black">
                    Kürzel (3–4 Zeichen, A–Z und 0–9)
                    <input
                      value={form.tag}
                      maxLength={4}
                      onChange={(event) => setForm({ ...form, tag: event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })}
                      className="w-32 rounded-xl border-4 border-stone-900 px-3 py-1.5 font-black uppercase tracking-widest"
                    />
                  </label>
                  <fieldset className="flex flex-col gap-1">
                    <legend className="text-sm font-black">Pfoten-Wappenfarbe</legend>
                    <div className="flex flex-wrap gap-2">
                      {CLAN_COLORS.map((color) => (
                        <button
                          key={color.id}
                          type="button"
                          title={color.name}
                          aria-label={color.name}
                          aria-pressed={form.color === color.id}
                          onClick={() => setForm({ ...form, color: color.id })}
                          className={`h-9 w-9 rounded-full border-4 transition ${
                            form.color === color.id ? 'scale-110 border-stone-900' : 'border-white ring-2 ring-stone-300'
                          }`}
                          style={{ backgroundColor: color.id }}
                        />
                      ))}
                    </div>
                  </fieldset>
                  <label className="flex flex-col gap-1 text-sm font-black">
                    Mindest-Arena-Wertung zum Beitreten
                    <select
                      value={form.minRating}
                      onChange={(event) => setForm({ ...form, minRating: Number(event.target.value) })}
                      className="w-40 rounded-xl border-4 border-stone-900 bg-white px-2 py-1 font-bold"
                    >
                      {MIN_RATING_OPTIONS.map((value) => (
                        <option key={value} value={value}>
                          {value === 0 ? 'Keine' : `🏆 ${value}`}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="submit"
                    disabled={busy || progress.bones < CLAN.foundingCost}
                    className="w-fit rounded-xl border-4 border-stone-900 bg-orange-400 px-4 py-2 font-black text-white shadow-[0_4px_0_0_#1c1917] transition hover:brightness-110 active:translate-y-1 active:shadow-none disabled:opacity-50"
                  >
                    Für {CLAN.foundingCost} 🦴 gründen
                  </button>
                  {progress.bones < CLAN.foundingCost && (
                    <p className="text-xs font-bold text-red-700">Du hast nur {progress.bones} Goldene Knochen.</p>
                  )}
                </form>
              )}
            </>
          )}

          <section className="rounded-xl bg-white p-3 text-xs font-semibold text-stone-600">
            <h3 className="mb-1 text-sm font-black text-stone-900">So sammelt dein Rudel Punkte</h3>
            <ul className="grid gap-x-4 sm:grid-cols-2">
              <li>⚔️ Kampagnen-Sieg: +{CLAN.campaignWin}</li>
              <li>🏆 Arena-Sieg: +{CLAN.arenaWin}</li>
              <li>💢 Rache-Sieg: +{CLAN.revengeWin}</li>
              <li>
                🥋 Dojo-Lauf: Punkte ÷ {CLAN.dojoDivisor} (höchstens {formatPoints(CLAN.dojoMax)})
              </li>
            </ul>
            <p className="mt-1">
              Sonntags öffnet jedes Mitglied mit mindestens {CLAN.minOwnPoints} eigenen Wochenpunkten die erreichte Truhe,
              montags geht das noch nachträglich für die Vorwoche.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

function MemberView({
  clan,
  progress,
  now,
  simulateSunday,
  onSimulateSunday,
  busy,
  confirmLeave,
  onClaim,
  onLeave,
  onCancelLeave,
}: {
  clan: ClanDetails;
  progress: Progress;
  now: Date;
  simulateSunday: boolean;
  onSimulateSunday: (value: boolean) => void;
  busy: boolean;
  confirmLeave: boolean;
  onClaim: (week: string, tier: ChestTier) => void;
  onLeave: () => void;
  onCancelLeave: () => void;
}) {
  const currentWeek = seasonId(now);
  const ownNow = pointsForWeek(clan.ownWeekly, currentWeek);
  const clanNow = pointsForWeek(clan.weekly, currentWeek);
  const claimWeek = chestWeek(now, simulateSunday);

  let chest: { text: string; tier: ChestTier | null };
  if (!claimWeek) {
    const days = daysUntilSunday(now);
    chest = { text: `Die Truhe öffnet sich am Sonntag – noch ${days} ${days === 1 ? 'Tag' : 'Tage'}.`, tier: null };
  } else {
    const clanPoints = pointsForWeek(clan.weekly, claimWeek);
    const ownPoints = pointsForWeek(clan.ownWeekly, claimWeek);
    const tier = chestTierFor(clanPoints);
    const label = claimWeek === currentWeek ? 'diese Woche' : `Vorwoche ${claimWeek}`;
    if (isChestClaimed(progress, claimWeek)) chest = { text: `✓ Die Truhe (${label}) hast du schon geöffnet.`, tier: null };
    else if (tier === 0)
      chest = {
        text: `Das Rudel hat ${label} nur ${formatPoints(clanPoints)} Punkte, Stufe 1 braucht ${formatPoints(CHEST_TIERS[0].points)}.`,
        tier: null,
      };
    else if (ownPoints < CLAN.minOwnPoints)
      chest = {
        text: `Truhe Stufe ${tier} wartet, aber du brauchst ${CLAN.minOwnPoints} eigene Punkte (${label}: ${ownPoints}).`,
        tier: null,
      };
    else chest = { text: `Truhe Stufe ${tier} (${label}) ist bereit: ${CHEST_TIERS[tier - 1].note}`, tier };
  }

  return (
    <>
      <section className="flex flex-wrap items-center gap-3 rounded-xl border-4 border-stone-900 bg-white p-3 shadow-[0_3px_0_0_#1c1917]">
        <PawCrest color={clan.color} size="h-16 w-16 text-3xl" />
        <div className="min-w-0 flex-1">
          <div className="text-2xl font-black leading-tight">
            <span className="text-stone-500">[{clan.tag}]</span> {clan.name}
          </div>
          <div className="text-sm font-bold text-stone-600">
            👥 {clan.memberCount}/{CLAN.maxMembers} · 🏆 ab {clan.minRating} · {clan.leader ? '👑 Du führst das Rudel' : 'Mitglied'}
            {clan.demo && ' · Demo'}
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs font-black uppercase text-stone-500">Woche {currentWeek}</div>
          <div className="text-xl font-black tabular-nums">{formatPoints(clanNow)} P</div>
          <div className="text-xs font-bold tabular-nums text-stone-600">davon du: {formatPoints(ownNow)}</div>
        </div>
      </section>

      <section className="flex flex-col gap-2 rounded-xl border-4 border-stone-900 bg-white p-3 shadow-[0_3px_0_0_#1c1917]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-black">🎁 Sonntags-Truhe</h3>
          <label className="flex items-center gap-1.5 text-xs font-bold text-stone-600">
            <input type="checkbox" checked={simulateSunday} onChange={(event) => onSimulateSunday(event.target.checked)} />
            Sonntag simulieren (Test)
          </label>
        </div>
        <ChestProgress points={clanNow} />
        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-amber-100 px-2 py-1.5">
          <span className="min-w-0 flex-1 text-sm font-bold">{chest.text}</span>
          {chest.tier !== null && claimWeek && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onClaim(claimWeek, chest.tier as ChestTier)}
              className="animate-bounce rounded-xl border-4 border-stone-900 bg-yellow-300 px-3 py-1 text-sm font-black shadow-[0_3px_0_0_#1c1917] disabled:opacity-50"
            >
              Truhe öffnen
            </button>
          )}
        </div>
      </section>

      <section className="rounded-xl border-4 border-stone-900 bg-white p-3 shadow-[0_3px_0_0_#1c1917]">
        <h3 className="mb-1 text-lg font-black">Mitglieder · Wochenpunkte</h3>
        <ol className="grid gap-1 sm:grid-cols-2">
          {clan.members.map((member, index) => (
            <li
              key={member.id}
              className={`flex items-center gap-2 rounded-lg px-2 py-0.5 text-sm font-bold ${member.own ? 'bg-lime-200' : 'bg-stone-100'}`}
            >
              <span className="w-6 text-right font-black tabular-nums">{index + 1}.</span>
              <span className="min-w-0 flex-1 truncate">
                {member.leader && '👑 '}
                <PrestigeBadge level={member.prestige} />
                {member.name}
                {member.own && <span className="text-xs text-lime-800"> (du)</span>}
              </span>
              <span className={`font-black tabular-nums ${member.points >= CLAN.minOwnPoints ? '' : 'text-stone-400'}`}>
                {formatPoints(member.points)}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={onLeave}
          className={`rounded-xl border-4 border-stone-900 px-3 py-1 text-sm font-black shadow-[0_3px_0_0_#1c1917] active:translate-y-0.5 active:shadow-none disabled:opacity-50 ${
            confirmLeave ? 'bg-red-500 text-white' : 'bg-white'
          }`}
        >
          {confirmLeave ? 'Wirklich verlassen?' : 'Rudel verlassen'}
        </button>
        {confirmLeave && (
          <button type="button" onClick={onCancelLeave} className="text-sm font-bold underline">
            Abbrechen
          </button>
        )}
        {confirmLeave && clan.leader && (
          <span className="text-xs font-bold text-stone-600">
            {clan.memberCount > 1 ? 'Die Führung geht an das Mitglied mit den meisten Punkten.' : 'Als letztes Mitglied löst du das Rudel auf.'}
          </span>
        )}
      </div>
    </>
  );
}
