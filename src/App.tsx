import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GachaScreen } from './components/GachaScreen';
import { GameScreen } from './components/GameScreen';
import { LeaderboardModal, type KennelNameResult } from './components/LeaderboardModal';
import { PrepScreen } from './components/PrepScreen';
import { WorldMap, currentStage, formatMultiplier, stageRewardText } from './components/WorldMap';
import { UpgradeScreen, type UpgradeTab } from './components/UpgradeScreen';
import { BoosterPanel } from './components/BoosterPanel';
import { SettingsModal } from './components/SettingsModal';
import { BottomNav, type NavTab } from './components/BottomNav';
import { DojoPanel } from './components/DojoPanel';
import { EncyclopediaModal } from './components/EncyclopediaModal';
import { ComicIntroModal } from './components/ComicIntroModal';
import { TowerModal } from './components/TowerModal';
import { claimAllLore, claimLore, comicDueOnHub, hasSeenComic, markComicSeen, recordEncounters, unclaimedLoreIds } from './game/codex';
import {
  applyTowerReward,
  computeTowerReward,
  milestoneText,
  playableTowerFloor,
  simulateTowerMonthReset,
  syncTowerMonth,
  towerState,
  type TowerReward,
} from './game/tower';
import { FLOOR_MODIFIERS, TOWER_BADGE, getTowerFloor, type TowerFloorDef } from './data/towerFloors';
import { comicForStage, comicForWorld, type ComicId } from './data/comics';
import type { LoreId } from './data/lore';
import {
  FEATURES,
  FEATURE_ORDER,
  stageLabel,
  isFeatureUnlocked,
  loadUnlockAll,
  markAnnounced,
  pendingAnnouncements,
  saveUnlockAll,
  unlockHint,
  type FeatureId,
} from './game/features';
import { boosterCost, type BoosterId } from './game/boosters';
import type { HouseSkinId } from './game/houseSkins';
import { DOG_ORDER, DOG_TAG_INFO, DOG_TAG_ORDER, ENEMIES, getDogDef } from './game/config';
import { DOJO, DOJO_ARENA } from './game/dojo';
import { pullCapsules, type BannerId, type PullResult } from './game/gacha';
import {
  activeForms,
  addLocalClanPoints,
  applyBattleReward,
  applyDojoReport,
  applyEventReward,
  applyArenaResult,
  averageDeckLevel,
  battleAttachment,
  claimClanChest,
  claimSeasonReward,
  computeArenaResult,
  defenseSnapshot,
  foundLocalClan,
  isChestClaimed,
  markAvenged,
  payClanFounding,
  setLocalClan,
  type ClanFounding,
  recordSeasonRun,
  seasonRecordFor,
  setArenaDefense,
  syncArenaRating,
  battleBonuses,
  battleUpgrades,
  buyBoosters,
  buyHouseSkin,
  selectHouseSkin,
  computeBattleReward,
  buyPrestigeUpgrade,
  canPrestige,
  performPrestige,
  prestigeCrystalPreview,
  recommendedDeckLevel,
  donateToShrine,
  isAutoPilotUnlocked,
  nextPlayableStage,
  payRankRewards,
  computeDojoReport,
  computeEventReward,
  createDefaultProgress,
  moveDeckDog,
  renameDeckPreset,
  selectDeckPreset,
  purchaseAttachmentUpgrade,
  purchaseUpgrade,
  redeemSpare,
  selectAttachment,
  setDeck,
  setDogForm,
  setKennelName,
  toggleDeckDog,
  totalDogLevel,
  unlockTrueForm,
  type BattleReward,
  type DojoReport,
  type Progress,
  type UpgradeKey,
} from './game/progress';
import { SoundManager } from './game/SoundManager';
import {
  STAGE_MODIFIERS,
  STAR_LEVEL_INFO,
  isDogAllowedInStage,
  starLabel,
  starStage,
  type StarLevel,
  stageDeckError,
  stageEnemies,
  stageTraitShare,
  stageTraits,
  type ArenaDef,
  type StageDef,
} from './data/stages';
import { ArenaScreen, DefenseRow, type DefenseLogView } from './components/ArenaScreen';
import { SeasonScreen, pendingSeasons } from './components/SeasonScreen';
import { ClanModal, PawCrest } from './components/ClanModal';
import { LiveTicker } from './components/LiveTicker';
import {
  ARENA,
  arenaStage,
  defenseHouseLevel,
  demoDefenseLog,
  isRevengeOpen,
  revengeOpponent,
  type ArenaOpponent,
  type ArenaResult,
  type DefenseLogEntry,
} from './game/arena';
import {
  CLAN,
  chestTierFor,
  chestWeek,
  dojoClanPoints,
  joinDemoClan,
  localClanDetails,
  pointsForWeek,
  type ChestTier,
  type ClanSummary,
  type WeeklyPoints,
} from './game/clan';
import {
  crazedBossDraft,
  dojoWaveDraft,
  mergeTicker,
  trueFormDraft,
  ultraPullDraft,
  type TickerDraft,
  type TickerEvent,
} from './game/ticker';
import { addClanPoints, fetchMyClanSummary, syncClanPrestige } from './lib/clans';
import { postTickerEvent } from './lib/ticker';
import {
  isDogAllowed,
  seasonBonuses,
  seasonDeckError,
  seasonId,
  seasonRule,
  type SeasonReward,
} from './game/season';
import { arenaAttack, fetchDefenseLog, saveDefense, type AttackOutcome } from './lib/arena';

import type { AttachmentId, DogForm, DogId, EnemyId, WorldNumber } from './game/types';
import {
  SUBMIT_COOLDOWN_MS,
  bestDojoRun,
  deckLevelSum,
  submitDojoScore,
  type BestRun,
  type SubmitResult,
} from './lib/leaderboard';
import { AuthModal, CloudConflictDialog } from './components/AuthModal';
import { DailyRewardModal } from './components/DailyRewardModal';
import { PrestigeBadge } from './components/PrestigeBadge';
import { PrestigeModal } from './components/PrestigeModal';
import type { PrestigeUpgradeId } from './game/prestige';
import { EventCalendar } from './components/EventCalendar';
import { EVENT_INFO, WEEKDAY_EVENTS, dojoBoneFactor, weekdayOf, type EventStageDef, type Weekday } from './data/events';
import { DAILY_DAYS, canClaimDaily, claimDaily, localDateString, type DailyClaim } from './game/daily';
import { currentAccount, onAccountChange, signOut, type PlayerAccount } from './lib/auth';
import { isCloudConfigured } from './lib/supabaseClient';
import {
  CloudSync,
  fetchCloudSave,
  loadProgress,
  sameProgress,
  saveProgress,
  type CloudSave,
  type CloudSyncStatus,
} from './storage';

/** Wogegen gekämpft wird: Kampagnen-Stage, Event-Kampf, Dojo, Saison-Dojo oder ein Arena-Gegner. */
type BattleTarget =
  | { kind: 'stage'; stage: StageDef; star: StarLevel }
  | { kind: 'event'; event: EventStageDef }
  | { kind: 'dojo' }
  | { kind: 'season' }
  | { kind: 'arena'; opponent: ArenaOpponent; arena: ArenaDef }
  | { kind: 'tower'; floor: TowerFloorDef };

type Screen =
  | { name: 'map' }
  | { name: 'upgrades'; tab?: UpgradeTab }
  | { name: 'gacha' }
  | { name: 'events' }
  | { name: 'arena' }
  | { name: 'season' }
  | { name: 'prep'; target: BattleTarget }
  | { name: 'battle'; target: BattleTarget; boosters: BoosterId[] };

/** Reiter der Hauptseite; Zwinger und Kapseln sind eigene Bildschirme. */
type HubTab = Extract<NavTab, 'campaign' | 'modes' | 'more'>;

/** Bereiche hinter den Reitern „Modi“ und „Mehr“; ein Reiter öffnet sich mit dem ersten freien Bereich. */
const MODE_FEATURES: ReadonlyArray<FeatureId> = ['dojo', 'tower', 'events', 'arena'];
const MORE_FEATURES: ReadonlyArray<FeatureId> = ['leaderboard', 'clans', 'prestige'];

/** Booster gibt es in Kampagnen-Stages und Event-Kämpfen; Dojo, Saison und Arena bleiben fair. */
function targetAllowsBoosters(target: BattleTarget): boolean {
  return target.kind === 'stage' || target.kind === 'event';
}

function targetKey(target: BattleTarget): string {
  if (target.kind === 'stage') return `${target.stage.id}-star${target.star}`;
  if (target.kind === 'event') return target.event.id;
  if (target.kind === 'arena') return `arena-${target.opponent.id}-${target.opponent.revengeOf ?? 'fight'}`;
  if (target.kind === 'tower') return `tower-${target.floor.floor}`;
  return target.kind;
}

function targetArena(target: BattleTarget): ArenaDef {
  if (target.kind === 'stage') return starStage(target.stage, target.star);
  if (target.kind === 'event') return target.event;
  if (target.kind === 'arena') return target.arena;
  if (target.kind === 'tower') return target.floor;
  return DOJO_ARENA;
}

/** Wohin „Zurück" bzw. das Kampfende führt. */
function targetHome(target: BattleTarget): { screen: Screen; label: string } {
  if (target.kind === 'event') return { screen: { name: 'events' }, label: 'Zum Kalender' };
  if (target.kind === 'arena') return { screen: { name: 'arena' }, label: 'Zur Arena' };
  if (target.kind === 'season') return { screen: { name: 'season' }, label: 'Zur Saison' };
  if (target.kind === 'tower') return { screen: { name: 'map' }, label: 'Zum Turm' };
  return { screen: { name: 'map' }, label: 'Zur Karte' };
}

/** Unterzeile der Prestige-Kachel: Wiedergeburt bereit, aktuelle Stufe oder die Freischalt-Bedingung. */
function prestigeMenuNote(progress: Progress): string {
  if (canPrestige(progress))
    return `Wiedergeburt bereit: +${prestigeCrystalPreview(progress).total.toLocaleString('de-DE')} 💎`;
  if (progress.prestigeLevel > 0) {
    return `Prestige ${progress.prestigeLevel} · 💎 ${progress.alphaCrystals.toLocaleString('de-DE')} · Neue Wiedergeburt ab Stage 6-5`;
  }
  return '🔒 Freigeschaltet nach Stage 6-5 auf 1★';
}

/** Kacheln der Hauptnavigation: gleiche Höhe im Raster; Titel dürfen umbrechen, Unterzeilen werden gekürzt. */
const MENU_TILE =
  'relative flex h-full w-full min-w-0 items-center gap-2 rounded-xl border-4 border-stone-900 px-2.5 py-2 text-left font-black shadow-[0_4px_0_0_#1c1917] transition hover:brightness-110 active:translate-y-1 active:shadow-none sm:px-3 short:py-1.5';
const MENU_TILE_ICON = 'shrink-0 text-2xl short:text-xl';
const MENU_TILE_TITLE = 'block text-sm sm:text-base lg:text-lg short:text-sm';
const MENU_TILE_SUB = 'block truncate text-[10px] sm:text-xs';
const MENU_TILE_ALERT =
  'absolute -right-2 -top-2 grid h-6 w-6 animate-bounce place-items-center rounded-full border-2 border-stone-900 bg-red-500 text-xs font-black text-white';

const NO_REWARD: BattleReward = {
  xp: 0,
  bones: 0,
  firstClear: false,
  unlockedDog: null,
  treasure: null,
  dogTags: {},
};

/** Ton an/aus für die Menüs, oben rechts über jedem Bildschirm. */
/** Grundform einer gesperrten Kachel: wie MENU_TILE, aber gestrichelt, grau und ohne Klick-Effekte. */
const MENU_TILE_LOCKED =
  'relative flex h-full w-full min-w-0 cursor-not-allowed items-center gap-2 rounded-xl border-4 border-dashed border-stone-400 bg-stone-200 px-2.5 py-2 text-left font-black text-stone-500 sm:px-3 short:py-1.5';

/** Gesperrte Menü-Kachel: bleibt sichtbar, mit Schloss und Hinweis, wann sie frei wird. */
function LockedTile({ feature, className = '' }: { feature: FeatureId; className?: string }) {
  const info = FEATURES[feature];
  return (
    <div
      aria-disabled="true"
      title={`${info.name}: ${unlockHint(feature)}`}
      className={`${MENU_TILE_LOCKED} ${className}`}
    >
      <span className={MENU_TILE_ICON} aria-hidden>
        🔒
      </span>
      <span className="min-w-0 leading-tight">
        <span className={MENU_TILE_TITLE}>{info.name}</span>
        <span className={MENU_TILE_SUB}>{unlockHint(feature)}</span>
      </span>
    </div>
  );
}

/** Jubel-Banner für frisch freigeschaltete Bereiche. */
function UnlockBanner({ features, onDone }: { features: ReadonlyArray<FeatureId>; onDone: () => void }) {
  return (
    <div
      role="status"
      className="w-full max-w-6xl animate-[bounce_0.8s_ease-in-out_2] rounded-2xl border-4 border-stone-900 bg-gradient-to-r from-yellow-300 via-orange-300 to-pink-300 p-3 shadow-[0_5px_0_0_#1c1917]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-lg font-black sm:text-xl">🎉 Neu freigeschaltet!</div>
          <ul className="mt-1 flex flex-col gap-0.5">
            {features.map((feature) => (
              <li key={feature} className="text-sm font-bold">
                <span className="font-black">
                  {FEATURES[feature].icon} {FEATURES[feature].name}
                </span>{' '}
                · {FEATURES[feature].description}
              </li>
            ))}
          </ul>
        </div>
        <button
          type="button"
          onClick={onDone}
          className="shrink-0 rounded-xl border-4 border-stone-900 bg-white px-4 py-1.5 text-base font-black shadow-[0_3px_0_0_#1c1917] transition active:translate-y-0.5 active:shadow-none"
        >
          Wuff, super!
        </button>
      </div>
    </div>
  );
}

function MuteButton({ muted, onToggle }: { muted: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={muted ? 'Ton an' : 'Ton aus'}
      title={muted ? 'Ton an' : 'Ton aus'}
      className="grid h-10 w-10 place-items-center rounded-xl border-4 border-stone-900 bg-white text-lg shadow-[0_3px_0_0_#1c1917] transition active:translate-y-0.5 active:shadow-none"
    >
      {muted ? '🔇' : '🔊'}
    </button>
  );
}

export default function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'map' });
  const [sound] = useState(() => new SoundManager());
  const [progress, setProgress] = useState<Progress>(() => loadProgress());
  // Spiegel des aktuellen Stands, damit Ergebnisse synchron verrechnet werden können.
  const progressRef = useRef(progress);

  const [, setMuteVersion] = useState(0);

  /** Meldung über frisch ausgezahlte Knochenpakete des Zwinger-Rangs; null = keine. */
  const [rankToast, setRankToast] = useState<string | null>(null);
  /** In der Kampfvorbereitung gewählte Booster; bezahlt wird erst beim Start. */
  const [boosterChoice, setBoosterChoice] = useState<BoosterId[]>([]);

  /** Speichert einen neuen Stand und zahlt dabei fällige Zwinger-Rang-Pakete automatisch aus. */
  const commit = useCallback((next: Progress) => {
    const payout = payRankRewards(next);
    progressRef.current = payout.progress;
    setProgress(payout.progress);
    saveProgress(payout.progress);
    if (payout.packs.length > 0) {
      const bones = payout.packs.reduce((sum, pack) => sum + pack.amount, 0);
      const rank = payout.packs[payout.packs.length - 1].rank;
      setRankToast(`🏅 Zwinger-Rang ${rank} erreicht: +${bones.toLocaleString('de-DE')} 🦴 Knochenpaket!`);
    }
  }, []);

  // Die Rang-Meldung verschwindet nach ein paar Sekunden von selbst.
  useEffect(() => {
    if (!rankToast) return;
    const timer = window.setTimeout(() => setRankToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [rankToast]);

  // ---------------------------------------------------------------- Event-Kalender
  /** Simulierter Wochentag zum Testen der Events; null = echter Kalender. Wird nicht gespeichert. */
  const [simulatedDay, setSimulatedDay] = useState<Weekday | null>(null);
  const eventDay: Weekday = simulatedDay ?? weekdayOf(new Date());
  const eventDayRef = useRef(eventDay);
  eventDayRef.current = eventDay;

  // ---------------------------------------------------------------- Tagesbelohnung
  const today = localDateString(new Date());
  // Beim Start an einem neuen Kalendertag öffnet sich die Stempelkarte von selbst.
  const [dailyOpen, setDailyOpen] = useState(() => canClaimDaily(progressRef.current, localDateString(new Date())));

  // ---------------------------------------------------------------- Account und Cloud-Save
  const [account, setAccount] = useState<PlayerAccount | null>(null);
  const accountRef = useRef<PlayerAccount | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [prestigeOpen, setPrestigeOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [lexiconOpen, setLexiconOpen] = useState(false);
  const [towerOpen, setTowerOpen] = useState(false);
  /** Story-Comic, den der Spieler über die Weltkarte geöffnet hat. */
  const [comicOpen, setComicOpen] = useState<ComicId | null>(null);
  /** Test-Modus „Alle Menüs sofort entsperren“ (Geräte-Einstellung). */
  const [unlockAll, setUnlockAll] = useState(loadUnlockAll);
  const [mapWorld, setMapWorld] = useState<WorldNumber>(() => currentStage(progressRef.current).world);
  const [mapStar, setMapStar] = useState<StarLevel>(1);
  /** Welcher Reiter der Hauptseite offen ist; bleibt beim Zurückkehren aus Arena, Events und Saison erhalten. */
  const [hubTab, setHubTab] = useState<HubTab>('campaign');
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>({
    state: 'idle',
  });
  const [cloudSync] = useState(() => new CloudSync(setSyncStatus));
  /** Abweichender Cloud-Stand, über den der Spieler noch entscheiden muss. Solange gibt es keinen Upload. */
  const [conflict, setConflict] = useState<CloudSave | null>(null);
  const conflictRef = useRef<CloudSave | null>(null);

  const updateAccount = useCallback((next: PlayerAccount | null) => {
    accountRef.current = next;
    setAccount(next);
    if (!next) {
      conflictRef.current = null;
      setConflict(null);
      setSyncStatus({ state: 'idle' });
    }
  }, []);

  const showConflict = useCallback((next: CloudSave | null) => {
    conflictRef.current = next;
    setConflict(next);
  }, []);

  /** Geplanter zweiter Versuch, nachdem der Server wegen des 45-Sekunden-Limits abgelehnt hat. */
  const retryTimerRef = useRef<number | null>(null);

  /**
   * Reicht einen Dojo-Durchgang über submit_dojo_score ein (Allzeit-Liste, mit seasonId auch die Saison),
   * sofern angemeldet und ein Zwinger-Name gewählt ist. Greift das Rate-Limit, folgt ein zweiter Versuch
   * nach Ablauf der Sperre. null ohne Konto oder Namen; wirft bei Netzwerkfehlern.
   */
  const submitRun = useCallback(
    async (next: Progress, run: BestRun, season: string | null): Promise<SubmitResult | null> => {
      if (!accountRef.current || !next.kennelName) return null;
      const result = await submitDojoScore({
        name: next.kennelName,
        run,
        seasonId: season,
        deckLevel: deckLevelSum(next, run.deck),
        prestige: next.prestigeLevel,
      });
      if (result.status === 'rate_limited' && retryTimerRef.current === null) {
        retryTimerRef.current = window.setTimeout(() => {
          retryTimerRef.current = null;
          const latest = progressRef.current;
          if (!accountRef.current || !latest.kennelName) return;
          void submitDojoScore({
            name: latest.kennelName,
            run,
            seasonId: season,
            deckLevel: deckLevelSum(latest, run.deck),
            prestige: latest.prestigeLevel,
          }).catch(() => undefined);
        }, SUBMIT_COOLDOWN_MS + 1000);
      }
      return result;
    },
    [],
  );

  useEffect(
    () => () => {
      if (retryTimerRef.current !== null) window.clearTimeout(retryTimerRef.current);
    },
    [],
  );

  /** Trägt den Dojo-Rekord des Spielstands in die globale Bestenliste ein (auch für Namensänderungen). */
  const uploadBestScore = useCallback(
    async (next: Progress): Promise<SubmitResult | null> => {
      const best = bestDojoRun(next);
      return best ? submitRun(next, best, null) : null;
    },
    [submitRun],
  );

  /**
   * Lädt den aktuellen Stand im Hintergrund hoch, sofern angemeldet und kein Konflikt offen ist.
   * Hochgeladen wird immer der zuletzt gespeicherte Stand, inklusive automatisch ausgezahlter Rang-Pakete.
   */
  const syncCloud = useCallback(() => {
    const current = accountRef.current;
    if (current && !conflictRef.current) cloudSync.push(current.id, progressRef.current);
  }, [cloudSync]);

  /** Nach dem Login: Cloud leer → hochladen, gleich → nichts tun, verschieden → Spieler fragen. */
  const reconcileWithCloud = useCallback(
    async (target: PlayerAccount) => {
      setSyncStatus({ state: 'syncing' });
      try {
        const cloud = await fetchCloudSave(target.id);
        if (accountRef.current?.id !== target.id) return;
        // Ein offline erspielter Rekord landet nach dem Login in der Bestenliste.
        void uploadBestScore(progressRef.current).catch(() => undefined);
        if (!cloud) cloudSync.push(target.id, progressRef.current);
        else if (sameProgress(cloud.progress, progressRef.current)) {
          setSyncStatus({ state: 'synced', updatedAt: cloud.updatedAt });
        } else {
          setSyncStatus({ state: 'idle' });
          showConflict(cloud);
        }
      } catch {
        setSyncStatus({ state: 'error' });
      }
    },
    [cloudSync, showConflict, uploadBestScore],
  );

  // Gespeicherte Sitzung wiederherstellen und An-/Abmeldungen (auch aus anderen Tabs) verfolgen.
  useEffect(() => {
    if (!isCloudConfigured) return;
    let active = true;
    void currentAccount().then((restored) => {
      if (!active || !restored) return;
      updateAccount(restored);
      void reconcileWithCloud(restored);
    });
    const unsubscribe = onAccountChange((changed) => {
      if (!changed) updateAccount(null);
      else if (accountRef.current?.id !== changed.id) {
        updateAccount(changed);
        void reconcileWithCloud(changed);
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [reconcileWithCloud, updateAccount]);

  const handleSignedIn = useCallback(
    (signedIn: PlayerAccount) => {
      setAuthOpen(false);
      if (accountRef.current?.id === signedIn.id) return;
      updateAccount(signedIn);
      void reconcileWithCloud(signedIn);
    },
    [reconcileWithCloud, updateAccount],
  );

  const handleSignOut = useCallback(async () => {
    await signOut();
    updateAccount(null);
  }, [updateAccount]);

  const handleUseCloud = useCallback(() => {
    const cloud = conflictRef.current;
    if (!cloud) return;
    commit(cloud.progress);
    showConflict(null);
    setSyncStatus({ state: 'synced', updatedAt: cloud.updatedAt });
    if (canClaimDaily(cloud.progress, localDateString(new Date()))) setDailyOpen(true);
  }, [commit, showConflict]);

  const handleUseLocal = useCallback(() => {
    showConflict(null);
    syncCloud();
  }, [showConflict, syncCloud]);

  const handleClaimDaily = useCallback((): DailyClaim | null => {
    const result = claimDaily(progressRef.current, localDateString(new Date()));
    if (!result) return null;
    commit(result.progress);
    syncCloud();
    sound.unlock();
    if (result.claim.reward.day === DAILY_DAYS) sound.capsuleOpen('ultra');
    else sound.handle({ type: 'upgrade' });
    return result.claim;
  }, [commit, sound, syncCloud]);

  // Der erste Klick irgendwo schaltet den AudioContext frei; jeder Knopf klickt hörbar.
  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      sound.unlock();
      if (event.target instanceof Element && event.target.closest('button')) sound.click();
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [sound]);

  const toggleMute = useCallback(() => {
    sound.muted = !sound.muted;
    setMuteVersion((version) => version + 1);
  }, [sound]);

  const rankToastView = rankToast && (
    <div
      role="status"
      className="fixed left-1/2 top-4 z-[60] -translate-x-1/2 animate-bounce rounded-xl border-4 border-stone-900 bg-yellow-300 px-4 py-2 text-center text-sm font-black text-stone-900 shadow-[0_4px_0_0_#1c1917]"
    >
      {rankToast}
    </div>
  );

  /** Feste Kopfleiste der Unterseiten: Zurück immer erreichbar, ohne ans Seitenende zu scrollen. */
  const topBar = (label: string, onBack: () => void) => (
    <div className="sticky top-0 z-30 flex w-full items-center justify-between gap-2 border-b-2 border-stone-900/15 bg-amber-50/95 px-3 py-2 backdrop-blur sm:px-4 short:py-1">
      {rankToastView}
      <button
        type="button"
        onClick={onBack}
        className="rounded-xl border-4 border-stone-900 bg-white px-3 py-1 text-sm font-black text-stone-900 shadow-[0_3px_0_0_#1c1917] transition hover:bg-stone-100 active:translate-y-0.5 active:shadow-none"
      >
        ← {label}
      </button>
      <MuteButton muted={sound.muted} onToggle={toggleMute} />
    </div>
  );
  const backToMap = () => setScreen({ name: 'map' });

  // ---------------------------------------------------------------- Live-Ticker, Rudel und Verteidigungs-Log

  /** Eigene Ticker-Meldungen, die nur lokal laufen (ohne Anmeldung oder wenn der Upload scheitert). */
  const [ownTicker, setOwnTicker] = useState<TickerEvent[]>([]);
  const [clanOpen, setClanOpen] = useState(false);
  /** Test-Schalter „Sonntag simulieren" für die Rudel-Truhe; wird nicht gespeichert. */
  const [simulateSunday, setSimulateSunday] = useState(false);
  /** Eigenes Online-Rudel für den Hauptmenü-Knopf; null = in keinem Rudel oder nicht geladen. */
  const [cloudClan, setCloudClan] = useState<{ clan: ClanSummary; own: WeeklyPoints; weekly: WeeklyPoints } | null>(null);
  /** Echte Angriffe aus dem Kampflog; null, solange nicht geladen. */
  const [remoteLog, setRemoteLog] = useState<DefenseLogEntry[] | null>(null);
  const [remoteLogFailed, setRemoteLogFailed] = useState(false);

  /** Meldet einen großen Erfolg im Ticker: online für alle, sonst nur im eigenen Ticker. */
  const publishTicker = useCallback((draft: TickerDraft | null) => {
    if (!draft) return;
    const current = progressRef.current;
    const user = accountRef.current;
    const local: TickerEvent = {
      id: `local-${Date.now()}-${draft.kind}`,
      name: current.kennelName || 'Du',
      ...draft,
      createdAt: new Date().toISOString(),
    };
    const showLocally = () => setOwnTicker((list) => mergeTicker(list, [local]));
    if (isCloudConfigured && user && current.kennelName) {
      void postTickerEvent(user.id, current.kennelName, draft).catch(showLocally);
    } else {
      showLocally();
    }
  }, []);

  const refreshClan = useCallback(() => {
    const user = accountRef.current;
    if (!isCloudConfigured || !user) {
      setCloudClan(null);
      return;
    }
    void fetchMyClanSummary(user.id, new Date())
      .then((summary) => {
        if (accountRef.current?.id === user.id) setCloudClan(summary);
      })
      .catch(() => undefined);
  }, []);

  const refreshDefenseLog = useCallback(() => {
    const user = accountRef.current;
    if (!isCloudConfigured || !user) {
      setRemoteLog(null);
      setRemoteLogFailed(false);
      return;
    }
    void fetchDefenseLog(user.id)
      .then((entries) => {
        if (accountRef.current?.id !== user.id) return;
        setRemoteLog(entries);
        setRemoteLogFailed(false);
      })
      .catch(() => {
        if (accountRef.current?.id === user.id) setRemoteLogFailed(true);
      });
  }, []);

  /**
   * Rudel-Punkte aus Kampagne und Dojo: angemeldet meldet der Server sie dem Online-Rudel,
   * sonst landen sie im lokalen Rudel des Spielstands. Liefert den (ggf. ergänzten) Spielstand.
   */
  const withClanPoints = useCallback(
    (next: Progress, source: 'campaign' | 'dojo', value: number, points: number): Progress => {
      if (points <= 0) return next;
      if (isCloudConfigured && accountRef.current) {
        void addClanPoints(source, value)
          .then(() => refreshClan())
          .catch(() => undefined);
        return next;
      }
      return addLocalClanPoints(next, points, new Date());
    },
    [refreshClan],
  );

  // Bei An- und Abmeldung: Rudel und Kampflog des Kontos laden.
  const accountId = account?.id ?? null;
  useEffect(() => {
    refreshClan();
    refreshDefenseLog();
  }, [accountId, refreshClan, refreshDefenseLog]);

  // Zurück im Hauptmenü oder in der Arena: neue Angriffe und Punkte nachladen.
  useEffect(() => {
    if (screen.name === 'map' || screen.name === 'arena') {
      refreshDefenseLog();
      refreshClan();
    }
  }, [screen.name, refreshClan, refreshDefenseLog]);

  const handleBattleEnd = useCallback(
    (
      stage: StageDef,
      star: StarLevel,
      won: boolean,
      enemyBaseHpRatio: number,
      boosters: ReadonlyArray<BoosterId>,
    ): BattleReward => {
      const current = progressRef.current;
      const reward = computeBattleReward(current, stage, won, enemyBaseHpRatio, Math.random, star, boosters);
      let next = applyBattleReward(current, stage.id, won, reward, star);
      if (won) next = withClanPoints(next, 'campaign', 0, CLAN.campaignWin);
      commit(next);
      if (won) syncCloud();
      return reward;
    },
    [commit, syncCloud, withClanPoints],
  );

  const handleEventEnd = useCallback(
    (event: EventStageDef, won: boolean, enemyBaseHpRatio: number): BattleReward => {
      const current = progressRef.current;
      const reward = computeEventReward(current, event, won, enemyBaseHpRatio);
      const next = applyEventReward(current, reward);
      commit(next);
      if (won) syncCloud();
      if (reward.unlockedDog) sound.capsuleOpen('ultra');
      if (won && event.kind === 'crazedBoss' && event.boss) publishTicker(crazedBossDraft(ENEMIES[event.boss].name));
      return reward;
    },
    [commit, sound, syncCloud, publishTicker],
  );

  // ---------------------------------------------------------------- Kratzbaum-Turm, Lexikon und Comics

  const handleTowerEnd = useCallback(
    (floor: TowerFloorDef, won: boolean, enemyBaseHpRatio: number): TowerReward => {
      const now = new Date();
      const current = progressRef.current;
      const reward = computeTowerReward(current, floor, won, enemyBaseHpRatio, now);
      commit(applyTowerReward(current, floor, won, reward, now));
      if (won) syncCloud();
      if (reward.milestone) {
        sound.capsuleOpen(reward.milestone.badge ? 'ultra' : 'super');
        setRankToast(
          reward.newBadge
            ? `${TOWER_BADGE.icon} Turm bezwungen! Abzeichen „${TOWER_BADGE.name}“ erhalten: ${milestoneText(reward.milestone)}`
            : `🏁 Meilenstein Etage ${floor.floor}: ${milestoneText(reward.milestone)}`,
        );
      }
      return reward;
    },
    [commit, sound, syncCloud],
  );

  const openTower = useCallback(() => {
    const synced = syncTowerMonth(progressRef.current, new Date());
    if (synced !== progressRef.current) commit(synced);
    setTowerOpen(true);
  }, [commit]);

  const handleSimulateTowerReset = useCallback(() => {
    commit(simulateTowerMonthReset(progressRef.current, new Date()));
  }, [commit]);

  const handleEncounter = useCallback(
    (enemies: EnemyId[]) => {
      const next = recordEncounters(progressRef.current, enemies);
      if (next !== progressRef.current) commit(next);
    },
    [commit],
  );

  const handleClaimLore = useCallback(
    (id: LoreId) => {
      const next = claimLore(progressRef.current, id);
      if (!next) return;
      sound.unlock();
      sound.handle({ type: 'upgrade' });
      commit(next);
      syncCloud();
    },
    [commit, sound, syncCloud],
  );

  const handleClaimAllLore = useCallback(() => {
    const { progress: next, count } = claimAllLore(progressRef.current);
    if (count === 0) return;
    sound.unlock();
    sound.capsuleOpen(count >= 10 ? 'ultra' : 'super');
    commit(next);
    syncCloud();
  }, [commit, sound, syncCloud]);

  const handleComicDone = useCallback(
    (id: ComicId) => {
      commit(markComicSeen(progressRef.current, id));
      setComicOpen(null);
    },
    [commit],
  );

  /** Verlässt Kampf oder Vorbereitung; aus dem Turm geht es zurück ins Turm-Fenster. */
  const leaveTarget = useCallback((target: BattleTarget) => {
    setScreen(targetHome(target).screen);
    if (target.kind === 'tower') {
      setHubTab('modes');
      setTowerOpen(true);
    }
  }, []);

  // ---------------------------------------------------------------- Zwinger-Arena

  const handleSetArenaDefense = useCallback(
    (defense: DogId[]) => {
      const next = setArenaDefense(progressRef.current, defense);
      if (next) commit(next);
    },
    [commit],
  );

  const handleArenaRatingSynced = useCallback(
    (rating: number) => {
      const next = syncArenaRating(progressRef.current, rating);
      if (next !== progressRef.current) commit(next);
    },
    [commit],
  );

  /**
   * Wertet einen Arena-Kampf: angemeldet über den Server (Kampflog, Rache und Rudel-Punkte inklusive;
   * der Server lehnt ab, wenn kein Team hochgeladen ist), sonst lokal mit Demo-Log und lokalem Rudel.
   * Danach wird das eigene Team mit den aktuellen Leveln neu hochgeladen.
   */
  const handleArenaEnd = useCallback(
    async (opponent: ArenaOpponent, won: boolean): Promise<ArenaResult> => {
      const revengeOf = opponent.revengeOf ?? null;
      const revenge = revengeOf !== null;
      const demoRevenge = revenge && opponent.ai;
      const current = accountRef.current;
      let outcome: AttackOutcome | null = null;
      if (isCloudConfigured && current) {
        try {
          const attacker = progressRef.current;
          outcome = await arenaAttack(
            opponent.ai ? null : opponent.id,
            won,
            defenseSnapshot(attacker, attacker.deck),
            demoRevenge ? null : revengeOf,
          );
        } catch {
          outcome = null;
        }
      }
      const latest = progressRef.current;
      const localClanPoints = won && !outcome && !(isCloudConfigured && current) ? (revenge ? CLAN.revengeWin : CLAN.arenaWin) : 0;
      const clanPoints = outcome ? outcome.clanPoints : latest.localClan ? localClanPoints : 0;
      const result = computeArenaResult(latest, opponent.rating, won, outcome?.rating ?? null, revenge, clanPoints);
      let next = applyArenaResult(latest, result);
      if (localClanPoints > 0) next = addLocalClanPoints(next, localClanPoints, new Date());
      if (demoRevenge && won && revengeOf) next = markAvenged(next, revengeOf);
      commit(next);
      syncCloud();
      if (outcome && current && next.kennelName && next.arenaDefense.length > 0) {
        void saveDefense(current.id, next.kennelName, defenseSnapshot(next), next.prestigeLevel).catch(() => undefined);
      }
      if (outcome) {
        refreshDefenseLog();
        refreshClan();
      }
      return result;
    },
    [commit, syncCloud, refreshDefenseLog, refreshClan],
  );

  // ---------------------------------------------------------------- Dojo-Saisons

  const handleClaimSeason = useCallback(
    (season: string, reward: SeasonReward) => {
      const next = claimSeasonReward(progressRef.current, season, reward);
      if (!next) return;
      sound.unlock();
      sound.capsuleOpen(reward.tier === 'top10' ? 'ultra' : 'super');
      commit(next);
      syncCloud();
    },
    [commit, sound, syncCloud],
  );

  // ---------------------------------------------------------------- Rudel-Clans

  const handleFoundLocalClan = useCallback(
    (founding: ClanFounding): string | null => {
      const next = foundLocalClan(progressRef.current, founding, new Date(), `own-${Date.now()}`);
      if (!next) return `Gründen nicht möglich. Prüfe Name, Kürzel und ob du ${CLAN.foundingCost} Goldene Knochen hast.`;
      sound.unlock();
      sound.handle({ type: 'upgrade' });
      commit(next);
      syncCloud();
      return null;
    },
    [commit, sound, syncCloud],
  );

  const handlePayClanFounding = useCallback(() => {
    const next = payClanFounding(progressRef.current);
    if (!next) return;
    sound.unlock();
    sound.handle({ type: 'upgrade' });
    commit(next);
    syncCloud();
  }, [commit, sound, syncCloud]);

  const handleJoinLocalClan = useCallback(
    (clan: ClanSummary) => {
      const next = setLocalClan(progressRef.current, joinDemoClan(clan, new Date()));
      commit(next);
      syncCloud();
    },
    [commit, syncCloud],
  );

  const handleLeaveLocalClan = useCallback(() => {
    const next = setLocalClan(progressRef.current, null);
    commit(next);
    syncCloud();
  }, [commit, syncCloud]);

  const handleClaimClanChest = useCallback(
    (week: string, tier: ChestTier): boolean => {
      const next = claimClanChest(progressRef.current, week, tier);
      if (!next) return false;
      sound.unlock();
      sound.capsuleOpen(tier >= 4 ? 'ultra' : 'super');
      commit(next);
      syncCloud();
      return true;
    },
    [commit, sound, syncCloud],
  );

  const handleDojoEnd = useCallback(
    (score: number, wave: number, season = false): DojoReport => {
      const current = progressRef.current;
      const report = computeDojoReport(
        current,
        score,
        wave,
        current.deck,
        new Date().toISOString(),
        dojoBoneFactor(eventDayRef.current),
      );
      let next = withClanPoints(applyDojoReport(current, report), 'dojo', report.score, dojoClanPoints(report.score));
      const run: BestRun = {
        score: report.score,
        wave,
        deck: [...current.deck],
      };
      const week = season ? seasonId(new Date()) : null;
      if (week) next = recordSeasonRun(next, { season: week, ...run });
      commit(next);
      // Ein Dojo-Durchgang endet immer mit Wertung und Belohnung, daher wie ein Sieg synchronisieren.
      syncCloud();
      // Saison-Lauf oder neuer persönlicher Rekord: ein geprüfter Upload für Allzeit- und Saison-Liste.
      // Scheitert er, holt das nächste Öffnen der Bestenliste den Allzeit-Rekord nach.
      if (week || report.newHighscore) void submitRun(next, run, week).catch(() => undefined);
      publishTicker(dojoWaveDraft(wave));
      return report;
    },
    [commit, syncCloud, submitRun, withClanPoints, publishTicker],
  );

  const handleSetKennelName = useCallback(
    async (name: string): Promise<KennelNameResult> => {
      const next = setKennelName(progressRef.current, name);
      if (!next)
        return {
          saved: false,
          message: 'Dieser Zwinger-Name ist nicht erlaubt.',
        };
      commit(next);
      syncCloud();
      try {
        const result = await uploadBestScore(next);
        switch (result?.status) {
          case 'rate_limited':
            return {
              saved: true,
              message: 'Name gespeichert. Die Online-Bestenliste übernimmt ihn in etwa einer Minute.',
            };
          case 'rejected':
            return {
              saved: true,
              message: 'Name gespeichert, aber die Bestenliste hat deinen Rekord nicht angenommen.',
            };
          case 'skipped':
            return {
              saved: true,
              message: 'Name gespeichert. Online erscheint er mit deinem nächsten Dojo-Rekord.',
            };
          default:
            return { saved: true, message: null };
        }
      } catch {
        return {
          saved: true,
          message: 'Name gespeichert, aber die Bestenliste ist gerade nicht erreichbar.',
        };
      }
    },
    [commit, syncCloud, uploadBestScore],
  );

  /**
   * Alpha-Wiedergeburt: setzt den Durchlauf zurück, schreibt die Kristalle gut und trägt die neue
   * Prestige-Stufe online in Bestenliste, Arena-Team und Rudel ein. Liefert die Kristalle oder null.
   */
  const handlePrestige = useCallback((): number | null => {
    const before = progressRef.current;
    const gained = prestigeCrystalPreview(before).total;
    const next = performPrestige(before);
    if (!next) return null;
    sound.unlock();
    sound.capsuleOpen('ultra');
    commit(next);
    syncCloud();
    setMapWorld(1);
    setMapStar(1);
    const current = accountRef.current;
    if (current) {
      void uploadBestScore(next).catch(() => undefined);
      void syncClanPrestige(current.id, next.prestigeLevel).catch(() => undefined);
      if (next.kennelName && next.arenaDefense.length > 0) {
        void saveDefense(current.id, next.kennelName, defenseSnapshot(next), next.prestigeLevel).catch(() => undefined);
      }
    }
    return gained;
  }, [commit, sound, syncCloud, uploadBestScore]);

  const handleBuyPrestigeUpgrade = useCallback(
    (id: PrestigeUpgradeId) => {
      const next = buyPrestigeUpgrade(progressRef.current, id);
      if (!next) return;
      sound.unlock();
      sound.handle({ type: 'upgrade' });
      commit(next);
      syncCloud();
    },
    [commit, sound, syncCloud],
  );

  const handleDonate = useCallback(
    (amount: number) => {
      const next = donateToShrine(progressRef.current, amount);
      if (!next) return;
      sound.unlock();
      sound.capsuleOpen('super');
      commit(next);
      syncCloud();
    },
    [commit, sound, syncCloud],
  );

  /** Kauft einen Hütten-Skin (und rüstet ihn aus) oder rüstet einen bereits gekauften aus. */
  const handleHouseSkin = useCallback(
    (id: HouseSkinId) => {
      const current = progressRef.current;
      if (current.houseSkins.includes(id)) {
        const next = selectHouseSkin(current, id);
        if (next) commit(next);
        return;
      }
      const next = buyHouseSkin(current, id);
      if (!next) return;
      sound.unlock();
      sound.capsuleOpen('super');
      commit(next);
      syncCloud();
    },
    [commit, sound, syncCloud],
  );

  /** Bezahlt die gewählten Booster und startet den Kampf; ohne genug Knochen passiert nichts. */
  const handleStartBattle = useCallback(
    (target: BattleTarget, boosters: BoosterId[]) => {
      const chosen = targetAllowsBoosters(target) ? boosters : [];
      if (chosen.length > 0) {
        const next = buyBoosters(progressRef.current, chosen, target.kind === 'stage');
        if (!next) return;
        commit(next);
        syncCloud();
      }
      sound.unlock();
      setBoosterChoice([]);
      setScreen({ name: 'battle', target, boosters: chosen });
    },
    [commit, sound, syncCloud],
  );

  const handlePurchase = useCallback(
    (key: UpgradeKey) => {
      const next = purchaseUpgrade(progressRef.current, key);
      if (next) {
        sound.unlock();
        sound.handle({ type: 'upgrade' });
        commit(next);
      }
    },
    [commit, sound],
  );

  const handleSetForm = useCallback(
    (id: DogId, form: DogForm) => {
      const next = setDogForm(progressRef.current, id, form);
      if (next) commit(next);
    },
    [commit],
  );

  const handleUnlockTrueForm = useCallback(
    (id: DogId) => {
      const next = unlockTrueForm(progressRef.current, id);
      if (next) {
        sound.unlock();
        sound.capsuleOpen('ultra');
        commit(next);
        syncCloud();
        publishTicker(trueFormDraft(id, totalDogLevel(next, id)));
      }
    },
    [commit, sound, syncCloud, publishTicker],
  );

  const handleUpgradeAttachment = useCallback(
    (id: AttachmentId) => {
      const next = purchaseAttachmentUpgrade(progressRef.current, id);
      if (next) {
        sound.unlock();
        sound.handle({ type: 'upgrade' });
        commit(next);
      }
    },
    [commit, sound],
  );

  const handleSelectAttachment = useCallback(
    (id: AttachmentId) => {
      commit(selectAttachment(progressRef.current, id));
    },
    [commit],
  );

  const handleToggleDeck = useCallback(
    (id: DogId) => {
      const next = toggleDeckDog(progressRef.current, id);
      if (next) commit(next);
    },
    [commit],
  );

  const handleSetDeck = useCallback(
    (deck: DogId[]) => {
      const next = setDeck(progressRef.current, deck);
      if (next) commit(next);
    },
    [commit],
  );

  const handleSelectPreset = useCallback(
    (index: number) => {
      const next = selectDeckPreset(progressRef.current, index);
      if (next && next !== progressRef.current) commit(next);
    },
    [commit],
  );

  const handleRenamePreset = useCallback(
    (index: number, name: string) => {
      const next = renameDeckPreset(progressRef.current, index, name);
      if (next) commit(next);
    },
    [commit],
  );

  const handleUnlockAll = useCallback((on: boolean) => {
    saveUnlockAll(on);
    setUnlockAll(on);
  }, []);

  /** Ob ein Bereich frei ist: durch Fortschritt oder den Test-Modus. */
  const unlocked = useCallback(
    (feature: FeatureId) => isFeatureUnlocked(progress, feature, unlockAll),
    [progress, unlockAll],
  );

  const handleMoveDeck = useCallback(
    (id: DogId, direction: -1 | 1) => {
      const next = moveDeckDog(progressRef.current, id, direction);
      if (next) commit(next);
    },
    [commit],
  );

  const handlePull = useCallback(
    (kind: 'single' | 'multi', banner: BannerId): PullResult[] | null => {
      const outcome = pullCapsules(progressRef.current, kind, Math.random, banner, new Date());
      if (!outcome) return null;
      // Sofort speichern, damit bezahlte Kapseln nie verloren gehen.
      commit(outcome.progress);
      syncCloud();
      publishTicker(ultraPullDraft(outcome.results.map((result) => result.id)));
      return outcome.results;
    },
    [commit, syncCloud, publishTicker],
  );

  const handleRedeem = useCallback(
    (id: DogId, choice: 'level' | 'xp') => {
      const next = redeemSpare(progressRef.current, id, choice);
      if (next) {
        sound.unlock();
        sound.handle({ type: 'upgrade' });
        commit(next);
      }
    },
    [commit, sound],
  );

  // Der Konflikt-Dialog erscheint auf jedem Menü-Bildschirm; im Kampf wartet er bis zum Menü.
  const conflictDialog = conflict && (
    <CloudConflictDialog
      local={progress}
      cloud={conflict}
      onUseCloud={handleUseCloud}
      onUseLocal={handleUseLocal}
    />
  );

  // Verteidigungs-Log: angemeldet echte Angriffe aus Supabase, sonst Demo-Angriffe von KI-Rudeln.
  const cloudUser = isCloudConfigured && account !== null;
  const { arenaDefense, arenaRating, arenaAvenged } = progress;
  const deckLevel = averageDeckLevel(progress);
  const demoLogEntries = useMemo(() => {
    if (arenaDefense.length === 0) return [];
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return demoDefenseLog(today, start, arenaRating, deckLevel, arenaAvenged);
  }, [today, arenaDefense, arenaRating, deckLevel, arenaAvenged]);
  const defenseLog: DefenseLogView | null =
    cloudUser && !remoteLogFailed
      ? remoteLog === null
        ? null
        : { entries: remoteLog, demo: false, note: null, canLogin: false }
      : {
          entries: demoLogEntries,
          demo: true,
          canLogin: isCloudConfigured && !account,
          note: !isCloudConfigured
            ? 'Offline-Modus: Demo-Angriffe von KI-Rudeln, jeden Tag neue.'
            : account
              ? 'Das Kampflog ist gerade nicht erreichbar, du siehst Demo-Angriffe.'
              : 'Demo-Angriffe von KI-Rudeln. Melde dich an, um echte Angriffe auf deinen Zwinger zu sehen.',
        };
  const openRevenges = defenseLog ? defenseLog.entries.filter(isRevengeOpen).length : 0;

  const spareCount = DOG_ORDER.reduce((sum, id) => sum + progress.spares[id], 0);
  const dailyReady = canClaimDaily(progress, today);
  const seasonRewardReady = pendingSeasons(progress, new Date()).length > 0;
  const prestigeReady = canPrestige(progress) && unlocked('prestige');
  const announcements = pendingAnnouncements(progress);
  // Rudel-Knopf: online das Server-Rudel, sonst das lokale; Badge, wenn die Sonntags-Truhe bereitsteht.
  const localClanView = !cloudUser && progress.localClan
    ? localClanDetails(progress.localClan, progress.kennelName || 'Du', new Date(), simulateSunday, progress.prestigeLevel)
    : null;
  const clanView = cloudUser
    ? cloudClan
    : localClanView
      ? {
          clan: localClanView,
          weekly: localClanView.weekly,
          own: localClanView.ownWeekly,
        }
      : null;
  const clanChestWeek = chestWeek(new Date(), simulateSunday);
  const clanChestReady =
    clanView !== null &&
    clanChestWeek !== null &&
    !isChestClaimed(progress, clanChestWeek) &&
    chestTierFor(pointsForWeek(clanView.weekly, clanChestWeek)) > 0 &&
    pointsForWeek(clanView.own, clanChestWeek) >= CLAN.minOwnPoints;
  const cloudLabel = account
    ? syncStatus.state === 'syncing'
      ? '☁️ Synchronisiere …'
      : syncStatus.state === 'error'
        ? '☁️ ⚠ Sync-Fehler'
        : `☁️ ${account.email}`
    : '☁️ Account / Cloud-Save';

  // ---------------------------------------------------------------- Untere Navigationsleiste
  /** Hinweis „ab 1-5“ für einen Reiter, solange keiner seiner Bereiche frei ist; sonst undefined. */
  const tabLock = (features: ReadonlyArray<FeatureId>): string | undefined => {
    if (features.some((id) => unlocked(id))) return undefined;
    const first = FEATURE_ORDER.find((id) => features.includes(id));
    return first ? `ab ${stageLabel(FEATURES[first].stage)}` : undefined;
  };
  const navLocked: Partial<Record<NavTab, string>> = {
    gacha: tabLock(['gacha']),
    modes: tabLock(MODE_FEATURES),
    more: tabLock(MORE_FEATURES),
  };
  const navBadges: Partial<Record<NavTab, boolean>> = {
    gacha: spareCount > 0,
    modes: (unlocked('arena') && openRevenges > 0) || (unlocked('dojo') && seasonRewardReady),
    more: (unlocked('clans') && clanChestReady) || prestigeReady,
  };
  const selectNav = (tab: NavTab) => {
    if (tab === 'kennel') setScreen({ name: 'upgrades' });
    else if (tab === 'gacha') setScreen({ name: 'gacha' });
    else {
      setHubTab(tab);
      setScreen({ name: 'map' });
    }
    window.scrollTo(0, 0);
  };
  const bottomNav = (active: NavTab) => <BottomNav active={active} badges={navBadges} locked={navLocked} onSelect={selectNav} />;

  if (screen.name === 'battle') {
    const target = screen.target;
    const home = targetHome(target);
    const rule = seasonRule(new Date());
    const mode = target.kind === 'dojo' || target.kind === 'season' ? 'DOJO' : target.kind === 'arena' ? 'ARENA' : 'CAMPAIGN';
    // Nach einem Sieg ist die nächste Stage schon freigeschaltet, weil der Sieg sofort gespeichert wird.
    const nextStage = target.kind === 'stage' ? nextPlayableStage(progress, target.stage.id, target.star) : null;
    // Turm: Nach einem Sieg steht die nächste Etage schon im Spielstand.
    const towerNext = target.kind === 'tower' ? playableTowerFloor(progress, new Date()) : null;
    const nextTowerFloor = towerNext && target.kind === 'tower' && towerNext.floor > target.floor.floor ? towerNext : null;
    return (
      <main className="min-h-screen bg-amber-50">
        {rankToastView}
        <GameScreen
          key={targetKey(target)}
          sound={sound}
          mode={mode}
          stage={targetArena(target)}
          upgrades={battleUpgrades(progress)}
          deck={progress.deck}
          forms={activeForms(progress)}
          bonuses={target.kind === 'season' ? seasonBonuses(rule, battleBonuses(progress)) : battleBonuses(progress)}
          attachment={battleAttachment(progress)}
          arenaDefense={target.kind === 'arena' ? target.opponent.defense : undefined}
          boosters={screen.boosters}
          houseSkin={progress.houseSkin}
          newGamePlus={target.kind === 'stage' ? progress.prestigeLevel : undefined}
          autoPilotAvailable={isAutoPilotUnlocked(progress, unlockAll)}
          onBattleEnd={(won, ratio, boosters) => {
            if (target.kind === 'stage') return handleBattleEnd(target.stage, target.star, won, ratio, boosters);
            if (target.kind === 'event') return handleEventEnd(target.event, won, ratio);
            if (target.kind === 'tower') return handleTowerEnd(target.floor, won, ratio);
            return NO_REWARD;
          }}
          onEncounter={handleEncounter}
          onDojoEnd={(score, wave) => handleDojoEnd(score, wave, target.kind === 'season')}
          onArenaEnd={target.kind === 'arena' ? (won) => handleArenaEnd(target.opponent, won) : undefined}
          exitLabel={home.label}
          onExit={() => leaveTarget(target)}
          onNext={
            nextStage && target.kind === 'stage'
              ? () => setScreen({ name: 'prep', target: { kind: 'stage', stage: nextStage, star: target.star } })
              : nextTowerFloor
                ? () => setScreen({ name: 'prep', target: { kind: 'tower', floor: nextTowerFloor } })
                : undefined
          }
          nextLabel={
            nextStage
              ? `Nächstes Level: ${nextStage.world}-${nextStage.number}`
              : nextTowerFloor
                ? `Nächste Etage: ${nextTowerFloor.floor}`
                : undefined
          }
        />
      </main>
    );
  }

  if (screen.name === 'prep') {
    const target = screen.target;
    const arena = targetArena(target);
    const home = targetHome(target);
    const forms = activeForms(progress);
    const rule = seasonRule(new Date());
    let title: string;
    let subtitle: string;
    let info: string;
    let startLabel = 'Kampf starten';
    if (target.kind === 'stage') {
      const { stage, star } = target;
      title = `Stage ${stage.world}-${stage.number} ${starLabel(star)} · ${stage.name}`;
      subtitle =
        star === 1
          ? stage.subtitle
          : `${stage.subtitle} Auf ${star}★ haben alle Gegner ${formatMultiplier(STAR_LEVEL_INFO[star].enemyMultiplier)} HP und Angriff und rücken schneller an.`;
      info = `${stageRewardText(progress, stage, star)} · Empfohlen: Ø Level ${recommendedDeckLevel(stage, star, progress.prestigeLevel)}`;
      const rules = (stage.modifiers ?? []).map((modifier) => `${STAGE_MODIFIERS[modifier].icon} ${STAGE_MODIFIERS[modifier].label}`);
      if (rules.length > 0) info += ` · Regeln: ${rules.join(', ')}`;
    } else if (target.kind === 'event') {
      const { event } = target;
      title = `${EVENT_INFO[event.kind].icon} ${event.name}`;
      subtitle = event.subtitle;
      const tagText = DOG_TAG_ORDER.filter((kind) => (event.tagDrops[kind] ?? 0) > 0)
        .map((kind) => `${event.tagDrops[kind]}× ${DOG_TAG_INFO[kind].name.replace('-Marke', '')}`)
        .join(', ');
      const unlock =
        event.crazedDog && !progress.crazedDogs.includes(event.crazedDog)
          ? ` · Erster Sieg: ${getDogDef(event.crazedDog, 'normal').name} freischalten`
          : '';
      info = `Sieg: ⭐ ${event.xpReward} XP · 🦴 ${event.boneReward}${tagText ? ` · 🏷️ ${tagText}` : ''}${unlock}`;
    } else if (target.kind === 'arena') {
      const { opponent } = target;
      const houseLevel = defenseHouseLevel(opponent.defense);
      if (opponent.revengeOf) {
        title = `💢 Rache an ${opponent.name}`;
        subtitle = `${opponent.name} hat deinen Zwinger erobert. Jetzt schickt seine Hütte (Stufe ${houseLevel}) genau das Angriffs-Deck von damals los.`;
        info = `🏆 ${progress.arenaRating} gegen ${opponent.rating} · Rache-Sieg +${ARENA.revengeRating}, Niederlage −${ARENA.lossRating}`;
        startLabel = 'Rache nehmen!';
      } else {
        title = `⚔️ Arena gegen ${opponent.name}`;
        subtitle = `${opponent.ai ? 'KI-Rudel' : 'Verteidigungs-Team eines Spielers'} mit Hütten-Stufe ${houseLevel}. Die gegnerische Hütte schickt ihre Hunde der Reihe nach, sobald sie genug Leckerlis hat.`;
        info = `🏆 ${progress.arenaRating} gegen ${opponent.rating} · Sieg +${ARENA.winRating}, Niederlage −${ARENA.lossRating}`;
      }
    } else if (target.kind === 'tower') {
      const { floor } = target;
      const rule = FLOOR_MODIFIERS[floor.floorModifier];
      const state = towerState(progress, new Date());
      title = `🗼 Kratzbaum-Turm · ${floor.name}`;
      subtitle = `${rule.icon} ${rule.label}: ${rule.description}`;
      const milestone = floor.milestone && floor.floor === state.floor ? floor.milestone : null;
      info = `Sieg: ⭐ ${floor.xpReward} XP · 🦴 ${floor.boneReward}${milestone ? ` · 🏁 Meilenstein: ${milestoneText(milestone)}` : ''}`;
      startLabel = `Etage ${floor.floor} betreten`;
    } else if (target.kind === 'season') {
      title = `🏆 Saison-Dojo ${seasonId(new Date())}`;
      subtitle = `Regel ${rule.id}: ${rule.name}. ${rule.description}`;
      const record = seasonRecordFor(progress, seasonId(new Date()));
      info = `Saison-Bestwert: ${record ? record.score.toLocaleString('de-DE') : '–'} Punkte`;
      startLabel = 'Saison-Dojo betreten';
    } else {
      title = '🥋 Hundeschul-Dojo';
      subtitle = `${DOJO.duration / 60} Minuten, jede Welle ein anderes Attribut. Ein ausgewogenes Deck holt die meisten Punkte.`;
      const factor = dojoBoneFactor(eventDay);
      info = `Rekord: ${progress.dojoHighscore.toLocaleString('de-DE')} Punkte${
        factor > 1 ? ` · Dojo-Boost: ${factor}× Knochen!` : ''
      }`;
      startLabel = 'Dojo betreten';
    }
    const isArena = target.kind === 'arena';
    const boostersAllowed = targetAllowsBoosters(target);
    const chosenBoosters = boostersAllowed ? boosterChoice : [];
    const boosterTotal = boosterCost(chosenBoosters);
    const deckError =
      target.kind === 'season'
        ? seasonDeckError(rule, progress.deck, forms)
        : target.kind === 'stage'
          ? stageDeckError(target.stage, progress.deck)
          : null;
    const boosterError =
      boosterTotal > progress.bones ? `Für die Booster fehlen ${boosterTotal - progress.bones} Goldene Knochen.` : null;
    if (boosterTotal > 0) startLabel = `${startLabel} (🦴 ${boosterTotal})`;
    // Story-Comic beim ersten Betreten seiner Stage.
    const prepComic = target.kind === 'stage' ? comicForStage(target.stage.id) : null;
    const showPrepComic = prepComic !== null && !hasSeenComic(progress, prepComic) && !conflict;
    return (
      <div className="min-h-screen bg-amber-50">
        {topBar(home.label, () => {
          setBoosterChoice([]);
          leaveTarget(target);
        })}
        {conflictDialog}
        {showPrepComic && <ComicIntroModal comic={prepComic} onClose={() => handleComicDone(prepComic)} />}
        <PrepScreen
          progress={progress}
          title={title}
          subtitle={subtitle}
          theme={arena.theme}
          traits={isArena ? [] : stageTraits(arena)}
          importance={isArena ? {} : stageTraitShare(arena)}
          enemies={isArena ? [] : stageEnemies(arena)}
          radar={
            target.kind === 'arena' ? (
              <section className="rounded-2xl border-4 border-stone-900 bg-white p-3 shadow-[0_5px_0_0_#1c1917]">
                <h2 className="text-lg font-black">Gegnerisches Verteidigungs-Team</h2>
                <p className="mb-2 text-xs font-semibold text-stone-600">
                  In dieser Reihenfolge schickt die Hütte von {target.opponent.name} ihre Hunde los. Hunde haben keine
                  Attribute, hier zählen reine Stärke, Reichweite und Tempo.
                </p>
                <DefenseRow defense={target.opponent.defense} size="h-14" />
              </section>
            ) : undefined
          }
          boosters={
            boostersAllowed ? (
              <BoosterPanel
                bones={progress.bones}
                selected={chosenBoosters}
                stageBattle={target.kind === 'stage'}
                onToggle={(id) =>
                  setBoosterChoice((current) =>
                    current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id],
                  )
                }
              />
            ) : undefined
          }
          blockedReason={deckError ?? boosterError}
          eligible={
            target.kind === 'season'
              ? (id) => isDogAllowed(rule, id, forms[id])
              : target.kind === 'stage' && target.stage.modifiers?.includes('NO_UBER')
                ? (id) => isDogAllowedInStage(target.stage, id)
                : undefined
          }
          backLabel={home.label}
          info={info}
          startLabel={startLabel}
          onToggle={handleToggleDeck}
          onMove={handleMoveDeck}
          onSetDeck={handleSetDeck}
          onSelectPreset={handleSelectPreset}
          attachmentsLocked={unlocked('attachments') ? null : unlockHint('attachments')}
          onSelectAttachment={handleSelectAttachment}
          onStart={() => handleStartBattle(target, chosenBoosters)}
          onBack={() => {
            setBoosterChoice([]);
            leaveTarget(target);
          }}
        />
      </div>
    );
  }

  if (screen.name === 'arena') {
    return (
      <div className="min-h-screen bg-amber-50">
        {topBar('Zur Karte', backToMap)}
        {conflictDialog}
        {authOpen && !conflict && (
          <AuthModal
            configured={isCloudConfigured}
            account={account}
            syncStatus={syncStatus}
            onSignedIn={handleSignedIn}
            onSignOut={handleSignOut}
            onSyncNow={() => syncCloud()}
            kennelName={progress.kennelName}
            onSetKennelName={handleSetKennelName}
            onClose={() => setAuthOpen(false)}
          />
        )}
        <ArenaScreen
          progress={progress}
          account={account}
          online={isCloudConfigured}
          onSetDefense={handleSetArenaDefense}
          onRatingSynced={handleArenaRatingSynced}
          onChallenge={(opponent) =>
            setScreen({
              name: 'prep',
              target: { kind: 'arena', opponent, arena: arenaStage(opponent) },
            })
          }
          defenseLog={defenseLog}
          onReloadLog={refreshDefenseLog}
          onRevenge={(entry) => {
            const opponent = revengeOpponent(entry);
            setScreen({
              name: 'prep',
              target: { kind: 'arena', opponent, arena: arenaStage(opponent) },
            });
          }}
          onRequestLogin={() => setAuthOpen(true)}
          onBack={backToMap}
        />
      </div>
    );
  }

  if (screen.name === 'season') {
    return (
      <div className="min-h-screen bg-amber-50">
        {topBar('Zur Karte', backToMap)}
        {conflictDialog}
        <SeasonScreen
          progress={progress}
          account={account}
          online={isCloudConfigured}
          onPrepare={() => setScreen({ name: 'prep', target: { kind: 'season' } })}
          onClaim={handleClaimSeason}
          onBack={backToMap}
        />
      </div>
    );
  }

  if (screen.name === 'events') {
    return (
      <div className="min-h-screen bg-amber-50">
        {topBar('Zur Karte', backToMap)}
        {conflictDialog}
        <EventCalendar
          progress={progress}
          now={new Date()}
          weekday={eventDay}
          simulated={simulatedDay}
          onSimulate={setSimulatedDay}
          onPrepare={(event) => setScreen({ name: 'prep', target: { kind: 'event', event } })}
          onOpenDojo={() => setScreen({ name: 'prep', target: { kind: 'dojo' } })}
          onBack={backToMap}
        />
      </div>
    );
  }

  if (screen.name === 'upgrades') {
    return (
      <div className="min-h-screen bg-amber-50 pb-24">
        {topBar('Zur Karte', backToMap)}
        {conflictDialog}
        <UpgradeScreen
          key={screen.tab ?? 'dogs'}
          progress={progress}
          initialTab={screen.tab}
          onDonate={handleDonate}
          onHouseSkin={handleHouseSkin}
          onPurchase={handlePurchase}
          onSetForm={handleSetForm}
          onUnlockTrueForm={handleUnlockTrueForm}
          onUpgradeAttachment={handleUpgradeAttachment}
          onSelectAttachment={handleSelectAttachment}
          onSelectPreset={handleSelectPreset}
          onRenamePreset={handleRenamePreset}
          onToggleDeck={handleToggleDeck}
          onMoveDeck={handleMoveDeck}
          isUnlocked={unlocked}
          onReset={() => commit(createDefaultProgress())}
          onBack={backToMap}
        />
        {bottomNav('kennel')}
      </div>
    );
  }

  if (screen.name === 'gacha') {
    return (
      <div className="min-h-screen bg-amber-50 pb-24">
        {topBar('Zur Karte', backToMap)}
        {conflictDialog}
        <GachaScreen
          progress={progress}
          sound={sound}
          onPull={handlePull}
          onRedeem={handleRedeem}
          onBack={backToMap}
        />
        {bottomNav('gacha')}
      </div>
    );
  }

  // Nächstes Freischalt-Ziel: alle Bereiche, die mit derselben nächsten Stage frei werden.
  const upcomingFeatures = FEATURE_ORDER.filter((id) => !unlocked(id));
  const goalStage = upcomingFeatures.length > 0 ? FEATURES[upcomingFeatures[0]].stage : null;
  const goalFeatures = upcomingFeatures.filter((id) => FEATURES[id].stage === goalStage);
  const continueStage = currentStage(progress);
  const continueDone = progress.clearedStages.includes(continueStage.id);
  const syncFailed = account !== null && syncStatus.state === 'error';
  const loreWaiting = unclaimedLoreIds(progress).length;
  const towerNow = towerState(progress, new Date());
  // Comic über die Karte geöffnet, sonst ein fälliger (nach der ersten Wiedergeburt), sobald keine Dialoge offen sind.
  const hubComic = comicOpen ?? (!conflict && !dailyOpen && announcements.length === 0 ? comicDueOnHub(progress) : null);

  return (
    <main className="flex min-h-screen flex-col items-center gap-3 bg-amber-50 p-3 pb-28 text-stone-900 sm:gap-4 sm:p-6 sm:pb-28 short:gap-2 short:p-2 short:pb-24">
      {rankToastView}
      <LiveTicker online={isCloudConfigured} localEvents={ownTicker} />
      <header className="flex w-full max-w-6xl flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-black tracking-tight sm:text-4xl short:text-xl">
          The Battle <span className="text-orange-500">Dogs</span>
        </h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDailyOpen(true)}
            aria-label={dailyReady ? 'Tägliche Belohnung abholen' : 'Tägliche Belohnung'}
            title="Tägliche Belohnung"
            className={`relative grid h-10 w-10 place-items-center rounded-xl border-4 border-stone-900 text-lg shadow-[0_3px_0_0_#1c1917] transition active:translate-y-0.5 active:shadow-none ${
              dailyReady ? 'animate-bounce bg-yellow-300' : 'bg-white'
            }`}
          >
            🎁
            {dailyReady && <span className="absolute -right-1.5 -top-1.5 h-3.5 w-3.5 rounded-full border-2 border-stone-900 bg-red-500" aria-hidden />}
          </button>
          <button
            type="button"
            onClick={() => setLexiconOpen(true)}
            aria-label={loreWaiting > 0 ? `Lexikon, ${loreWaiting} Belohnungen warten` : 'Lexikon'}
            title="Lexikon: Hunde-Rudel und Gegner-Akte"
            className="relative grid h-10 w-10 place-items-center rounded-xl border-4 border-stone-900 bg-white text-lg shadow-[0_3px_0_0_#1c1917] transition active:translate-y-0.5 active:shadow-none"
          >
            📖
            {loreWaiting > 0 && (
              <span className="absolute -right-2 -top-2 grid h-5 min-w-5 place-items-center rounded-full border-2 border-stone-900 bg-red-500 px-0.5 text-[10px] font-black text-white">
                {loreWaiting > 99 ? '99+' : loreWaiting}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label={syncFailed ? 'Einstellungen: Sync-Fehler' : 'Einstellungen'}
            title="Einstellungen, Account und Ton"
            className="relative grid h-10 w-10 place-items-center rounded-xl border-4 border-stone-900 bg-white text-lg shadow-[0_3px_0_0_#1c1917] transition active:translate-y-0.5 active:shadow-none"
          >
            ⚙️
            {syncFailed && <span className="absolute -right-1.5 -top-1.5 h-3.5 w-3.5 rounded-full border-2 border-stone-900 bg-red-500" aria-hidden />}
          </button>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2">
          <span className="rounded-xl border-4 border-stone-900 bg-yellow-300 px-3 py-0.5 text-base font-black tabular-nums shadow-[0_3px_0_0_#1c1917]">
            ⭐ {progress.xp} XP
          </span>
          <span className="rounded-xl border-4 border-stone-900 bg-amber-300 px-3 py-0.5 text-base font-black tabular-nums shadow-[0_3px_0_0_#1c1917]">
            🦴 {progress.bones}
          </span>
          {(progress.prestigeLevel > 0 || progress.alphaCrystals > 0) && (
            <span className="flex items-center rounded-xl border-4 border-stone-900 bg-violet-300 px-3 py-0.5 text-base font-black tabular-nums shadow-[0_3px_0_0_#1c1917]">
              <PrestigeBadge level={progress.prestigeLevel} />
              💎 {progress.alphaCrystals}
            </span>
          )}
        </div>
      </header>
      {conflictDialog}
      {settingsOpen && (
        <SettingsModal
          accountLabel={cloudLabel}
          accountWarning={syncFailed}
          onOpenAccount={() => {
            setSettingsOpen(false);
            setAuthOpen(true);
          }}
          muted={sound.muted}
          onToggleMute={toggleMute}
          unlockAll={unlockAll}
          onUnlockAllChange={handleUnlockAll}
          onClose={() => setSettingsOpen(false)}
        />
      )}
      {announcements.length > 0 && !conflict && (
        <UnlockBanner features={announcements} onDone={() => commit(markAnnounced(progressRef.current, announcements))} />
      )}
      {dailyOpen && !conflict && (
        <DailyRewardModal
          progress={progress}
          today={today}
          onClaim={handleClaimDaily}
          onClose={() => setDailyOpen(false)}
        />
      )}
      {authOpen && !conflict && (
        <AuthModal
          configured={isCloudConfigured}
          account={account}
          syncStatus={syncStatus}
          onSignedIn={handleSignedIn}
          onSignOut={handleSignOut}
          onSyncNow={() => syncCloud()}
          kennelName={progress.kennelName}
          onSetKennelName={handleSetKennelName}
          onClose={() => setAuthOpen(false)}
        />
      )}
      {clanOpen && !conflict && (
        <ClanModal
          progress={progress}
          account={account}
          online={isCloudConfigured}
          simulateSunday={simulateSunday}
          onSimulateSunday={setSimulateSunday}
          onRequestLogin={() => {
            setClanOpen(false);
            setAuthOpen(true);
          }}
          onFoundLocal={handleFoundLocalClan}
          onPayFounding={handlePayClanFounding}
          onJoinLocal={handleJoinLocalClan}
          onLeaveLocal={handleLeaveLocalClan}
          onClaimChest={handleClaimClanChest}
          onChanged={refreshClan}
          onClose={() => setClanOpen(false)}
        />
      )}
      {prestigeOpen && !conflict && (
        <PrestigeModal
          progress={progress}
          onPrestige={handlePrestige}
          onBuyUpgrade={handleBuyPrestigeUpgrade}
          onClose={() => setPrestigeOpen(false)}
        />
      )}
      {lexiconOpen && !conflict && (
        <EncyclopediaModal
          progress={progress}
          onClaim={handleClaimLore}
          onClaimAll={handleClaimAllLore}
          onClose={() => setLexiconOpen(false)}
        />
      )}
      {towerOpen && !conflict && (
        <TowerModal
          progress={progress}
          now={new Date()}
          onStart={(floor) => {
            setTowerOpen(false);
            setScreen({ name: 'prep', target: { kind: 'tower', floor } });
          }}
          onSimulateReset={handleSimulateTowerReset}
          onClose={() => setTowerOpen(false)}
        />
      )}
      {hubComic && <ComicIntroModal comic={hubComic} onClose={() => handleComicDone(hubComic)} />}
      {leaderboardOpen && !conflict && (
        <LeaderboardModal
          progress={progress}
          configured={isCloudConfigured}
          account={account}
          onSetKennelName={handleSetKennelName}
          onRequestLogin={() => {
            setLeaderboardOpen(false);
            setAuthOpen(true);
          }}
          onClose={() => setLeaderboardOpen(false)}
        />
      )}
      {hubTab === 'campaign' && (
        <>
          <button
            type="button"
            onClick={() => setScreen({ name: 'prep', target: { kind: 'stage', stage: continueStage, star: 1 } })}
            className="flex w-full max-w-6xl items-center gap-3 rounded-2xl border-4 border-stone-900 bg-gradient-to-r from-yellow-300 via-amber-300 to-orange-400 px-4 py-3 text-left shadow-[0_5px_0_0_#1c1917] transition hover:brightness-105 active:translate-y-1 active:shadow-none short:py-2"
          >
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full border-4 border-stone-900 bg-white text-2xl short:h-10 short:w-10" aria-hidden>
              ▶
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-black uppercase tracking-wide text-stone-700">
                {continueDone ? 'Nochmal spielen' : 'Weiter spielen'}
              </span>
              <span className="block truncate text-xl font-black leading-tight sm:text-2xl">
                Stage {continueStage.world}-{continueStage.number} · {continueStage.name}
              </span>
            </span>
          </button>
          {goalStage && (
            <p className="w-full max-w-6xl rounded-xl border-2 border-dashed border-stone-400 bg-white/70 px-3 py-1.5 text-sm font-bold text-stone-600">
              🔒 Als Nächstes nach Stage {stageLabel(goalStage)}:{' '}
              <span className="font-black text-stone-800">
                {goalFeatures.map((id) => `${FEATURES[id].icon} ${FEATURES[id].name}`).join(' · ')}
              </span>
            </p>
          )}
          <WorldMap
            progress={progress}
            world={mapWorld}
            onWorldChange={setMapWorld}
            star={mapStar}
            onStarChange={setMapStar}
            onPrepare={(stage, star) => setScreen({ name: 'prep', target: { kind: 'stage', stage, star } })}
            onOpenComic={(world) => setComicOpen(comicForWorld(world))}
          />
        </>
      )}

      {hubTab === 'modes' && (
        <section className="flex w-full max-w-6xl flex-col gap-3">
          <h2 className="text-2xl font-black">⚔️ Spielmodi</h2>
          <div className="grid gap-2 sm:grid-cols-2 sm:gap-3 lg:grid-cols-4">
            {unlocked('tower') ? (
              <button
                type="button"
                onClick={openTower}
                className={`${MENU_TILE} bg-gradient-to-r from-indigo-700 to-violet-500 text-white`}
              >
                <span className={MENU_TILE_ICON} aria-hidden>
                  🗼
                </span>
                <span className="min-w-0 leading-tight" style={{ textShadow: '0 1px 0 #1c1917' }}>
                  <span className={MENU_TILE_TITLE}>Kratzbaum-Turm</span>
                  <span className={`${MENU_TILE_SUB} tabular-nums`}>
                    {towerNow.finished
                      ? `${TOWER_BADGE.icon} Diesen Monat bezwungen!`
                      : `Etage ${towerNow.floor}/50 · ${FLOOR_MODIFIERS[getTowerFloor(towerNow.floor).floorModifier].icon} ${FLOOR_MODIFIERS[getTowerFloor(towerNow.floor).floorModifier].label}`}
                  </span>
                </span>
              </button>
            ) : (
              <LockedTile feature="tower" />
            )}
            {unlocked('events') ? (
            <button
              type="button"
              onClick={() => setScreen({ name: 'events' })}
              className={`${MENU_TILE} text-white`}
              style={{
                backgroundColor: EVENT_INFO[WEEKDAY_EVENTS[eventDay]].color,
              }}
            >
              <span className={MENU_TILE_ICON} aria-hidden>
                📅
              </span>
              <span className="min-w-0 leading-tight" style={{ textShadow: '0 1px 0 #1c1917' }}>
                <span className={MENU_TILE_TITLE}>Event-Kalender</span>
                <span className={MENU_TILE_SUB}>
                  Heute: {EVENT_INFO[WEEKDAY_EVENTS[eventDay]].icon} {EVENT_INFO[WEEKDAY_EVENTS[eventDay]].name}
                </span>
              </span>
            </button>
            ) : (
              <LockedTile feature="events" />
            )}
            {unlocked('arena') ? (
            <button
              type="button"
              onClick={() => setScreen({ name: 'arena' })}
              aria-label={openRevenges > 0 ? `Zwinger-Arena, ${openRevenges} offene Rache` : 'Zwinger-Arena'}
              className={`${MENU_TILE} bg-orange-400 text-white`}
            >
              <span className={MENU_TILE_ICON} aria-hidden>
                ⚔️
              </span>
              <span className="min-w-0 leading-tight" style={{ textShadow: '0 1px 0 #1c1917' }}>
                <span className={MENU_TILE_TITLE}>Zwinger-Arena</span>
                <span className={`${MENU_TILE_SUB} tabular-nums`}>
                  {openRevenges > 0 ? `💢 ${openRevenges}× Rache offen` : `🏆 ${progress.arenaRating} Arena-Punkte`}
                </span>
              </span>
              {openRevenges > 0 && <span className={MENU_TILE_ALERT}>!</span>}
            </button>
            ) : (
              <LockedTile feature="arena" />
            )}
            {unlocked('dojo') ? (
            <button
              type="button"
              onClick={() => setScreen({ name: 'season' })}
              className={`${MENU_TILE} bg-fuchsia-500 text-white`}
            >
              <span className={MENU_TILE_ICON} aria-hidden>
                🏆
              </span>
              <span className="min-w-0 leading-tight" style={{ textShadow: '0 1px 0 #1c1917' }}>
                <span className={MENU_TILE_TITLE}>Dojo-Saison</span>
                <span className={MENU_TILE_SUB}>
                  {seasonId(new Date())} · Regel {seasonRule(new Date()).id}: {seasonRule(new Date()).name}
                </span>
              </span>
              {seasonRewardReady && <span className={MENU_TILE_ALERT}>!</span>}
            </button>
            ) : (
              <LockedTile feature="dojo" />
            )}
          </div>
          {unlocked('dojo') && (
            <DojoPanel
              progress={progress}
              boneFactor={dojoBoneFactor(eventDay)}
              showLeaderboard={unlocked('leaderboard')}
              onPrepare={() => setScreen({ name: 'prep', target: { kind: 'dojo' } })}
              onLeaderboard={() => setLeaderboardOpen(true)}
            />
          )}
        </section>
      )}

      {hubTab === 'more' && (
        <section className="flex w-full max-w-6xl flex-col gap-3">
          <h2 className="text-2xl font-black">🏆 Mehr</h2>
          <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
            {unlocked('clans') ? (
            <button
              type="button"
              onClick={() => setClanOpen(true)}
              className={`${MENU_TILE} bg-emerald-500 text-white`}
            >
              {clanView ? (
                <PawCrest color={clanView.clan.color} size="h-9 w-9 shrink-0 text-base" />
              ) : (
                <span className={MENU_TILE_ICON} aria-hidden>
                  🐾
                </span>
              )}
              <span className="min-w-0 leading-tight" style={{ textShadow: '0 1px 0 #1c1917' }}>
                <span className={MENU_TILE_TITLE}>Rudel-Clan</span>
                <span className={`${MENU_TILE_SUB} tabular-nums`}>
                  {clanView
                    ? `[${clanView.clan.tag}] · ${pointsForWeek(clanView.weekly, seasonId(new Date())).toLocaleString('de-DE')} Rudel-Punkte`
                    : 'Beitreten oder gründen'}
                </span>
              </span>
              {clanChestReady && <span className={MENU_TILE_ALERT}>!</span>}
            </button>
            ) : (
              <LockedTile feature="clans" />
            )}
            {unlocked('leaderboard') ? (
            <button
              type="button"
              onClick={() => setLeaderboardOpen(true)}
              className={`${MENU_TILE} bg-stone-800 text-white`}
            >
              <span className={MENU_TILE_ICON} aria-hidden>
                📊
              </span>
              <span className="min-w-0 leading-tight">
                <span className={MENU_TILE_TITLE}>Bestenliste</span>
                <span className={`${MENU_TILE_SUB} tabular-nums`}>
                  Dojo-Rekord {progress.dojoHighscore.toLocaleString('de-DE')}
                </span>
              </span>
            </button>
            ) : (
              <LockedTile feature="leaderboard" />
            )}
            {unlocked('prestige') ? (
            <button
              type="button"
              onClick={() => setPrestigeOpen(true)}
              className={`${MENU_TILE} justify-center sm:col-span-2 ${
                prestigeReady
                  ? 'bg-gradient-to-r from-indigo-900 via-violet-700 to-fuchsia-600 text-white'
                  : 'bg-gradient-to-r from-stone-300 to-violet-200 text-stone-800'
              }`}
            >
              <span className={MENU_TILE_ICON} aria-hidden>
                🐺
              </span>
              <span className="min-w-0 leading-tight">
                <span className={MENU_TILE_TITLE}>Alpha-Prestige</span>
                <span className={`${MENU_TILE_SUB} tabular-nums`}>{prestigeMenuNote(progress)}</span>
              </span>
              {prestigeReady && <span className={MENU_TILE_ALERT}>!</span>}
            </button>
            ) : (
              <LockedTile feature="prestige" className="justify-center sm:col-span-2" />
            )}
          </div>
        </section>
      )}

      {bottomNav(hubTab)}
    </main>
  );
}
