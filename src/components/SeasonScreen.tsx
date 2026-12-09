import { PrestigeBadge } from './PrestigeBadge';
import { useEffect, useState } from 'react';
import { DOG_TAG_INFO, DOG_TAG_ORDER } from '../game/config';
import { canClaimSeason, seasonRecordFor, type Progress } from '../game/progress';
import {
  SEASON_REWARDS,
  formatCountdown,
  seasonEndsAt,
  seasonId,
  seasonRewardForRank,
  seasonRule,
  type SeasonReward,
} from '../game/season';
import type { LeaderboardData } from '../lib/leaderboard';
import type { PlayerAccount } from '../lib/auth';
import { fetchSeasonBoard, fetchSeasonRank, offlineSeasonBoard } from '../lib/season';
import { BigButton } from './GameScreen';
import { UnitIcon } from './UnitIcon';

interface SeasonScreenProps {
  progress: Progress;
  account: PlayerAccount | null;
  online: boolean;
  onPrepare: () => void;
  onClaim: (season: string, reward: SeasonReward, rank: number) => void;
  onBack: () => void;
}

/** Ältere Saisons, in denen der Spieler mitgespielt, aber noch keine Belohnung bekommen hat (älteste zuerst). */
export function pendingSeasons(progress: Progress, now: Date): string[] {
  const current = seasonId(now);
  return progress.seasonRecords
    .map((record) => record.season)
    .filter((season) => season < current && canClaimSeason(progress, season))
    .sort();
}

/**
 * Platz in einer vergangenen Saison: online laut Server; ohne Server oder ohne Online-Eintrag
 * (z. B. als Gast gespielt) zählt die lokale Saison-Liste.
 */
export async function resolveSeasonRank(
  progress: Progress,
  season: string,
  account: PlayerAccount | null,
  online: boolean,
): Promise<number> {
  if (online && account) {
    try {
      const rank = await fetchSeasonRank(account.id, season);
      if (rank !== null) return rank;
    } catch {
      // Server nicht erreichbar: lokale Liste.
    }
  }
  const board = offlineSeasonBoard(season, seasonRecordFor(progress, season), progress.kennelName || 'Du', progress.prestigeLevel);
  return board.own?.rank ?? Number.MAX_SAFE_INTEGER;
}

function RewardChips({ reward }: { reward: SeasonReward }) {
  return (
    <span className="flex flex-wrap items-center gap-1">
      <span className="rounded border-2 border-stone-900 bg-amber-200 px-1 text-xs font-black">🦴 {reward.bones}</span>
      {DOG_TAG_ORDER.filter((kind) => (reward.tags[kind] ?? 0) > 0).map((kind) => (
        <span
          key={kind}
          className="rounded border-2 bg-white px-1 text-xs font-black"
          style={{ borderColor: DOG_TAG_INFO[kind].color, color: DOG_TAG_INFO[kind].color }}
        >
          🏷️ {reward.tags[kind]}× {DOG_TAG_INFO[kind].name.replace('-Marke', '')}
        </span>
      ))}
    </span>
  );
}

/** Wöchentliche Dojo-Saison: Regel der Woche, Countdown, Saison-Rangliste und Wochen-Belohnung. */
export function SeasonScreen({ progress, account, online, onPrepare, onClaim, onBack }: SeasonScreenProps) {
  const [now, setNow] = useState(() => new Date());
  const [board, setBoard] = useState<LeaderboardData | null>(null);
  const [boardError, setBoardError] = useState(false);
  const [claim, setClaim] = useState<{ season: string; rank: number } | null>(null);
  const userId = account?.id ?? null;

  // Live-Countdown, sekundengenau.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const season = seasonId(now);
  const rule = seasonRule(now);
  const record = seasonRecordFor(progress, season);
  const ownName = progress.kennelName || 'Du';
  const ownPrestige = progress.prestigeLevel;

  // Saison-Rangliste: online vom Server, sonst lokal mit KI-Rivalen.
  useEffect(() => {
    let active = true;
    setBoardError(false);
    if (!online) {
      setBoard(offlineSeasonBoard(season, record, ownName, ownPrestige));
      return;
    }
    void fetchSeasonBoard(season, userId)
      .then((data) => active && setBoard(data))
      .catch(() => {
        if (!active) return;
        setBoardError(true);
        setBoard(offlineSeasonBoard(season, record, ownName, ownPrestige));
      });
    return () => {
      active = false;
    };
  }, [online, season, userId, record, ownName, ownPrestige]);

  // Offene Belohnung aus einer vergangenen Woche ermitteln.
  const pending = pendingSeasons(progress, now)[0] ?? null;
  useEffect(() => {
    if (!pending) {
      setClaim(null);
      return;
    }
    let active = true;
    void resolveSeasonRank(progress, pending, account, online).then(
      (rank) => active && setClaim({ season: pending, rank }),
    );
    return () => {
      active = false;
    };
  }, [pending, progress, account, online]);

  const remaining = seasonEndsAt(now).getTime() - now.getTime();

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-4 p-4 text-stone-900">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-4 border-stone-900 bg-gradient-to-b from-fuchsia-500 to-violet-300 px-4 py-3 text-white shadow-[0_5px_0_0_#1c1917]">
        <div style={{ textShadow: '0 2px 0 #1c1917' }}>
          <h1 className="text-3xl font-black">🏆 Dojo-Saison {season}</h1>
          <p className="text-sm font-bold">Eine Woche, eine Sonderregel, eine eigene Rangliste.</p>
        </div>
        <div className="rounded-xl border-4 border-stone-900 bg-white px-3 py-1 text-center text-stone-900 shadow-[0_3px_0_0_#1c1917]">
          <div className="text-[10px] font-black uppercase text-stone-500">Endet in</div>
          <div className={`text-2xl font-black tabular-nums ${remaining < 3600_000 ? 'text-red-600' : ''}`}>
            {formatCountdown(remaining)}
          </div>
          <div className="text-[10px] font-bold text-stone-500">Sonntag 23:59</div>
        </div>
      </header>

      {claim && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-4 border-stone-900 bg-yellow-200 p-3 shadow-[0_5px_0_0_#1c1917]">
          <div>
            <h2 className="text-lg font-black">🎉 Saison {claim.season} ist vorbei</h2>
            <p className="text-sm font-bold">
              Du hast {claim.rank === Number.MAX_SAFE_INTEGER ? 'mitgespielt' : `Platz ${claim.rank} erreicht`}:{' '}
              {seasonRewardForRank(claim.rank).label}
            </p>
            <RewardChips reward={seasonRewardForRank(claim.rank)} />
          </div>
          <BigButton onClick={() => onClaim(claim.season, seasonRewardForRank(claim.rank), claim.rank)}>Abholen</BigButton>
        </section>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <section className="flex flex-col gap-2 rounded-2xl border-4 border-stone-900 bg-white p-3 shadow-[0_5px_0_0_#1c1917]">
          <h2 className="text-lg font-black">Regel der Woche</h2>
          <div className="flex items-center gap-3 rounded-xl border-2 border-violet-700 bg-violet-50 px-3 py-2">
            <span className="text-4xl" aria-hidden>
              {rule.icon}
            </span>
            <div>
              <div className="text-base font-black">
                Regel {rule.id}: {rule.name}
              </div>
              <div className="text-sm font-semibold text-stone-700">{rule.description}</div>
            </div>
          </div>
          <div className="text-sm font-bold">
            Dein Saison-Bestwert:{' '}
            {record ? (
              <span className="font-black tabular-nums">
                {record.score.toLocaleString('de-DE')} Punkte · Welle {record.wave}
              </span>
            ) : (
              <span className="text-stone-500">noch kein Durchgang</span>
            )}
          </div>
          {online && !account && (
            <p className="text-xs font-bold text-amber-700">Melde dich an, um in der Online-Saison mitzuspielen.</p>
          )}
          {online && account && !progress.kennelName && (
            <p className="text-xs font-bold text-amber-700">
              Wähle im Konto-Menü einen Zwinger-Namen, damit dein Saison-Wert online erscheint.
            </p>
          )}
          <h3 className="mt-1 text-sm font-black">Belohnung am Wochenende</h3>
          <ul className="flex flex-col gap-1 text-xs font-bold">
            {(['top10', 'top50', 'participant'] as const).map((tier) => (
              <li key={tier} className="flex flex-wrap items-center gap-2">
                <span className="w-20 font-black">{SEASON_REWARDS[tier].label}</span>
                <RewardChips reward={SEASON_REWARDS[tier]} />
              </li>
            ))}
          </ul>
          <p className="text-[11px] font-semibold text-stone-500">
            Abholen kannst du sie ab Montag hier in der Saison-Ansicht.
          </p>
          <div className="mt-auto pt-1">
            <BigButton onClick={onPrepare}>Saison-Dojo vorbereiten</BigButton>
          </div>
        </section>

        <section className="rounded-2xl border-4 border-stone-900 bg-white p-3 shadow-[0_5px_0_0_#1c1917]">
          <h2 className="text-lg font-black">
            Saison-Rangliste{' '}
            {board?.offline && <span className="text-xs font-bold text-stone-500">· lokal mit KI-Rivalen</span>}
          </h2>
          {boardError && (
            <p className="text-xs font-bold text-amber-700">
              Online-Liste nicht erreichbar. Ist supabase/arena_season.sql ausgeführt? Angezeigt wird die lokale Liste.
            </p>
          )}
          {board === null ? (
            <p className="text-sm font-semibold text-stone-500">Lade …</p>
          ) : board.entries.length === 0 ? (
            <p className="text-sm font-semibold text-stone-500">Noch niemand hat diese Woche gespielt. Sei der Erste!</p>
          ) : (
            <ol className="mt-1 flex max-h-[28rem] flex-col gap-1 overflow-y-auto pr-1">
              {board.entries.map((entry) => (
                <li
                  key={`${entry.rank}-${entry.name}`}
                  className={`flex items-center gap-2 rounded-lg px-2 py-0.5 text-xs font-bold ${
                    entry.own ? 'bg-yellow-200' : entry.rank <= 10 ? 'bg-fuchsia-100' : 'bg-stone-100'
                  }`}
                >
                  <span className="w-6 text-right font-black">{entry.rank}.</span>
                  <span className="min-w-0 flex-1 truncate">
                    <PrestigeBadge level={entry.prestige} />
                    {entry.name}
                  </span>
                  <span className="flex shrink-0">
                    {entry.deck.map((id) => (
                      <UnitIcon key={id} kind={id} className="h-5 w-auto" />
                    ))}
                  </span>
                  <span className="w-20 text-right font-black tabular-nums">{entry.score.toLocaleString('de-DE')}</span>
                </li>
              ))}
            </ol>
          )}
          {board?.own && !board.entries.some((entry) => entry.own) && (
            <p className="mt-1 text-xs font-black">
              Dein Platz: {board.own.rank} mit {board.own.score.toLocaleString('de-DE')} Punkten
            </p>
          )}
        </section>
      </div>

      <div className="flex justify-center pb-4">
        <BigButton variant="secondary" onClick={onBack}>
          Zurück
        </BigButton>
      </div>
    </main>
  );
}
