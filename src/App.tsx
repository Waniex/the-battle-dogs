import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GachaScreen } from './components/GachaScreen';
import { BigButton, GameScreen } from './components/GameScreen';
import { LeaderboardModal, type KennelNameResult } from './components/LeaderboardModal';
import { PrepScreen } from './components/PrepScreen';
import { WorldMap, currentStage, formatMultiplier, stageRewardText } from './components/WorldMap';
import { UnitIcon } from './components/UnitIcon';
import { UpgradeScreen, type UpgradeTab } from './components/UpgradeScreen';
import { BoosterPanel } from './components/BoosterPanel';
import { SettingsModal } from './components/SettingsModal';
import {
  FEATURES,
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
import { describeRankMilestone, nextRankMilestone, rankMilestoneIcon } from './game/economy';
import { TRAIT_INFO, describeAbility } from './game/combat';
import { DECK_SIZE, DOGS, DOG_ORDER, DOG_TAG_INFO, DOG_TAG_ORDER, ENEMIES, getDogDef } from './game/config';
import { DOJO, DOJO_ARENA, DOJO_RANKS, dojoRankForScore } from './game/dojo';
import { BANNERS, bannerOfDay, pullCapsules, type BannerId, type PullResult } from './game/gacha';
import {
  activeForm,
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
  kennelRank,
  payRankRewards,
  computeDojoReport,
  computeEventReward,
  createDefaultProgress,
  dogStatMultiplier,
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
  | { kind: 'arena'; opponent: ArenaOpponent; arena: ArenaDef };

type Screen =
  | { name: 'map' }
  | { name: 'upgrades'; tab?: UpgradeTab }
  | { name: 'gacha' }
  | { name: 'events' }
  | { name: 'arena' }
  | { name: 'season' }
  | { name: 'prep'; target: BattleTarget }
  | { name: 'battle'; target: BattleTarget; boosters: BoosterId[] };

/** Booster gibt es in Kampagnen-Stages und Event-Kämpfen; Dojo, Saison und Arena bleiben fair. */
function targetAllowsBoosters(target: BattleTarget): boolean {
  return target.kind === 'stage' || target.kind === 'event';
}

function targetKey(target: BattleTarget): string {
  if (target.kind === 'stage') return `${target.stage.id}-star${target.star}`;
  if (target.kind === 'event') return target.event.id;
  if (target.kind === 'arena') return `arena-${target.opponent.id}-${target.opponent.revengeOf ?? 'fight'}`;
  return target.kind;
}

function targetArena(target: BattleTarget): ArenaDef {
  if (target.kind === 'stage') return starStage(target.stage, target.star);
  if (target.kind === 'event') return target.event;
  if (target.kind === 'arena') return target.arena;
  return DOJO_ARENA;
}

/** Wohin „Zurück" bzw. das Kampfende führt. */
function targetHome(target: BattleTarget): { screen: Screen; label: string } {
  if (target.kind === 'event') return { screen: { name: 'events' }, label: 'Zum Kalender' };
  if (target.kind === 'arena') return { screen: { name: 'arena' }, label: 'Zur Arena' };
  if (target.kind === 'season') return { screen: { name: 'season' }, label: 'Zur Saison' };
  return { screen: { name: 'map' }, label: 'Zur Karte' };
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  return iso && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString('de-DE', {
        day: '2-digit',
        month: '2-digit',
        year: '2-digit',
      })
    : '–';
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

const ENEMY_ORDER: EnemyId[] = [
  'wollmaus',
  'strassenkater',
  'ninjakater',
  'cyberkater',
  'samurailuchs',
  'taube',
  'laserdrohne',
  'saugroboter',
  'blechtonne',
  'brieftraeger',
  'oberkater',
  'drspritze',
  'imperator',
  'alchemist',
  'zeppelin',
  'sphinxgott',
  'crazed_dackel_boss',
  'crazed_mops_boss',
  'crazed_windhund_boss',
  'sensenkater',
];
const ENEMY_NOTES: Record<EnemyId, string> = {
  wollmaus: 'Schnell und schwach, kommt in Rudeln.',
  strassenkater: 'Sehr schnell, schlägt pausenlos zu. Mops blockt, Windhund erledigt ihn.',
  saugroboter: 'Nimmt ohne Krit nur 1 Schaden und schubst Hunde zurück. Krit oder Rückstoß helfen.',
  brieftraeger: 'Wirft Briefe aus sicherer Entfernung. Schnell überrennen!',
  taube: 'Schwebt über dem Boden und wirft Federn aus mittlerer Distanz. Pudel-Diva hilft.',
  oberkater: 'Boss. Erscheint mit einer Druckwelle, sobald der Staubsauger unter 70 % fällt.',
  drspritze: 'Boss. Schickt alle 9 Sekunden eine Druckwelle. Bernhardiner macht 3× Schaden.',
  blechtonne: 'Schwer gepanzert mit dreifachen Roboter-HP. Nur Krit-Hunde kommen durch.',
  ninjakater: 'Blitzschnell und weicht jedem 3. Treffer aus. Flächenangriffe und Katzen-Konter helfen.',
  laserdrohne: 'Schießt aus großer Höhe und Distanz; getroffene Hunde werden oft langsamer.',
  imperator: 'Endboss. Fern-Druckwelle trifft auch Fernkämpfer 150 hinter seiner Reichweite; ruft regelmäßig Ninja-Kater.',
  cyberkater: 'Roboter-Katze: extrem schnell und mit Metallpanzer, ohne Krit nur 1 Schaden. Krit-Hunde und Katzen-Konter!',
  samurailuchs: 'Klingen-Wirbel trifft alle Hunde in Reichweite und stößt sie zurück; selbst lässt er sich nie zurückstoßen. Fernkämpfer schicken.',
  alchemist: 'Boss. Flaschen treffen alle Hunde in seiner großen Reichweite; Eis friert ein, Gift kostet 15 % der maximalen HP.',
  zeppelin: 'Fliegender Boss mit der größten Reichweite. Bomben treffen alle Hunde darunter, bremsen sie und vergiften mit 15 % HP.',
  sphinxgott: 'Finaler Boss. Fern-Druckwelle bis 150 hinter seiner Reichweite, Gift mit 15 % HP; bei 66 % und 33 % HP ruft er Verstärkung.',
  crazed_dackel_boss: 'Wochenend-Boss. Rasend schnell, beißt pausenlos und weicht jedem 4. Treffer aus.',
  crazed_mops_boss: 'Wochenend-Boss. Schubst ganze Hunde-Reihen mit Flächenangriffen zurück. Fernkämpfer helfen.',
  crazed_windhund_boss: 'Wochenend-Boss. Rasend schnell, weicht jedem 3. Treffer aus. Flächenangriffe!',
  sensenkater:
    'Sudden Death. Erscheint, wenn ein Kampf länger als 3 Minuten dauert: unbesiegbar und tödlich. Vorher gewinnen!',
  mumienkater:
    'Alpha-Katze. Wickelt sich beim ersten Tod ein und steht nach 2,5 s mit 50 % HP wieder auf. Zweimal umhauen!',
  krakenkatze: 'Alpha-Boss. Alle 4 s eine Dreifach-Kombo: Flächenschlag, der jeden Hund bremst und zurückschleudert.',
  seraphkater:
    'Fliegender Alpha-Boss. Heilt alle 5 s alle Katzen in 250 Umkreis um 10 % ihrer Max-HP. Zuerst ausschalten!',
  omegaloewe:
    'Gepanzerter Alpha-Boss: ohne Krit nur 1 Schaden. Laser-Druckwelle trifft bis 180 hinter seiner Reichweite.',
  daemonenluchs: 'Alpha-Boss. Lässt sich nicht zurückschleudern, Gift kostet 20 % der maximalen HP pro Treffer.',
  bastetomega:
    'Finaler Alpha-Boss. Druckwellen, heilt sich bei jedem Knockback und ruft bei 75, 50 und 25 % HP die Wächter der Alpha-Welten.',
};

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
  /** Test-Modus „Alle Menüs sofort entsperren“ (Geräte-Einstellung). */
  const [unlockAll, setUnlockAll] = useState(loadUnlockAll);
  const [mapWorld, setMapWorld] = useState<WorldNumber>(() => currentStage(progressRef.current).world);
  const [mapStar, setMapStar] = useState<StarLevel>(1);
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

  if (screen.name === 'battle') {
    const target = screen.target;
    const home = targetHome(target);
    const rule = seasonRule(new Date());
    const mode = target.kind === 'dojo' || target.kind === 'season' ? 'DOJO' : target.kind === 'arena' ? 'ARENA' : 'CAMPAIGN';
    // Nach einem Sieg ist die nächste Stage schon freigeschaltet, weil der Sieg sofort gespeichert wird.
    const nextStage = target.kind === 'stage' ? nextPlayableStage(progress, target.stage.id, target.star) : null;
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
            return NO_REWARD;
          }}
          onDojoEnd={(score, wave) => handleDojoEnd(score, wave, target.kind === 'season')}
          onArenaEnd={target.kind === 'arena' ? (won) => handleArenaEnd(target.opponent, won) : undefined}
          exitLabel={home.label}
          onExit={() => setScreen(home.screen)}
          onNext={
            nextStage && target.kind === 'stage'
              ? () => setScreen({ name: 'prep', target: { kind: 'stage', stage: nextStage, star: target.star } })
              : undefined
          }
          nextLabel={nextStage ? `Nächstes Level: ${nextStage.world}-${nextStage.number}` : undefined}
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
    return (
      <div className="min-h-screen bg-amber-50">
        {topBar(home.label, () => {
          setBoosterChoice([]);
          setScreen(home.screen);
        })}
        {conflictDialog}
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
            setScreen(home.screen);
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
      <div className="min-h-screen bg-amber-50">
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
      </div>
    );
  }

  if (screen.name === 'gacha') {
    return (
      <div className="min-h-screen bg-amber-50">
        {topBar('Zur Karte', backToMap)}
        {conflictDialog}
        <GachaScreen
          progress={progress}
          sound={sound}
          onPull={handlePull}
          onRedeem={handleRedeem}
          onBack={backToMap}
        />
      </div>
    );
  }

  const spareCount = DOG_ORDER.reduce((sum, id) => sum + progress.spares[id], 0);
  // Der exklusive Stempelkarten-Hund zählt nicht zu den Hunden aus Stages und Kapseln.
  const missingDogs = DOG_ORDER.filter((id) => DOGS[id].rarity !== 'exclusive' && DOGS[id].rarity !== 'crazed' && !progress.owned.includes(id)).length;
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
  const dojoRank = dojoRankForScore(progress.dojoHighscore);
  const dojoTraits = stageTraits(DOJO_ARENA);
  const rank = kennelRank(progress);
  const upcomingMilestone = nextRankMilestone(rank);

  return (
    <main className="flex min-h-screen flex-col items-center gap-4 bg-amber-50 p-3 text-stone-900 sm:gap-5 sm:p-6 short:gap-3 short:p-3">
      {rankToastView}
      <LiveTicker online={isCloudConfigured} localEvents={ownTicker} />
      <div className="-mb-3 flex w-full items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setAuthOpen(true)}
          className="max-w-[60vw] truncate rounded-xl border-4 border-stone-900 bg-white px-3 py-1.5 text-sm font-black shadow-[0_3px_0_0_#1c1917] transition active:translate-y-0.5 active:shadow-none sm:max-w-xs"
        >
          {cloudLabel}
        </button>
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
            {dailyReady && (
              <span className="absolute -right-2 -top-2 grid h-5 w-5 place-items-center rounded-full border-2 border-stone-900 bg-red-500 text-[10px] font-black text-white">
                !
              </span>
            )}
          </button>
          <MuteButton muted={sound.muted} onToggle={toggleMute} />
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Einstellungen"
            title="Einstellungen"
            className="grid h-10 w-10 place-items-center rounded-xl border-4 border-stone-900 bg-white text-lg shadow-[0_3px_0_0_#1c1917] transition active:translate-y-0.5 active:shadow-none"
          >
            ⚙️
          </button>
        </div>
      </div>
      {conflictDialog}
      {settingsOpen && (
        <SettingsModal unlockAll={unlockAll} onUnlockAllChange={handleUnlockAll} onClose={() => setSettingsOpen(false)} />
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
      <div className="text-center">
        <h1 className="text-4xl font-black tracking-tight sm:text-6xl short:text-3xl">
          The Battle <span className="text-orange-500">Dogs</span>
        </h1>
        <p className="mt-2 text-base font-semibold text-stone-600 sm:text-lg short:mt-0 short:text-sm">
          Verteidige die Hundehütte und zerlege den Riesen-Staubsauger.
        </p>
      </div>

      <div className="flex w-full max-w-6xl flex-col gap-3 short:gap-2">
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          <div className="rounded-xl border-4 border-stone-900 bg-yellow-300 px-4 py-1.5 text-lg font-black tabular-nums shadow-[0_4px_0_0_#1c1917] sm:text-xl">
            ⭐ {progress.xp} XP
          </div>
          <div className="rounded-xl border-4 border-stone-900 bg-amber-300 px-4 py-1.5 text-lg font-black tabular-nums shadow-[0_4px_0_0_#1c1917] sm:text-xl">
            🦴 {progress.bones}
          </div>
          {(progress.prestigeLevel > 0 || progress.alphaCrystals > 0) && (
            <div className="flex items-center rounded-xl border-4 border-stone-900 bg-violet-300 px-4 py-1.5 text-lg font-black tabular-nums shadow-[0_4px_0_0_#1c1917] sm:text-xl">
              <PrestigeBadge level={progress.prestigeLevel} />
              💎 {progress.alphaCrystals}
            </div>
          )}
        </div>

        {/* Hauptnavigation: gleich große Kacheln, 2 Spalten im Hochformat, 4 auf breiten Bildschirmen. */}
        <nav className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4 short:grid-cols-4 short:gap-2">
          <button
            type="button"
            onClick={() => setScreen({ name: 'upgrades' })}
            className={`${MENU_TILE} bg-white text-stone-900`}
          >
            <span className={MENU_TILE_ICON} aria-hidden>
              🏠
            </span>
            <span className="min-w-0 leading-tight">
              <span className={MENU_TILE_TITLE}>Zwinger &amp; Upgrades</span>
              <span className={MENU_TILE_SUB}>Hunde, Labor, Schrein, Design</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => setScreen({ name: 'upgrades', tab: 'rank' })}
            title={upcomingMilestone ? describeRankMilestone(upcomingMilestone) : 'Alle Meilensteine erreicht'}
            className={`${MENU_TILE} bg-sky-300 text-stone-900`}
          >
            <span className={MENU_TILE_ICON} aria-hidden>
              🏅
            </span>
            <span className="min-w-0 leading-tight">
              <span className={`${MENU_TILE_TITLE} tabular-nums`}>Zwinger-Rang {rank}</span>
              <span className={`${MENU_TILE_SUB} tabular-nums`}>
                {upcomingMilestone
                  ? `${rankMilestoneIcon(upcomingMilestone.kind)} bei Rang ${upcomingMilestone.rank} · noch ${upcomingMilestone.rank - rank}`
                  : 'Alle Meilensteine erreicht'}
              </span>
            </span>
          </button>
          {unlocked('gacha') ? (
          <button
            type="button"
            onClick={() => setScreen({ name: 'gacha' })}
            className={`${MENU_TILE} bg-yellow-300 text-stone-900`}
          >
            <span className={MENU_TILE_ICON} aria-hidden>
              🎁
            </span>
            <span className="min-w-0 leading-tight">
              <span className={MENU_TILE_TITLE}>Kapseln</span>
              <span className={MENU_TILE_SUB}>
                {spareCount > 0
                  ? `${spareCount} Duplikate einlösbar`
                  : `Fokus: ${BANNERS[bannerOfDay(new Date())].icon} ${BANNERS[bannerOfDay(new Date())].name}`}
              </span>
            </span>
            {spareCount > 0 && <span className={MENU_TILE_ALERT}>!</span>}
          </button>
          ) : (
            <LockedTile feature="gacha" />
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
            className={`${MENU_TILE} col-span-2 justify-center md:col-span-4 short:col-span-4 ${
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
            <LockedTile feature="prestige" className="col-span-2 justify-center md:col-span-4 short:col-span-4" />
          )}
        </nav>
      </div>
      {/* Kartenansicht */}
      <WorldMap
        progress={progress}
        world={mapWorld}
        onWorldChange={setMapWorld}
        star={mapStar}
        onStarChange={setMapStar}
        onPrepare={(stage, star) => setScreen({ name: 'prep', target: { kind: 'stage', stage, star } })}
      />

      {/* Hundeschul-Dojo: 3-Minuten-Endlosmodus */}
      <section className="flex w-full max-w-6xl flex-col gap-3 overflow-hidden rounded-2xl border-4 border-stone-900 bg-white shadow-[0_5px_0_0_#1c1917] lg:flex-row lg:items-stretch">
        <div
          className="flex shrink-0 flex-col justify-end px-4 py-3 lg:w-56"
          style={{
            background: `linear-gradient(${DOJO_ARENA.theme.skyTop}, ${DOJO_ARENA.theme.skyBottom} 70%, ${DOJO_ARENA.theme.grass} 70%)`,
          }}
        >
          <span className="w-fit rounded bg-stone-900 px-2 py-0.5 text-xs font-black text-white">Endlosmodus</span>
          <h2 className="mt-1 text-2xl font-black leading-tight text-stone-900">🥋 Hundeschul-Dojo</h2>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2 p-3">
          <p className="text-sm font-semibold text-stone-600">
            {DOJO.duration / 60} Minuten gegen den unzerstörbaren Meister-Kratzbaum. Jeder Schadenspunkt an Gegnern
            und Kratzbaum zählt als Punkt. Alle {DOJO.waveInterval} Sekunden, oder sobald eine Welle besiegt ist,
            kommt die nächste, jedes Mal {Math.round(DOJO.scalingPerWave * 100)} % stärker.
          </p>
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[10px] font-black uppercase tracking-wide text-stone-500">Wellen-Rotation</span>
            {dojoTraits.map((trait) => (
              <span
                key={trait}
                className="rounded border border-stone-900 px-1.5 text-[10px] font-black uppercase text-stone-900"
                style={{ backgroundColor: TRAIT_INFO[trait].color }}
              >
                {TRAIT_INFO[trait].label}
              </span>
            ))}
            {stageEnemies(DOJO_ARENA).map((kind) => (
              <span key={kind} title={ENEMIES[kind].name}>
                <UnitIcon kind={kind} className="h-7 w-auto" />
              </span>
            ))}
          </div>
          <ul className="flex flex-wrap gap-1.5 text-xs font-bold">
            {DOJO_RANKS.map((rank) => {
              const reached = progress.dojoHighscore >= rank.minScore;
              return (
                <li
                  key={rank.id}
                  className={`rounded-lg border-2 px-2 py-0.5 tabular-nums ${
                    reached ? 'border-stone-900 bg-fuchsia-200' : 'border-dashed border-stone-400 text-stone-500'
                  }`}
                >
                  {reached ? '✓ ' : ''}
                  {rank.name} · ab {rank.minScore.toLocaleString('de-DE')}
                  {rank.milestoneBones > 0 && !progress.dojoRanks.includes(rank.id) && ` · 🦴 ${rank.milestoneBones}`}
                </li>
              );
            })}
          </ul>
        </div>
        <div className="flex shrink-0 flex-col items-center justify-center gap-2 p-3 lg:w-48">
          <div className="text-center text-sm font-black tabular-nums">
            Rekord: {progress.dojoHighscore.toLocaleString('de-DE')} Punkte
            <div className="text-xs font-bold text-stone-600">{dojoRank.name}</div>
          </div>
          {unlocked('dojo') ? (
            <BigButton onClick={() => setScreen({ name: 'prep', target: { kind: 'dojo' } })}>Dojo vorbereiten</BigButton>
          ) : (
            <BigButton disabled onClick={() => undefined}>
              🔒 Dojo
            </BigButton>
          )}
          {!unlocked('dojo') && <span className="text-center text-xs font-black text-stone-600">{unlockHint('dojo')}</span>}
          {dojoBoneFactor(eventDay) > 1 && (
            <span className="animate-pulse rounded-lg border-2 border-stone-900 bg-pink-400 px-2 py-0.5 text-xs font-black text-white">
              🥋 Dojo-Boost: {dojoBoneFactor(eventDay)}× Knochen
            </span>
          )}
          {unlocked('leaderboard') && (
            <button
              type="button"
              onClick={() => setLeaderboardOpen(true)}
              className="w-full rounded-xl border-4 border-stone-900 bg-yellow-300 px-3 py-1.5 text-sm font-black shadow-[0_3px_0_0_#1c1917] transition active:translate-y-0.5 active:shadow-none"
            >
              🏆 Globale Bestenliste
            </button>
          )}
        </div>
        {/* Eigene beste Durchgänge */}
        <div className="flex min-w-0 flex-col gap-1 border-t-4 border-stone-900 p-3 lg:w-80 lg:border-l-4 lg:border-t-0">
          <h3 className="text-sm font-black">📜 Deine besten Durchgänge</h3>
          {progress.dojoRuns.length === 0 ? (
            <p className="text-xs font-semibold text-stone-500">Noch kein Durchgang. Der Meister wartet.</p>
          ) : (
            <ol className="flex flex-col gap-1">
              {progress.dojoRuns.map((run, index) => (
                <li
                  key={`${run.date}-${index}`}
                  className={`flex items-center gap-2 rounded-lg px-1.5 py-0.5 text-xs font-bold ${
                    index === 0 ? 'bg-yellow-200' : 'bg-stone-100'
                  }`}
                >
                  <span className="w-4 text-center font-black">{index + 1}.</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-black tabular-nums">
                      {run.score.toLocaleString('de-DE')} P
                      <span className="font-bold text-stone-600">
                        {run.wave > 0 && ` · Welle ${run.wave}`} · {formatDate(run.date)}
                      </span>
                    </span>
                    <span className="block truncate text-[10px] text-stone-600">
                      {DOJO_RANKS.find((rank) => rank.id === run.rank)?.name}
                    </span>
                  </span>
                  <span className="flex shrink-0">
                    {run.deck.map((id) => (
                      <UnitIcon key={id} kind={id} className="h-5 w-auto" />
                    ))}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>

      <div className="grid w-full max-w-6xl gap-4 md:grid-cols-2">
        <section className="rounded-2xl border-4 border-stone-900 bg-white p-4 shadow-[0_5px_0_0_#1c1917]">
          <h2 className="text-lg font-black">
            Dein Rudel{' '}
            <span className="text-sm font-bold text-stone-600">
              · Deck {progress.deck.length} / {DECK_SIZE}
            </span>
          </h2>
          <p className="mb-2 text-xs font-semibold text-stone-600">
            Nur Hunde im Deck kämpfen mit. Tippe auf den Knopf, um zu tauschen.
            {missingDogs > 0 && ` ${missingDogs} weitere Hunde warten in Stages und Kapseln.`}
          </p>
          <ul className="flex flex-col gap-2">
            {progress.owned.map((id) => {
              const level = totalDogLevel(progress, id);
              const plus = progress.plusLevels[id];
              const factor = dogStatMultiplier(level);
              const form = activeForm(progress, id);
              const def = getDogDef(id, form);
              const slot = progress.deck.indexOf(id);
              const inDeck = slot >= 0;
              const canToggle = inDeck ? progress.deck.length > 1 : progress.deck.length < DECK_SIZE;
              return (
                <li key={id} className={`flex items-center gap-3 ${inDeck ? '' : 'opacity-70'}`}>
                  <UnitIcon kind={id} form={form} className="h-12 w-auto shrink-0" />
                  <div className="min-w-0 flex-1 text-sm">
                    <div className="font-black">
                      {def.name} · Level {progress.upgrades.dogs[id]}
                      {plus > 0 && ` +${plus}`} · 🦴 {def.cost}
                    </div>
                    <div className="font-semibold text-stone-600">
                      {def.role}: {Math.round(def.maxHp * factor)} HP, {Math.round(def.damage * factor)}{' '}
                      Schaden
                    </div>
                    {def.abilities.map((ability) => (
                      <div key={ability.type} className="text-xs font-bold text-orange-700">
                        ★ {describeAbility(ability)}
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={!canToggle}
                    onClick={() => handleToggleDeck(id)}
                    className={`w-24 shrink-0 rounded-xl border-2 border-stone-900 px-2 py-1 text-xs font-black shadow-[0_3px_0_0_#1c1917] transition active:translate-y-0.5 active:shadow-none ${
                      inDeck ? 'bg-lime-300 hover:bg-lime-200' : 'bg-stone-200 hover:bg-stone-100'
                    } ${canToggle ? '' : 'cursor-not-allowed opacity-50'}`}
                  >
                    {inDeck ? `Slot ${slot + 1} ✓` : 'Auf der Bank'}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="rounded-2xl border-4 border-stone-900 bg-white p-4 shadow-[0_5px_0_0_#1c1917]">
          <h2 className="mb-2 text-lg font-black">Die Gegner</h2>
          <ul className="flex flex-col gap-2">
            {ENEMY_ORDER.map((id) => (
              <li key={id} className="flex items-center gap-3">
                <UnitIcon kind={id} className="h-12 w-auto shrink-0" />
                <div className="text-sm">
                  <div className="flex flex-wrap items-center gap-1 font-black">
                    {ENEMIES[id].name}
                    {ENEMIES[id].traits.map((trait) => (
                      <span
                        key={trait}
                        className="rounded border border-stone-900 px-1.5 text-[10px] font-black uppercase text-stone-900"
                        style={{ backgroundColor: TRAIT_INFO[trait].color }}
                      >
                        {TRAIT_INFO[trait].label}
                      </span>
                    ))}
                  </div>
                  <div className="font-semibold text-stone-600">{ENEMY_NOTES[id]}</div>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm font-semibold text-stone-600">
            Leckerlis füllen sich von selbst. Mit dem Fressnapf (Taste Q) steigen Tempo und Lager. Der
            Hütten-Aufsatz (Taste W) lädt sich auf und hilft dann gegen alle Gegner: Kanone, Hydrant, Katzenminze
            oder Mörser, auswählbar vor jedem Kampf. Mit P pausierst du.
          </p>
        </section>
      </div>
    </main>
  );
}
