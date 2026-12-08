import { useCallback, useEffect, useRef, useState } from 'react';
import { GachaScreen } from './components/GachaScreen';
import { BigButton, GameScreen } from './components/GameScreen';
import { LeaderboardModal, type KennelNameResult } from './components/LeaderboardModal';
import { PrepScreen } from './components/PrepScreen';
import { WorldMap, currentStage } from './components/WorldMap';
import { UnitIcon } from './components/UnitIcon';
import { UpgradeScreen } from './components/UpgradeScreen';
import { TRAIT_INFO, describeAbility } from './game/combat';
import { DECK_SIZE, DOGS, DOG_ORDER, DOG_TAG_INFO, DOG_TAG_ORDER, ENEMIES, getDogDef } from './game/config';
import { DOJO, DOJO_ARENA, DOJO_RANKS, dojoRankForScore } from './game/dojo';
import { pullCapsules, type PullResult } from './game/gacha';
import {
  activeForm,
  activeForms,
  applyBattleReward,
  applyDojoReport,
  applyEventReward,
  applyArenaResult,
  battleAttachment,
  claimSeasonReward,
  computeArenaResult,
  defenseSnapshot,
  recordSeasonRun,
  seasonRecordFor,
  setArenaDefense,
  syncArenaRating,
  battleBonuses,
  battleUpgrades,
  computeBattleReward,
  computeDojoReport,
  computeEventReward,
  createDefaultProgress,
  dogStatMultiplier,
  moveDeckDog,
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
import { stageEnemies, stageTraitShare, stageTraits, type ArenaDef, type StageDef } from './data/stages';
import { ArenaScreen, DefenseRow } from './components/ArenaScreen';
import { SeasonScreen, pendingSeasons } from './components/SeasonScreen';
import { arenaStage, defenseHouseLevel, type ArenaOpponent, type ArenaResult } from './game/arena';
import {
  isDogAllowed,
  seasonBonuses,
  seasonDeckError,
  seasonId,
  seasonRule,
  type SeasonReward,
} from './game/season';
import { recordBattle, saveDefense } from './lib/arena';
import { submitSeasonScore } from './lib/season';
import type { AttachmentId, DogForm, DogId, EnemyId, WorldNumber } from './game/types';
import { bestDojoRun, submitDojoScore } from './lib/leaderboard';
import { AuthModal, CloudConflictDialog } from './components/AuthModal';
import { DailyRewardModal } from './components/DailyRewardModal';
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
  | { kind: 'stage'; stage: StageDef }
  | { kind: 'event'; event: EventStageDef }
  | { kind: 'dojo' }
  | { kind: 'season' }
  | { kind: 'arena'; opponent: ArenaOpponent; arena: ArenaDef };

type Screen =
  | { name: 'map' }
  | { name: 'upgrades' }
  | { name: 'gacha' }
  | { name: 'events' }
  | { name: 'arena' }
  | { name: 'season' }
  | { name: 'prep'; target: BattleTarget }
  | { name: 'battle'; target: BattleTarget };

function targetKey(target: BattleTarget): string {
  if (target.kind === 'stage') return target.stage.id;
  if (target.kind === 'event') return target.event.id;
  if (target.kind === 'arena') return `arena-${target.opponent.id}`;
  return target.kind;
}

function targetArena(target: BattleTarget): ArenaDef {
  if (target.kind === 'stage') return target.stage;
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
    ? date.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' })
    : '–';
}

const NO_REWARD: BattleReward = {
  xp: 0,
  bones: 0,
  firstClear: false,
  unlockedDog: null,
  treasure: null,
  dogTags: {},
};

/** Ton an/aus für die Menüs, oben rechts über jedem Bildschirm. */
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
  'taube',
  'laserdrohne',
  'saugroboter',
  'blechtonne',
  'brieftraeger',
  'oberkater',
  'drspritze',
  'imperator',
  'crazed_dackel_boss',
  'crazed_mops_boss',
  'crazed_windhund_boss',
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
  imperator: 'Endboss. Druckwellen alle 11 Sekunden und ruft regelmäßig Ninja-Kater herbei.',
  crazed_dackel_boss: 'Wochenend-Boss. Rasend schnell, beißt pausenlos und weicht jedem 4. Treffer aus.',
  crazed_mops_boss: 'Wochenend-Boss. Schubst ganze Hunde-Reihen mit Flächenangriffen zurück. Fernkämpfer helfen.',
  crazed_windhund_boss: 'Wochenend-Boss. Schnellster Gegner im Spiel, weicht jedem 3. Treffer aus. Flächenangriffe!',
};

export default function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'map' });
  const [sound] = useState(() => new SoundManager());
  const [progress, setProgress] = useState<Progress>(() => loadProgress());
  // Spiegel des aktuellen Stands, damit Ergebnisse synchron verrechnet werden können.
  const progressRef = useRef(progress);

  const [, setMuteVersion] = useState(0);

  const commit = useCallback((next: Progress) => {
    progressRef.current = next;
    setProgress(next);
    saveProgress(next);
  }, []);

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
  const [mapWorld, setMapWorld] = useState<WorldNumber>(() => currentStage(progressRef.current).world);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>({ state: 'idle' });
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

  /**
   * Trägt den Dojo-Rekord in die globale Bestenliste ein, sofern angemeldet und ein Zwinger-Name gewählt ist.
   * Ein schlechterer Wert als der gespeicherte wird vom Server ignoriert. Wirft bei Netzwerkfehlern.
   */
  const uploadBestScore = useCallback(async (next: Progress): Promise<void> => {
    const current = accountRef.current;
    const best = bestDojoRun(next);
    if (!current || !next.kennelName || !best) return;
    await submitDojoScore(current.id, next.kennelName, best);
  }, []);

  /** Lädt den aktuellen Stand im Hintergrund hoch, sofern angemeldet und kein Konflikt offen ist. */
  const syncCloud = useCallback(
    (next: Progress) => {
      const current = accountRef.current;
      if (current && !conflictRef.current) cloudSync.push(current.id, next);
    },
    [cloudSync],
  );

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
    syncCloud(progressRef.current);
  }, [showConflict, syncCloud]);

  const handleClaimDaily = useCallback((): DailyClaim | null => {
    const result = claimDaily(progressRef.current, localDateString(new Date()));
    if (!result) return null;
    commit(result.progress);
    syncCloud(result.progress);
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

  const muteBar = (
    <div className="flex w-full justify-end px-4 pt-3">
      <MuteButton muted={sound.muted} onToggle={toggleMute} />
    </div>
  );

  const handleBattleEnd = useCallback(
    (stage: StageDef, won: boolean, enemyBaseHpRatio: number): BattleReward => {
      const current = progressRef.current;
      const reward = computeBattleReward(current, stage, won, enemyBaseHpRatio);
      const next = applyBattleReward(current, stage.id, won, reward);
      commit(next);
      if (won) syncCloud(next);
      return reward;
    },
    [commit, syncCloud],
  );

  const handleEventEnd = useCallback(
    (event: EventStageDef, won: boolean, enemyBaseHpRatio: number): BattleReward => {
      const current = progressRef.current;
      const reward = computeEventReward(current, event, won, enemyBaseHpRatio);
      const next = applyEventReward(current, reward);
      commit(next);
      if (won) syncCloud(next);
      if (reward.unlockedDog) sound.capsuleOpen('ultra');
      return reward;
    },
    [commit, sound, syncCloud],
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
   * Wertet einen Arena-Kampf: angemeldet über den Server (der Server lehnt ab, wenn kein Team hochgeladen ist),
   * sonst lokal. Danach wird das eigene Team mit den aktuellen Leveln neu hochgeladen.
   */
  const handleArenaEnd = useCallback(
    async (opponent: ArenaOpponent, won: boolean): Promise<ArenaResult> => {
      let serverRating: number | null = null;
      const current = accountRef.current;
      if (isCloudConfigured && current) {
        try {
          serverRating = await recordBattle(won);
        } catch {
          serverRating = null;
        }
      }
      const latest = progressRef.current;
      const result = computeArenaResult(latest, opponent.rating, won, serverRating);
      const next = applyArenaResult(latest, result);
      commit(next);
      syncCloud(next);
      if (serverRating !== null && current && next.kennelName && next.arenaDefense.length > 0) {
        void saveDefense(current.id, next.kennelName, defenseSnapshot(next)).catch(() => undefined);
      }
      return result;
    },
    [commit, syncCloud],
  );

  // ---------------------------------------------------------------- Dojo-Saisons

  const handleClaimSeason = useCallback(
    (season: string, reward: SeasonReward) => {
      const next = claimSeasonReward(progressRef.current, season, reward);
      if (!next) return;
      sound.unlock();
      sound.capsuleOpen(reward.tier === 'top10' ? 'ultra' : 'super');
      commit(next);
      syncCloud(next);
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
      let next = applyDojoReport(current, report);
      if (season) {
        const record = { season: seasonId(new Date()), score: report.score, wave, deck: [...current.deck] };
        next = recordSeasonRun(next, record);
        const best = seasonRecordFor(next, record.season);
        const account = accountRef.current;
        if (best && account && next.kennelName) {
          void submitSeasonScore(account.id, next.kennelName, best).catch(() => undefined);
        }
      }
      commit(next);
      // Ein Dojo-Durchgang endet immer mit Wertung und Belohnung, daher wie ein Sieg synchronisieren.
      syncCloud(next);
      // Neuer persönlicher Rekord: automatisch in die globale Bestenliste. Scheitert der Upload,
      // holt ihn das nächste Öffnen der Bestenliste nach.
      if (report.newHighscore) void uploadBestScore(next).catch(() => undefined);
      return report;
    },
    [commit, syncCloud, uploadBestScore],
  );

  const handleSetKennelName = useCallback(
    async (name: string): Promise<KennelNameResult> => {
      const next = setKennelName(progressRef.current, name);
      if (!next) return { saved: false, message: 'Dieser Zwinger-Name ist nicht erlaubt.' };
      commit(next);
      syncCloud(next);
      try {
        await uploadBestScore(next);
        return { saved: true, message: null };
      } catch {
        return { saved: true, message: 'Name gespeichert, aber die Bestenliste ist gerade nicht erreichbar.' };
      }
    },
    [commit, syncCloud, uploadBestScore],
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
        syncCloud(next);
      }
    },
    [commit, sound, syncCloud],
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

  const handleMoveDeck = useCallback(
    (id: DogId, direction: -1 | 1) => {
      const next = moveDeckDog(progressRef.current, id, direction);
      if (next) commit(next);
    },
    [commit],
  );

  const handlePull = useCallback(
    (kind: 'single' | 'multi'): PullResult[] | null => {
      const outcome = pullCapsules(progressRef.current, kind, Math.random);
      if (!outcome) return null;
      // Sofort speichern, damit bezahlte Kapseln nie verloren gehen.
      commit(outcome.progress);
      syncCloud(outcome.progress);
      return outcome.results;
    },
    [commit, syncCloud],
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

  if (screen.name === 'battle') {
    const target = screen.target;
    const home = targetHome(target);
    const rule = seasonRule(new Date());
    const mode = target.kind === 'dojo' || target.kind === 'season' ? 'DOJO' : target.kind === 'arena' ? 'ARENA' : 'CAMPAIGN';
    return (
      <main className="min-h-screen bg-amber-50">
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
          onBattleEnd={(won, ratio) => {
            if (target.kind === 'stage') return handleBattleEnd(target.stage, won, ratio);
            if (target.kind === 'event') return handleEventEnd(target.event, won, ratio);
            return NO_REWARD;
          }}
          onDojoEnd={(score, wave) => handleDojoEnd(score, wave, target.kind === 'season')}
          onArenaEnd={target.kind === 'arena' ? (won) => handleArenaEnd(target.opponent, won) : undefined}
          exitLabel={home.label}
          onExit={() => setScreen(home.screen)}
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
      const { stage } = target;
      title = `Stage ${stage.world}-${stage.number} · ${stage.name}`;
      subtitle = stage.subtitle;
      info = progress.clearedStages.includes(stage.id)
        ? `Sieg: ⭐ ${stage.xpReward} XP · 🦴 ${stage.boneReward}`
        : `Erster Sieg: ⭐ ${stage.xpReward * 2} XP · 🦴 ${stage.boneReward * 2}`;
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
      title = `⚔️ Arena gegen ${opponent.name}`;
      subtitle = `${opponent.ai ? 'KI-Rudel' : 'Verteidigungs-Team eines Spielers'} mit Hütten-Stufe ${defenseHouseLevel(
        opponent.defense,
      )}. Die gegnerische Hütte schickt ihre Hunde der Reihe nach, sobald sie genug Leckerlis hat.`;
      info = `🏆 ${progress.arenaRating} gegen ${opponent.rating} · Sieg +25, Niederlage −15`;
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
    return (
      <div className="min-h-screen bg-amber-50">
        {muteBar}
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
          blockedReason={target.kind === 'season' ? seasonDeckError(rule, progress.deck, forms) : null}
          eligible={target.kind === 'season' ? (id) => isDogAllowed(rule, id, forms[id]) : undefined}
          backLabel={home.label}
          info={info}
          startLabel={startLabel}
          onToggle={handleToggleDeck}
          onMove={handleMoveDeck}
          onSetDeck={handleSetDeck}
          onSelectAttachment={handleSelectAttachment}
          onStart={() => {
            sound.unlock();
            setScreen({ name: 'battle', target });
          }}
          onBack={() => setScreen(home.screen)}
        />
      </div>
    );
  }

  if (screen.name === 'arena') {
    return (
      <div className="min-h-screen bg-amber-50">
        {muteBar}
        {conflictDialog}
        {authOpen && !conflict && (
          <AuthModal
            configured={isCloudConfigured}
            account={account}
            syncStatus={syncStatus}
            onSignedIn={handleSignedIn}
            onSignOut={handleSignOut}
            onSyncNow={() => syncCloud(progressRef.current)}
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
            setScreen({ name: 'prep', target: { kind: 'arena', opponent, arena: arenaStage(opponent) } })
          }
          onRequestLogin={() => setAuthOpen(true)}
          onBack={() => setScreen({ name: 'map' })}
        />
      </div>
    );
  }

  if (screen.name === 'season') {
    return (
      <div className="min-h-screen bg-amber-50">
        {muteBar}
        {conflictDialog}
        <SeasonScreen
          progress={progress}
          account={account}
          online={isCloudConfigured}
          onPrepare={() => setScreen({ name: 'prep', target: { kind: 'season' } })}
          onClaim={handleClaimSeason}
          onBack={() => setScreen({ name: 'map' })}
        />
      </div>
    );
  }

  if (screen.name === 'events') {
    return (
      <div className="min-h-screen bg-amber-50">
        {muteBar}
        {conflictDialog}
        <EventCalendar
          progress={progress}
          now={new Date()}
          weekday={eventDay}
          simulated={simulatedDay}
          onSimulate={setSimulatedDay}
          onPrepare={(event) => setScreen({ name: 'prep', target: { kind: 'event', event } })}
          onOpenDojo={() => setScreen({ name: 'prep', target: { kind: 'dojo' } })}
          onBack={() => setScreen({ name: 'map' })}
        />
      </div>
    );
  }

  if (screen.name === 'upgrades') {
    return (
      <div className="min-h-screen bg-amber-50">
        {muteBar}
        {conflictDialog}
        <UpgradeScreen
          progress={progress}
          onPurchase={handlePurchase}
          onSetForm={handleSetForm}
          onUnlockTrueForm={handleUnlockTrueForm}
          onUpgradeAttachment={handleUpgradeAttachment}
          onSelectAttachment={handleSelectAttachment}
          onReset={() => commit(createDefaultProgress())}
          onBack={() => setScreen({ name: 'map' })}
        />
      </div>
    );
  }

  if (screen.name === 'gacha') {
    return (
      <div className="min-h-screen bg-amber-50">
        {muteBar}
        {conflictDialog}
        <GachaScreen
          progress={progress}
          sound={sound}
          onPull={handlePull}
          onRedeem={handleRedeem}
          onBack={() => setScreen({ name: 'map' })}
        />
      </div>
    );
  }

  const spareCount = DOG_ORDER.reduce((sum, id) => sum + progress.spares[id], 0);
  // Der exklusive Stempelkarten-Hund zählt nicht zu den Hunden aus Stages und Kapseln.
  const missingDogs = DOG_ORDER.filter((id) => DOGS[id].rarity !== 'exclusive' && DOGS[id].rarity !== 'crazed' && !progress.owned.includes(id)).length;
  const dailyReady = canClaimDaily(progress, today);
  const seasonRewardReady = pendingSeasons(progress, new Date()).length > 0;
  const cloudLabel = account
    ? syncStatus.state === 'syncing'
      ? '☁️ Synchronisiere …'
      : syncStatus.state === 'error'
        ? '☁️ ⚠ Sync-Fehler'
        : `☁️ ${account.email}`
    : '☁️ Account / Cloud-Save';
  const dojoRank = dojoRankForScore(progress.dojoHighscore);
  const dojoTraits = stageTraits(DOJO_ARENA);

  return (
    <main className="flex min-h-screen flex-col items-center gap-5 bg-amber-50 p-4 text-stone-900 sm:p-6">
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
        </div>
      </div>
      {conflictDialog}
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
          onSyncNow={() => syncCloud(progressRef.current)}
          kennelName={progress.kennelName}
          onSetKennelName={handleSetKennelName}
          onClose={() => setAuthOpen(false)}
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
        <h1 className="text-5xl font-black tracking-tight sm:text-6xl">
          The Battle <span className="text-orange-500">Dogs</span>
        </h1>
        <p className="mt-2 text-lg font-semibold text-stone-600">
          Verteidige die Hundehütte und zerlege den Riesen-Staubsauger.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <div className="rounded-xl border-4 border-stone-900 bg-yellow-300 px-4 py-2 text-xl font-black tabular-nums shadow-[0_4px_0_0_#1c1917]">
          ⭐ {progress.xp} XP
        </div>
        <div className="rounded-xl border-4 border-stone-900 bg-amber-300 px-4 py-2 text-xl font-black tabular-nums shadow-[0_4px_0_0_#1c1917]">
          🦴 {progress.bones}
        </div>
        <BigButton variant="secondary" onClick={() => setScreen({ name: 'upgrades' })}>
          Zwinger &amp; Upgrades
        </BigButton>
        <BigButton onClick={() => setScreen({ name: 'gacha' })}>
          {spareCount > 0 ? `Kapseln (${spareCount} Duplikate)` : 'Kapseln'}
        </BigButton>
        <button
          type="button"
          onClick={() => setScreen({ name: 'events' })}
          className="flex items-center gap-2 rounded-xl border-4 border-stone-900 px-4 py-2 text-left font-black text-white shadow-[0_4px_0_0_#1c1917] transition hover:brightness-110 active:translate-y-1 active:shadow-none"
          style={{ backgroundColor: EVENT_INFO[WEEKDAY_EVENTS[eventDay]].color }}
        >
          <span className="text-2xl" aria-hidden>
            📅
          </span>
          <span className="leading-tight" style={{ textShadow: '0 1px 0 #1c1917' }}>
            <span className="block text-lg">Event-Kalender</span>
            <span className="block text-xs">
              Heute: {EVENT_INFO[WEEKDAY_EVENTS[eventDay]].icon} {EVENT_INFO[WEEKDAY_EVENTS[eventDay]].name}
            </span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => setScreen({ name: 'arena' })}
          className="flex items-center gap-2 rounded-xl border-4 border-stone-900 bg-orange-400 px-4 py-2 text-left font-black text-white shadow-[0_4px_0_0_#1c1917] transition hover:brightness-110 active:translate-y-1 active:shadow-none"
        >
          <span className="text-2xl" aria-hidden>
            ⚔️
          </span>
          <span className="leading-tight" style={{ textShadow: '0 1px 0 #1c1917' }}>
            <span className="block text-lg">Zwinger-Arena</span>
            <span className="block text-xs tabular-nums">🏆 {progress.arenaRating} Arena-Punkte</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => setScreen({ name: 'season' })}
          className="relative flex items-center gap-2 rounded-xl border-4 border-stone-900 bg-fuchsia-500 px-4 py-2 text-left font-black text-white shadow-[0_4px_0_0_#1c1917] transition hover:brightness-110 active:translate-y-1 active:shadow-none"
        >
          <span className="text-2xl" aria-hidden>
            🏆
          </span>
          <span className="leading-tight" style={{ textShadow: '0 1px 0 #1c1917' }}>
            <span className="block text-lg">Dojo-Saison</span>
            <span className="block text-xs">
              {seasonId(new Date())} · Regel {seasonRule(new Date()).id}: {seasonRule(new Date()).name}
            </span>
          </span>
          {seasonRewardReady && (
            <span className="absolute -right-2 -top-2 grid h-6 w-6 animate-bounce place-items-center rounded-full border-2 border-stone-900 bg-red-500 text-xs font-black text-white">
              !
            </span>
          )}
        </button>
      </div>

      {/* Kartenansicht */}
      <WorldMap
        progress={progress}
        world={mapWorld}
        onWorldChange={setMapWorld}
        onPrepare={(stage) => setScreen({ name: 'prep', target: { kind: 'stage', stage } })}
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
          <BigButton onClick={() => setScreen({ name: 'prep', target: { kind: 'dojo' } })}>Dojo vorbereiten</BigButton>
          {dojoBoneFactor(eventDay) > 1 && (
            <span className="animate-pulse rounded-lg border-2 border-stone-900 bg-pink-400 px-2 py-0.5 text-xs font-black text-white">
              🥋 Dojo-Boost: {dojoBoneFactor(eventDay)}× Knochen
            </span>
          )}
          <button
            type="button"
            onClick={() => setLeaderboardOpen(true)}
            className="w-full rounded-xl border-4 border-stone-900 bg-yellow-300 px-3 py-1.5 text-sm font-black shadow-[0_3px_0_0_#1c1917] transition active:translate-y-0.5 active:shadow-none"
          >
            🏆 Globale Bestenliste
          </button>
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
