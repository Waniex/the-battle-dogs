import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { TRAIT_INFO, describeAbility } from '../game/combat';
import {
  DAMAGE_NUMBER_LABEL,
  loadBattleSettings,
  nextBattleSpeed,
  nextDamageNumberMode,
  saveBattleSettings,
  type BattleSettings,
} from '../game/battleSettings';
import { ATTACHMENTS, DOG_TAG_INFO, DOG_TAG_ORDER, WORLD, describeAttachment, getDogDef } from '../game/config';
import { BOOSTERS, type BoosterId } from '../game/boosters';
import { GameEngine } from '../game/GameEngine';
import type { HouseSkinId } from '../game/houseSkins';
import { Renderer } from '../game/Renderer';
import { SoundManager } from '../game/SoundManager';
import { DOJO_THEME_LABEL, dojoRankForScore, dojoWaveTheme, nextDojoRank } from '../game/dojo';
import type { BattleReward, BattleSetup, DojoReport, TreasureFind, UpgradeLevels } from '../game/progress';
import type { ArenaDefenseEntry, ArenaResult } from '../game/arena';
import { TREASURE_QUALITIES, getStage, type ArenaDef, type WorldBonuses } from '../data/stages';
import type { BossHud, DogForm, DogId, EnemyId, GameMode, HudSnapshot, SlotSnapshot, Trait } from '../game/types';
import { FLOOR_MODIFIERS } from '../data/towerFloors';
import { UnitIcon } from './UnitIcon';

const STEP = 1 / 60;
const MAX_STEPS_PER_FRAME = 5;
/** Kurzes Einfrieren der Spiellogik bei kritischen Treffern (Hitstop). */
const HITSTOP_SECONDS = 0.04;

/** Symbol je Attribut für den Boss-Lebensbalken. */
const TRAIT_ICON: Record<Trait, string> = {
  NORMAL: '⚪',
  FELINE: '🐱',
  ARMORED: '🛡️',
  AIRBORNE: '🪽',
  BOSS: '👑',
};

/** Sekunden als mm:ss, z. B. 02:45. */
function formatClock(totalSeconds: number): string {
  const whole = Math.max(0, Math.ceil(totalSeconds));
  return `${String(Math.floor(whole / 60)).padStart(2, '0')}:${String(whole % 60).padStart(2, '0')}`;
}

function formatScore(score: number): string {
  return Math.floor(score).toLocaleString('de-DE');
}

interface GameScreenProps {
  sound: SoundManager;
  mode: GameMode;
  /** Kampagnen-Stage oder Dojo-Arena. */
  stage: ArenaDef;
  upgrades: UpgradeLevels;
  deck: DogId[];
  forms: Record<DogId, DogForm>;
  /** Dauerhafte Welt-Boni aus den gesammelten Schätzen. */
  bonuses: WorldBonuses;
  /** Hütten-Aufsatz für diesen Kampf. */
  attachment: BattleSetup['attachment'];
  /** Arena: Verteidigungs-Team des Gegners. */
  arenaDefense?: ReadonlyArray<ArenaDefenseEntry>;
  /** Bereits bezahlte Kampf-Booster; gelten nur für den ersten Durchgang, „Nochmal spielen" startet ohne. */
  boosters?: ReadonlyArray<BoosterId>;
  /** Design der eigenen Hütte. */
  houseSkin?: HouseSkinId;
  /** Kampagnen-Stage: Prestige-Stufe des Spielers für die New-Game+-Gegnerverstärkung. */
  newGamePlus?: number;
  /** Ob die kostenlose Auto-Rudel-CPU freigeschaltet ist (ab Stage 1-3). */
  autoPilotAvailable?: boolean;
  /**
   * Kampagne: wird genau einmal pro Kampf aufgerufen und liefert die gutgeschriebene Belohnung.
   * boosters sind die in diesem Durchgang aktiven Booster (z. B. für das Schatz-Radar).
   */
  onBattleEnd: (won: boolean, enemyBaseHpRatio: number, boosters: ReadonlyArray<BoosterId>) => BattleReward;
  /** Dojo: wird genau einmal pro Durchgang aufgerufen und liefert das Zeugnis. */
  onDojoEnd: (score: number, wave: number) => DojoReport;
  /**
   * Arena: wird genau einmal pro Kampf aufgerufen; wertet den Kampf (online über den Server)
   * und liefert das Ergebnis für den Endbildschirm. Wirft nie, Fehler landen als lokale Wertung im Ergebnis.
   */
  onArenaEnd?: (won: boolean) => Promise<ArenaResult>;
  /** Beschriftung des Knopfs, der den Kampf verlässt, z. B. „Zur Karte" oder „Zum Kalender". */
  exitLabel?: string;
  onExit: () => void;
  /** Kampagne: nach einem Sieg direkt zur nächsten Stage; fehlt, wenn es keine spielbare nächste Stage gibt. */
  onNext?: () => void;
  /** Beschriftung des Knopfs, z. B. „Nächstes Level: 1-3“. */
  nextLabel?: string;
  /** Meldet alle Gegnerarten, die erschienen sind: beim Kampfende und beim Verlassen des Kampfs (Lexikon). */
  onEncounter?: (enemies: EnemyId[]) => void;
}

export function GameScreen({
  sound,
  mode,
  stage,
  upgrades,
  deck,
  forms,
  bonuses,
  attachment,
  arenaDefense,
  boosters,
  houseSkin,
  newGamePlus,
  autoPilotAvailable = false,
  onBattleEnd,
  onDojoEnd,
  onArenaEnd,
  exitLabel = 'Zur Karte',
  onExit,
  onNext,
  nextLabel = 'Nächstes Level',
  onEncounter,
}: GameScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Tempo, Auto-Rudel-CPU und Schadenszahlen merkt sich das Gerät über alle Kämpfe hinweg.
  const [settings, setSettings] = useState<BattleSettings>(loadBattleSettings);
  // Upgrades, Deck, Boni und Aufsatz gelten für den ganzen Kampf, deshalb wird die Engine nur einmal gebaut.
  const [engine] = useState(() => {
    const created = new GameEngine({
      mode,
      stage,
      upgrades,
      deck,
      forms,
      bonuses,
      attachment,
      arenaDefense,
      boosters,
      houseSkin,
      newGamePlus,
      autoPilotAvailable,
    });
    created.setSpeed(settings.speed);
    created.setAutoPilot(settings.autoPilot);
    return created;
  });
  const damageNumbersRef = useRef(settings.damageNumbers);
  damageNumbersRef.current = settings.damageNumbers;
  const waveBoxRef = useRef<HTMLDivElement>(null);
  const bossTop = useFloatingBottom(waveBoxRef);
  const [hud, setHud] = useState<HudSnapshot>(() => engine.getHudSnapshot());
  const [muted, setMuted] = useState(sound.muted);
  const [reward, setReward] = useState<BattleReward | null>(null);
  const [report, setReport] = useState<DojoReport | null>(null);
  const rewardedRef = useRef(false);
  const onBattleEndRef = useRef(onBattleEnd);
  onBattleEndRef.current = onBattleEnd;
  const onDojoEndRef = useRef(onDojoEnd);
  onDojoEndRef.current = onDojoEnd;
  const [arenaResult, setArenaResult] = useState<ArenaResult | null>(null);
  const onArenaEndRef = useRef(onArenaEnd);
  onArenaEndRef.current = onArenaEnd;
  const onEncounterRef = useRef(onEncounter);
  onEncounterRef.current = onEncounter;

  // Wer den Kampf vorzeitig verlässt, hat die Gegner trotzdem gesehen.
  useEffect(() => () => onEncounterRef.current?.(engine.encounteredEnemies), [engine]);

  // 60-FPS-Loop: fester Logik-Zeitschritt, Rendering pro Animation-Frame.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = WORLD.width * dpr;
    canvas.height = WORLD.height * dpr;
    const renderer = new Renderer(ctx, dpr);

    let frameId = 0;
    let last = performance.now();
    let accumulator = 0;
    /** Restdauer des Hitstops nach einem Krit: Die Logik steht kurz still, das Bild läuft weiter. */
    let hitstop = 0;

    const frame = (now: number) => {
      const delta = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (hitstop > 0) {
        hitstop = Math.max(0, hitstop - delta);
      } else {
        accumulator += delta;
        let steps = 0;
        while (accumulator >= STEP && steps < MAX_STEPS_PER_FRAME) {
          // Bei 2x und 3x rechnet die Engine diesen Schritt als zwei bzw. drei Sub-Steps.
          engine.advance(STEP);
          accumulator -= STEP;
          steps++;
        }
        if (steps === MAX_STEPS_PER_FRAME) accumulator = 0;
      }

      for (const event of engine.drainEvents()) {
        sound.handle(event);
        renderer.onEvent(event);
        if (event.type === 'hit' && event.kind === 'crit') hitstop = HITSTOP_SECONDS;
      }
      if (engine.status !== 'playing' && !rewardedRef.current) {
        rewardedRef.current = true;
        onEncounterRef.current?.(engine.encounteredEnemies);
        if (engine.mode === 'DOJO') {
          setReport(onDojoEndRef.current(engine.score, engine.wave));
        } else if (engine.mode === 'ARENA') {
          const arenaEnd = onArenaEndRef.current;
          if (arenaEnd) void arenaEnd(engine.status === 'won').then(setArenaResult);
        } else {
          const ratio = engine.enemyBase.hp / engine.enemyBase.maxHp;
          setReward(onBattleEndRef.current(engine.status === 'won', ratio, [...engine.boosters]));
        }
      }
      renderer.damageNumbers = damageNumbersRef.current;
      renderer.render(engine, delta);
      setHud(engine.getHudSnapshot());
      frameId = requestAnimationFrame(frame);
    };
    frameId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(frameId);
  }, [engine, sound]);

  const deploy = useCallback(
    (id: DogId) => {
      sound.unlock();
      engine.deploy(id);
    },
    [engine, sound],
  );

  const upgradeBowl = useCallback(() => {
    sound.unlock();
    engine.upgradeBowl();
  }, [engine, sound]);

  const fireTower = useCallback(() => {
    sound.unlock();
    engine.fireTower();
  }, [engine, sound]);

  const restart = useCallback(() => {
    sound.unlock();
    engine.restart();
    rewardedRef.current = false;
    setReward(null);
    setReport(null);
  }, [engine, sound]);

  const toggleMute = useCallback(() => {
    sound.muted = !sound.muted;
    setMuted(sound.muted);
  }, [sound]);

  const updateSettings = useCallback((patch: Partial<BattleSettings>) => {
    setSettings((current) => ({ ...current, ...patch }));
  }, []);

  useEffect(() => saveBattleSettings(settings), [settings]);

  const cycleSpeed = useCallback(() => {
    const speed = nextBattleSpeed(engine.speed);
    engine.setSpeed(speed);
    updateSettings({ speed });
  }, [engine, updateSettings]);

  const toggleAutoPilot = useCallback(() => {
    if (!engine.autoPilotAvailable) return;
    sound.unlock();
    engine.setAutoPilot(!engine.autoPilot);
    updateSettings({ autoPilot: engine.autoPilot });
  }, [engine, sound, updateSettings]);

  const cycleDamageNumbers = useCallback(() => {
    updateSettings({ damageNumbers: nextDamageNumberMode(settings.damageNumbers) });
  }, [settings.damageNumbers, updateSettings]);

  // Tastatur: 1-5 Hunde, Q Fressnapf, W Hütten-Aufsatz, P Pause, S Tempo, A Auto-Rudel-CPU.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      const key = event.key.toLowerCase();
      const slotIndex = ['1', '2', '3', '4', '5'].indexOf(key);
      if (slotIndex >= 0 && slotIndex < deck.length) deploy(deck[slotIndex]);
      else if (key === 'q') upgradeBowl();
      else if (key === 'w') fireTower();
      else if (key === 'p') engine.togglePause();
      else if (key === 's') cycleSpeed();
      else if (key === 'a') toggleAutoPilot();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deploy, upgradeBowl, fireTower, engine, deck, cycleSpeed, toggleAutoPilot]);

  const minutes = Math.floor(hud.elapsed / 60);
  const seconds = Math.floor(hud.elapsed % 60);
  const isDojo = hud.mode === 'DOJO';
  const isArena = hud.mode === 'ARENA';
  const liveRank = dojoRankForScore(hud.score);
  const upcomingRank = nextDojoRank(hud.score);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 p-3 max-sm:gap-2 max-sm:p-2 2xl:max-w-7xl short:h-dvh short:max-w-none short:gap-1 short:p-1">
      {/*
        Im Handy-Querformat bestimmt die Bildschirmhöhe die Breite des Spielfelds: Höhe minus
        untere Leiste (84 px), Ränder und Abstände, mal Seitenverhältnis 1200 : 440, plus Rahmen.
      */}
      <div className="relative overflow-hidden rounded-2xl border-4 border-stone-900 bg-sky-200 shadow-[0_6px_0_0_#1c1917] short:mx-auto short:w-[min(100%,calc((100dvh-104px)*2.7273+8px))] short:rounded-xl short:shadow-none">
        {/*
          Obere HUD-Leiste: Auf großen Bildschirmen und im Handy-Querformat schweben die Kästen über dem
          Canvas (contents löst die Leiste auf), im Hochformat stehen sie als eigene Zeile darüber und verdecken nichts.
        */}
        <div className="flex flex-wrap items-stretch justify-between gap-1.5 border-b-4 border-stone-900 bg-amber-50 p-1.5 sm:items-start sm:gap-2 sm:p-2 short:contents lg:contents">
        {/* Leckerli-Zähler */}
        <div className="rounded-xl border-2 border-stone-900 bg-amber-100/95 px-3 py-1 shrink-0 text-stone-900 shadow-[0_3px_0_0_#1c1917] max-sm:rounded-lg max-sm:px-2 max-sm:py-0.5 short:absolute short:left-1.5 short:top-1.5 short:z-10 short:rounded-lg short:px-2 short:py-0.5 lg:absolute lg:left-3 lg:top-3">
          <div className="text-xs font-bold uppercase tracking-wide text-amber-800 max-sm:hidden short:hidden">Leckerlis</div>
          <div className="text-xl font-black tabular-nums leading-tight max-sm:text-base short:text-base">
            🦴 {hud.treats} <span className="text-sm font-bold text-stone-500 short:text-xs">/ {hud.maxTreats}</span>
          </div>
          <div className="text-xs font-semibold text-stone-600 short:text-[10px]">+{hud.regenPerSecond} pro Sekunde</div>
          <div
            className={`mt-0.5 rounded-md px-1.5 text-xs font-black tabular-nums short:text-[10px] ${
              hud.dogsOnField >= hud.deployLimit ? 'animate-pulse bg-red-600 text-white' : 'bg-stone-900 text-white'
            }`}
            title={Number.isFinite(hud.deployLimit) ? 'Höchstens so viele eigene Hunde gleichzeitig auf dem Feld' : 'Im Dojo gibt es kein Hunde-Limit'}
          >
            {!Number.isFinite(hud.deployLimit)
              ? `🐕 ${hud.dogsOnField} auf dem Feld · kein Limit`
              : hud.dogsOnField >= hud.deployLimit
                ? `Rudel voll (${hud.dogsOnField}/${hud.deployLimit})`
                : `🐕 ${hud.dogsOnField} / ${hud.deployLimit} auf dem Feld`}
          </div>
          {hud.boosters.length > 0 && <BoosterBadges boosters={hud.boosters} sniperCharge={hud.sniperCharge} />}
          {hud.floorModifier && (
            <div
              className="mt-0.5 rounded-md bg-violet-700 px-1.5 text-xs font-black text-white short:text-[10px]"
              title={FLOOR_MODIFIERS[hud.floorModifier].description}
            >
              {FLOOR_MODIFIERS[hud.floorModifier].icon} {FLOOR_MODIFIERS[hud.floorModifier].label}
            </div>
          )}
        </div>

        {/* Wellen-Anzeige (im Endbildschirm ausgeblendet, damit sie die Überschrift nicht stört) */}
        <div ref={waveBoxRef} className={`min-w-0 flex-1 rounded-xl max-sm:rounded-lg max-sm:px-1.5 max-sm:py-0.5 sm:flex-none short:absolute short:left-1/2 short:top-1.5 short:z-10 short:w-auto short:-translate-x-1/2 short:rounded-lg short:px-2 short:py-0 lg:absolute lg:left-1/2 lg:top-3 lg:-translate-x-1/2 ${hud.status === 'playing' ? '' : 'short:hidden lg:hidden'} border-2 border-stone-900 bg-white/90 px-3 py-1 text-center text-stone-900 shadow-[0_3px_0_0_#1c1917]`}>
          {isDojo ? (
            <>
              <div
                className={`text-2xl font-black tabular-nums leading-tight short:text-base ${hud.timeLeft <= 15 ? 'text-red-600' : ''}`}
              >
                ⏱ {formatClock(hud.timeLeft)}
              </div>
              <div className="text-sm font-black short:text-xs">
                Welle {hud.wave}
                {hud.wave > 0 && (
                  <span className="font-bold text-stone-600"> · {DOJO_THEME_LABEL[dojoWaveTheme(hud.wave)]}</span>
                )}
              </div>
              <div className="text-base font-black tabular-nums text-fuchsia-800 short:text-sm">{formatScore(hud.score)} Punkte</div>
              <div className="text-xs font-bold text-stone-600 max-sm:hidden short:hidden">
                Rang: {liveRank.name}
                {upcomingRank && (
                  <span className="tabular-nums"> · noch {formatScore(upcomingRank.minScore - hud.score)}</span>
                )}
              </div>
            </>
          ) : isArena ? (
            <>
              <div className="truncate text-xs font-bold text-stone-600 max-sm:hidden short:hidden">{stage.name}</div>
              <div
                className={`text-xl font-black short:text-base tabular-nums leading-tight ${hud.timeLeft <= 30 ? 'text-red-600' : ''}`}
              >
                ⏱ {formatClock(hud.timeLeft)}
              </div>
              <div className="flex items-center justify-center gap-1 text-xs font-bold tabular-nums text-stone-600">
                Gegner 🦴 {hud.enemyTreats}
                {hud.nextDefender && (
                  <>
                    · als Nächstes <UnitIcon kind={hud.nextDefender} className="h-5 w-auto" />
                  </>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="truncate text-xs font-bold text-stone-600 max-sm:hidden short:hidden">{stage.name}</div>
              <div className="text-sm font-black">Welle {hud.wave}</div>
              <div className="text-xs font-semibold tabular-nums text-stone-600">
                nächste in {Math.ceil(hud.nextWaveIn)} s
              </div>
              <SuddenDeathLine secondsLeft={hud.suddenDeathIn} active={hud.suddenDeath} />
            </>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap justify-end gap-1 sm:gap-2 short:absolute short:right-1.5 short:top-1.5 short:z-10 short:max-w-[45%] short:gap-1 lg:absolute lg:right-3 lg:top-3 lg:max-w-[40%]">
          <HudButton label={`Tempo ${hud.speed}x (Taste S)`} onClick={cycleSpeed} active={hud.speed > 1}>
            {`${hud.speed}x`}
          </HudButton>
          <AutoPilotButton available={hud.autoPilotAvailable} active={hud.autoPilot} onClick={toggleAutoPilot} />
          <button
            type="button"
            onClick={cycleDamageNumbers}
            title="Schadenszahlen: Alle, nur kritische Treffer oder keine"
            className="flex h-10 flex-col items-center justify-center rounded-xl border-2 border-stone-900 bg-white/90 px-1.5 text-[10px] font-black leading-tight text-stone-900 shadow-[0_3px_0_0_#1c1917] transition hover:bg-white active:translate-y-0.5 active:shadow-none short:h-8 short:rounded-lg short:text-[9px]"
          >
            <span className="text-stone-500">Zahlen</span>
            <span>{DAMAGE_NUMBER_LABEL[settings.damageNumbers]}</span>
          </button>
          <HudButton label={muted ? 'Ton an' : 'Ton aus'} onClick={toggleMute}>
            {muted ? '🔇' : '🔊'}
          </HudButton>
          <HudButton label={hud.paused ? 'Weiter' : 'Pause'} onClick={() => engine.togglePause()}>
            {hud.paused ? '▶' : '⏸'}
          </HudButton>
        </div>

        {hud.boss && hud.status === 'playing' && (
          <div
            className={
              bossTop === null
                ? 'basis-full'
                : 'absolute left-1/2 z-10 w-[min(92%,34rem)] -translate-x-1/2'
            }
            style={bossTop === null ? undefined : { top: bossTop + 6 }}
          >
            <BossBar key={hud.boss.uid} boss={hud.boss} />
          </div>
        )}
        </div>

        <canvas ref={canvasRef} className="block h-auto w-full" />

        {/* Pause und Endbildschirme liegen über dem ganzen Fenster, damit auf kleinen Bildschirmen nichts abgeschnitten wird. */}
        {hud.paused && hud.status === 'playing' && (
          <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-stone-900/70 p-4">
            <div className="text-4xl font-black text-white">Pause</div>
            <div className="flex gap-3">
              <BigButton onClick={() => engine.togglePause()}>Weiter</BigButton>
              <BigButton variant="secondary" onClick={onExit}>
                Zum Menü
              </BigButton>
            </div>
          </div>
        )}

        {hud.status !== 'playing' && isDojo && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/80 text-center">
          <div className="flex min-h-full flex-col items-center justify-center gap-2 p-3 sm:p-4">
            <div className="text-2xl font-black text-yellow-300 sm:text-4xl">Dojo-Zeugnis</div>
            <p className="hidden text-sm font-semibold text-white sm:block">
              {hud.status === 'won'
                ? 'Die drei Minuten sind um. Der Meister nickt anerkennend.'
                : 'Die Hundehütte ist gefallen. Der Meister wertet trotzdem.'}
            </p>
            {report && (
              <div className="flex flex-col items-center gap-1 rounded-2xl border-4 border-stone-900 bg-amber-50 px-4 py-2 text-stone-900 shadow-[0_5px_0_0_#1c1917] sm:gap-1.5 sm:px-6 sm:py-3">
                {report.newHighscore && (
                  <div className="animate-pulse rounded-lg border-2 border-stone-900 bg-red-500 px-3 py-0.5 text-sm font-black text-white">
                    NEUER HIGHSCORE!
                  </div>
                )}
                <div className="text-2xl font-black tabular-nums leading-tight sm:text-4xl">
                  {formatScore(report.score)} Punkte
                </div>
                <div className="text-sm font-bold tabular-nums text-stone-600">
                  Welle {report.wave} erreicht ·{' '}
                  {report.newHighscore
                    ? `alter Rekord ${formatScore(report.previousHighscore)}`
                    : `Rekord ${formatScore(report.previousHighscore)}`}
                </div>
                <div className="rounded-xl border-2 border-stone-900 bg-fuchsia-200 px-4 py-1 text-xl font-black">
                  🥋 {report.rank.name}
                </div>
                {report.place !== null && (
                  <div className="text-xs font-black text-amber-700">🏆 Platz {report.place} der Dojo-Bestenliste</div>
                )}
                <div className="text-lg font-black tabular-nums">
                  ⭐ +{report.xp} XP
                  {report.bones > 0 && <span className="ml-3">🦴 +{report.bones}</span>}
                  {report.boneFactor > 1 && (
                    <span className="ml-2 rounded bg-pink-500 px-1.5 text-xs text-white">Dojo-Boost ×{report.boneFactor}</span>
                  )}
                </div>
                {report.newRanks.map((rank) => (
                  <div key={rank.id} className="text-xs font-bold text-emerald-700">
                    Rang zum ersten Mal erreicht: {rank.name} (+{rank.milestoneBones} Knochen)
                  </div>
                ))}
              </div>
            )}
            <div className="text-xs font-semibold tabular-nums text-stone-200">
              {hud.dogsDeployed} Hunde geschickt · {hud.enemiesDefeated} Gegner besiegt
            </div>
            <div className="mt-1 flex flex-wrap justify-center gap-3">
              <BigButton onClick={restart}>Nochmal ins Dojo</BigButton>
              <BigButton variant="secondary" onClick={onExit}>
                {exitLabel}
              </BigButton>
            </div>
          </div>
          </div>
        )}

        {hud.status !== 'playing' && !isDojo && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/80 text-center">
          <div className="flex min-h-full flex-col items-center justify-center gap-3 p-4">
            <div
              className={`text-4xl font-black sm:text-5xl ${hud.status === 'won' ? 'text-yellow-300' : 'text-red-400'}`}
            >
              {hud.status === 'won' ? 'Sieg! Wuff!' : 'Niederlage …'}
            </div>
            <p className="max-w-md text-base font-semibold text-white">
              {isArena
                ? hud.status === 'won'
                  ? `Die ${stage.enemyBaseName} ist erobert. Dein Rudel steigt in der Arena auf!`
                  : 'Das gegnerische Rudel war heute stärker. Stell dein Deck neu auf und such dir den nächsten Gegner.'
                : hud.status === 'won'
                  ? `Der ${stage.enemyBaseName} ist zerlegt. Das Revier gehört wieder den Hunden!`
                  : 'Die Hundehütte ist gefallen. Schüttel dich kurz und versuch es noch einmal.'}
            </p>
            {reward && (
              <div className="rounded-xl border-4 border-stone-900 bg-yellow-300 px-4 py-1 text-xl font-black tabular-nums text-stone-900 shadow-[0_4px_0_0_#1c1917]">
                ⭐ +{reward.xp} XP
                {reward.bones > 0 && <span className="ml-3">🦴 +{reward.bones}</span>}
                {reward.firstClear && <span className="ml-2 text-sm">(Erstsieg-Bonus!)</span>}
                {hud.status === 'lost' && reward.xp > 0 && <span className="ml-2 text-sm">(Trostpreis)</span>}
              </div>
            )}
            {reward && <TagLine tags={reward.dogTags} />}
            {reward?.unlockedDog && (
              <div className="flex items-center gap-3 rounded-xl border-4 border-stone-900 bg-violet-200 px-4 py-2 text-left text-stone-900 shadow-[0_4px_0_0_#1c1917]">
                <UnitIcon kind={reward.unlockedDog} className="h-14 w-auto shrink-0" />
                <div>
                  <div className="text-base font-black">{getDogDef(reward.unlockedDog, 'normal').name} schließt sich an!</div>
                  <div className="text-xs font-bold text-stone-600">Ab sofort im Zwinger und fürs Deck verfügbar.</div>
                </div>
              </div>
            )}
            {reward?.treasure && <TreasureLine find={reward.treasure} />}
            {isArena && <ArenaResultLine result={arenaResult} />}
            <div className="text-sm font-semibold tabular-nums text-stone-200">
              Zeit {minutes}:{String(seconds).padStart(2, '0')}
              {!isArena && ` · Welle ${hud.wave}`} · {hud.dogsDeployed} Hunde geschickt · {hud.enemiesDefeated}{' '}
              {isArena ? 'Hunde' : 'Gegner'} besiegt
            </div>
            <div className="mt-2 flex flex-wrap justify-center gap-3">
              {/* In der Arena zählt jeder Kampf einzeln; eine Revanche gibt es über eine neue Gegnersuche. */}
              {hud.status === 'won' && onNext && <BigButton onClick={onNext}>{`${nextLabel} ▶`}</BigButton>}
              {!isArena && (
                <BigButton variant={hud.status === 'won' && onNext ? 'secondary' : 'primary'} onClick={restart}>
                  Nochmal spielen
                </BigButton>
              )}
              <BigButton variant={isArena ? 'primary' : 'secondary'} onClick={onExit}>
                {exitLabel}
              </BigButton>
            </div>
          </div>
          </div>
        )}
      </div>

      {/*
        Untere HUD-Leiste: Fressnapf links, Einheiten-Slots in der Mitte, Hütten-Aufsatz rechts.
        Auf schmalen Bildschirmen stehen Fressnapf und Aufsatz nebeneinander und die Slots als Raster darunter.
      */}
      <div className="grid grid-cols-2 items-stretch gap-2 sm:grid-cols-[auto_minmax(0,1fr)_auto] short:h-[84px] short:shrink-0 short:gap-1 lg:gap-3">
        <button
          type="button"
          onClick={upgradeBowl}
          disabled={hud.bowlUpgradeCost === null}
          className={`flex w-full flex-col items-center justify-center rounded-2xl border-4 border-stone-900 px-1 py-2 text-stone-900 shadow-[0_5px_0_0_#1c1917] transition active:translate-y-1 active:shadow-none max-sm:rounded-xl max-sm:py-1 max-sm:shadow-[0_3px_0_0_#1c1917] sm:w-24 short:w-20 short:rounded-xl short:py-0.5 short:shadow-[0_3px_0_0_#1c1917] lg:w-32 ${
            hud.bowlUpgradeCost === null
              ? 'bg-yellow-300'
              : hud.bowlAffordable
                ? 'bg-orange-300 hover:bg-orange-200'
                : 'bg-stone-300 text-stone-500'
          }`}
        >
          <span className="text-3xl leading-none max-sm:text-2xl short:text-xl">🥣</span>
          <span className="text-sm font-black">Fressnapf</span>
          <span className="text-xs font-bold short:text-[10px] short:leading-tight">
            Level {hud.bowlLevel} / {hud.bowlMaxLevel}
          </span>
          <span className="mt-1 rounded-md bg-stone-900 px-2 py-0.5 text-xs font-black tabular-nums text-white short:mt-0 short:py-0">
            {hud.bowlUpgradeCost === null ? 'MAX' : `🦴 ${hud.bowlUpgradeCost}`}
          </span>
          <span className="mt-0.5 text-[10px] font-bold text-stone-600 max-sm:hidden short:hidden">Taste Q</span>
        </button>

        <div className="order-last col-span-2 grid min-w-0 grid-cols-5 gap-1 sm:order-none sm:col-span-1 sm:flex sm:items-stretch sm:justify-center sm:gap-2">
          {hud.slots.map((slot, index) => (
            <UnitSlot key={slot.id} slot={slot} hotkey={index + 1} onDeploy={deploy} />
          ))}
        </div>

        <button
          type="button"
          onClick={fireTower}
          disabled={hud.towerDisabled}
          title={
            hud.towerDisabled
              ? 'Auf dieser Turm-Etage ist der Hütten-Aufsatz abgeschaltet.'
              : `${ATTACHMENTS[hud.towerId].name} (Level ${hud.towerLevel}): ${describeAttachment(hud.towerId, hud.towerLevel)}`
          }
          className={`flex w-full flex-col items-center justify-center rounded-2xl border-4 border-stone-900 px-1 py-2 text-stone-900 shadow-[0_5px_0_0_#1c1917] transition active:translate-y-1 active:shadow-none max-sm:rounded-xl max-sm:py-1 max-sm:shadow-[0_3px_0_0_#1c1917] sm:w-24 short:w-20 short:rounded-xl short:py-0.5 short:shadow-[0_3px_0_0_#1c1917] lg:w-32 ${
            hud.towerReady ? 'animate-pulse bg-yellow-300 hover:bg-yellow-200' : 'bg-stone-300 text-stone-500'
          }`}
        >
          <span className="text-3xl leading-none max-sm:text-2xl short:text-xl">{ATTACHMENTS[hud.towerId].icon}</span>
          <span className="text-center text-xs font-black leading-tight short:line-clamp-1 short:text-[10px] lg:text-sm">{ATTACHMENTS[hud.towerId].name}</span>
          <span className="text-xs font-bold tabular-nums">
            {hud.towerDisabled ? '🚫 Abgeschaltet' : hud.towerReady ? 'WUFF! Bereit' : `lädt ${Math.ceil(hud.towerSecondsLeft)} s`}
          </span>
          <span className="mt-1 block h-2 w-full shrink-0 overflow-hidden rounded-full border border-stone-900 bg-stone-500 short:mt-0.5">
            <span
              className={`block h-full ${hud.towerReady ? 'bg-yellow-400' : 'bg-sky-400'}`}
              style={{ width: `${hud.towerCharge * 100}%` }}
            />
          </span>
          <span className="mt-0.5 text-[10px] font-bold text-stone-600 max-sm:hidden short:hidden">Taste W</span>
        </button>
      </div>

      <p className="hidden text-center text-xs font-bold text-stone-500 max-sm:portrait:block">
        📱↻ Dreh dein Handy quer, dann wird das Spielfeld deutlich größer.
      </p>
    </div>
  );
}

/** Ab dieser Restzeit zeigt die Wellen-Anzeige den Countdown bis zum Sensenmann-Kater. */
const SUDDEN_DEATH_WARNING = 60;

/** Countdown bis zum Sensenmann-Kater; ist er da, eine pulsierende Warnung. */
function SuddenDeathLine({ secondsLeft, active }: { secondsLeft: number | null; active: boolean }) {
  if (active) {
    return (
      <div className="mt-0.5 animate-pulse rounded bg-violet-900 px-1.5 text-xs font-black text-white">💀 Sensenmann!</div>
    );
  }
  if (secondsLeft === null || secondsLeft > SUDDEN_DEATH_WARNING) return null;
  return (
    <div
      className="text-xs font-black tabular-nums text-violet-800"
      title="Nach 3 Minuten erscheint der unbesiegbare Schatten-Sensenmann-Kater"
    >
      💀 Sensenmann in {formatClock(secondsLeft)}
    </div>
  );
}

/** Aktive Kampf-Booster unter dem Leckerli-Zähler; der Scharfschütze zeigt seine Ladung. */
function BoosterBadges({ boosters, sniperCharge }: { boosters: ReadonlyArray<BoosterId>; sniperCharge: number }) {
  return (
    <div className="mt-1 flex flex-wrap gap-1">
      {boosters.map((id) => (
        <span
          key={id}
          title={`${BOOSTERS[id].name}: ${BOOSTERS[id].description}`}
          className="relative overflow-hidden rounded-md border-2 border-stone-900 bg-white px-1 text-sm leading-tight"
        >
          {id === 'sniper' && (
            <span
              className="absolute inset-y-0 left-0 bg-lime-300"
              style={{ width: `${Math.round(sniperCharge * 100)}%` }}
              aria-hidden
            />
          )}
          <span className="relative">{BOOSTERS[id].icon}</span>
        </span>
      ))}
    </div>
  );
}

interface UnitSlotProps {
  slot: SlotSnapshot;
  hotkey: number;
  onDeploy: (id: DogId) => void;
}

function UnitSlot({ slot, hotkey, onDeploy }: UnitSlotProps) {
  const onCooldown = slot.cooldownRemaining > 0;
  const cooldownPercent = onCooldown ? (slot.cooldownRemaining / slot.cooldownTotal) * 100 : 0;
  const readyPercent = 100 - cooldownPercent;
  const def = getDogDef(slot.id, slot.form);

  return (
    <button
      type="button"
      onClick={() => onDeploy(slot.id)}
      title={[`${slot.name} – ${def.role}`, ...def.abilities.map(describeAbility)].join('\n')}
      className={`relative flex w-full min-w-0 flex-col items-center overflow-hidden rounded-xl border-4 border-stone-900 px-0.5 pb-1.5 pt-1 sm:w-28 sm:shrink sm:rounded-2xl sm:px-1 sm:pb-2 short:w-24 short:rounded-xl short:pb-1 short:pt-0.5 short:shadow-[0_3px_0_0_#1c1917] text-stone-900 shadow-[0_5px_0_0_#1c1917] transition active:translate-y-1 active:shadow-none ${
        slot.ready ? 'bg-lime-200 hover:bg-lime-100' : 'bg-stone-300'
      }`}
    >
      <span className="absolute left-1.5 top-1 rounded bg-stone-900 px-1.5 text-[10px] font-black text-white">
        {hotkey}
      </span>
      <UnitIcon kind={slot.id} form={slot.form} className={`h-10 w-auto sm:h-14 short:h-9 ${slot.ready ? '' : 'opacity-50 grayscale'}`} />
      <span className="flex min-h-8 max-w-full items-center break-words text-center text-[9px] font-black leading-tight sm:break-normal sm:text-xs short:hidden">
        {slot.name}
      </span>
      <span
        className={`mt-0.5 rounded-md px-1 py-0.5 text-[10px] font-black tabular-nums sm:px-2 sm:text-xs ${
          slot.affordable ? 'bg-stone-900 text-white' : 'bg-red-200 text-red-800'
        }`}
      >
        🦴 {slot.cost}
      </span>
      {/* Cooldown-Balken */}
      <span className="mt-1.5 block h-2 w-full overflow-hidden rounded-full border border-stone-900 bg-stone-500 short:mt-1">
        <span
          className={`block h-full ${onCooldown ? 'bg-sky-400' : 'bg-lime-500'}`}
          style={{ width: `${readyPercent}%` }}
        />
      </span>
      {slot.blocked ? (
        <span
          className="pointer-events-none absolute inset-x-0 top-0 flex h-16 short:h-11 flex-col items-center justify-center bg-red-900/55 text-center text-[10px] font-black leading-tight text-white"
          title="Stage-Regel: keine Ultra-Seltenen"
        >
          <span className="text-2xl leading-none">🚫</span>
          gesperrt
        </span>
      ) : (
        onCooldown && (
          <span className="pointer-events-none absolute inset-x-0 top-0 flex h-16 short:h-11 items-center justify-center bg-stone-900/45 text-lg font-black tabular-nums text-white">
            {slot.cooldownRemaining.toFixed(1)}
          </span>
        )
      )}
    </button>
  );
}

function HudButton({
  label,
  onClick,
  active = false,
  children,
}: {
  label: string;
  onClick: () => void;
  /** Hervorgehoben, z. B. bei erhöhtem Tempo. */
  active?: boolean;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`flex h-10 w-10 items-center justify-center rounded-xl border-2 border-stone-900 text-lg font-black shadow-[0_3px_0_0_#1c1917] transition active:translate-y-0.5 active:shadow-none short:h-8 short:w-8 short:rounded-lg short:text-base ${
        active ? 'bg-amber-300 text-stone-900 hover:bg-amber-200' : 'bg-white/90 hover:bg-white'
      }`}
    >
      {children}
    </button>
  );
}

/** Umschalter der Auto-Rudel-CPU: leuchtet grün, solange die KI steuert; vor Stage 1-3 gesperrt. */
function AutoPilotButton({ available, active, onClick }: { available: boolean; active: boolean; onClick: () => void }) {
  if (!available) {
    return (
      <span
        title="Die Auto-Rudel-CPU wird nach Stage 1-3 freigeschaltet."
        className="flex h-10 items-center rounded-xl border-2 border-stone-900 bg-stone-300/90 px-2 text-xs font-black text-stone-600 shadow-[0_3px_0_0_#1c1917] short:h-8 short:rounded-lg short:text-[10px]"
      >
        🔒 AUTO
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title="Auto-Rudel-CPU: Die KI schickt Blocker, baut den Napf aus und spart auf deine stärksten Hunde (Taste A)"
      className={`flex h-10 items-center rounded-xl border-2 border-stone-900 px-2 text-xs font-black shadow-[0_3px_0_0_#1c1917] transition active:translate-y-0.5 active:shadow-none short:h-8 short:rounded-lg short:text-[10px] ${
        active
          ? 'animate-pulse bg-lime-400 text-stone-900 shadow-[0_0_14px_2px_rgba(163,230,53,0.9)]'
          : 'bg-white/90 text-stone-900 hover:bg-white'
      }`}
    >
      {active ? '🤖 AUTO: AN' : '🤖 AUTO: AUS'}
    </button>
  );
}

/**
 * Großer Boss-Lebensbalken: Name, Attribute, exakte HP und Kerben an den Schwellen, an denen der Boss
 * Verstärkung ruft. Ein heller Nachlauf-Balken zeigt den gerade erlittenen Schaden.
 */
function BossBar({ boss }: { boss: BossHud }) {
  const ratio = boss.maxHp > 0 ? Math.min(1, Math.max(0, boss.hp / boss.maxHp)) : 0;
  const width = `${ratio * 100}%`;
  return (
    <div
      role="status"
      aria-label={`${boss.name}: ${boss.hp} von ${boss.maxHp} HP`}
      className="rounded-xl border-2 border-stone-900 bg-stone-900/90 px-2 pb-1 pt-0.5 text-white shadow-[0_3px_0_0_#1c1917] short:rounded-lg short:px-1.5 short:pb-0.5 short:pt-0"
    >
      <div className="flex items-center gap-1.5 text-xs font-black short:text-[10px]">
        <span aria-hidden>{TRAIT_ICON.BOSS}</span>
        <span className="truncate">{boss.name}</span>
        {boss.traits.map((trait) => (
          <span
            key={trait}
            title={TRAIT_INFO[trait].label}
            className="shrink-0 rounded px-1 text-[10px] font-black text-stone-900 short:text-[9px]"
            style={{ backgroundColor: TRAIT_INFO[trait].color }}
          >
            {TRAIT_ICON[trait]} <span className="max-sm:hidden">{TRAIT_INFO[trait].label}</span>
          </span>
        ))}
        {boss.others > 0 && (
          <span className="shrink-0 rounded-full bg-red-600 px-1.5 text-[10px] short:text-[9px]">+{boss.others} Boss</span>
        )}
        <span className="ml-auto shrink-0 tabular-nums">
          {boss.hp.toLocaleString('de-DE')} / {boss.maxHp.toLocaleString('de-DE')} HP
        </span>
      </div>
      <div className="relative mt-0.5 h-3.5 overflow-hidden rounded-full border-2 border-stone-950 bg-stone-700 short:h-2.5">
        <div className="absolute inset-y-0 left-0 bg-amber-100/70 transition-[width] delay-300 duration-700" style={{ width }} />
        <div
          className="absolute inset-y-0 left-0 bg-gradient-to-r from-red-600 via-fuchsia-600 to-violet-600 transition-[width] duration-150"
          style={{ width }}
        >
          <div className="absolute inset-0 animate-pulse bg-white/15" />
        </div>
        {boss.thresholds.map((threshold) => (
          <span
            key={threshold}
            title={`Bei ${Math.round(threshold * 100)} % ruft der Boss Verstärkung`}
            className={`absolute inset-y-0 w-0.5 ${ratio < threshold ? 'bg-stone-400/60' : 'bg-white'}`}
            style={{ left: `${threshold * 100}%` }}
          />
        ))}
      </div>
      {boss.thresholds.length > 0 && (
        <div className="relative h-3 text-[9px] font-bold text-stone-300 short:hidden">
          {boss.thresholds.map((threshold) => (
            <span key={threshold} className="absolute -translate-x-1/2" style={{ left: `${threshold * 100}%` }}>
              {Math.round(threshold * 100)} %
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Unterkante eines schwebenden HUD-Kastens relativ zum Spielfeld-Rahmen, oder null, solange der Kasten
 * im Hochformat als normale Zeile über dem Spielfeld steht. Darunter hängt der Boss-Lebensbalken.
 */
function useFloatingBottom(ref: RefObject<HTMLElement | null>): number | null {
  const [bottom, setBottom] = useState<number | null>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const floating = getComputedStyle(element).position === 'absolute';
      setBottom(floating ? element.offsetTop + element.offsetHeight : null);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [ref]);
  return bottom;
}

/** Arena-Endbildschirm: Wertungsänderung und Belohnung; bis der Server antwortet, ein Hinweis. */
function ArenaResultLine({ result }: { result: ArenaResult | null }) {
  if (!result) {
    return (
      <div className="animate-pulse rounded-xl border-4 border-stone-900 bg-white px-4 py-2 text-sm font-black text-stone-900">
        Wertung wird übermittelt …
      </div>
    );
  }
  const delta = result.ratingAfter - result.ratingBefore;
  return (
    <div className="flex flex-col items-center gap-1 rounded-xl border-4 border-stone-900 bg-orange-200 px-4 py-2 text-stone-900 shadow-[0_4px_0_0_#1c1917]">
      {result.revenge && (
        <div className={`rounded-lg border-2 border-stone-900 px-2 text-sm font-black text-white ${result.won ? 'bg-red-600' : 'bg-stone-600'}`}>
          {result.won ? '💢 Rache genommen! Doppelte Arena-Punkte' : '💢 Rache gescheitert, versuch es nochmal'}
        </div>
      )}
      <div className="text-xl font-black tabular-nums">
        🏆 {result.ratingBefore} → {result.ratingAfter}{' '}
        <span className={delta >= 0 ? 'text-emerald-700' : 'text-red-700'}>
          ({delta >= 0 ? '+' : ''}
          {delta})
        </span>
      </div>
      <div className="text-lg font-black tabular-nums">
        ⭐ +{result.xp} XP
        {result.bones > 0 && <span className="ml-3">🦴 +{result.bones}</span>}
        {result.clanPoints > 0 && <span className="ml-3">🐾 +{result.clanPoints} Rudel-Punkte</span>}
      </div>
      <div className="text-xs font-bold text-stone-600">
        {result.ranked ? 'Online gewertet' : 'Offline gewertet (nur in diesem Spielstand)'}
      </div>
    </div>
  );
}

/** Siegbildschirm: erbeutete Hundemarken aus Event-Kämpfen. */
function TagLine({ tags }: { tags: BattleReward['dogTags'] }) {
  const kinds = DOG_TAG_ORDER.filter((kind) => (tags[kind] ?? 0) > 0);
  if (kinds.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl border-4 border-stone-900 bg-white px-4 py-2 text-stone-900 shadow-[0_4px_0_0_#1c1917]">
      <span className="text-sm font-black">Hundemarken:</span>
      {kinds.map((kind) => (
        <span
          key={kind}
          className="rounded-lg border-2 px-2 text-sm font-black tabular-nums"
          style={{ borderColor: DOG_TAG_INFO[kind].color, color: DOG_TAG_INFO[kind].color }}
        >
          🏷️ +{tags[kind]} {DOG_TAG_INFO[kind].name.replace('-Marke', '')}
        </span>
      ))}
    </div>
  );
}

/** Siegbildschirm: gefundener Welt-Schatz mit Qualität und ob er einen schwächeren ersetzt. */
function TreasureLine({ find }: { find: TreasureFind }) {
  const stage = getStage(find.stage);
  const quality = TREASURE_QUALITIES[find.quality];
  let note: string;
  if (find.previous === null) note = 'Neuer Welt-Schatz!';
  else if (find.improved) note = `Verbessert von ${TREASURE_QUALITIES[find.previous].name}!`;
  else note = `Du hast ihn schon in ${TREASURE_QUALITIES[find.previous].name}.`;
  return (
    <div className="flex items-center gap-3 rounded-xl border-4 border-stone-900 bg-white px-4 py-2 text-left text-stone-900 shadow-[0_4px_0_0_#1c1917]">
      <span
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-4 text-2xl"
        style={{ borderColor: quality.color }}
        aria-hidden
      >
        {stage.treasure.icon}
      </span>
      <div>
        <div className="text-base font-black">
          Schatz gefunden: {stage.treasure.name}{' '}
          <span style={{ color: quality.color }}>({quality.name})</span>
        </div>
        <div className="text-xs font-bold text-stone-600">{note}</div>
      </div>
    </div>
  );
}

interface BigButtonProps {
  onClick: () => void;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
  /** Zusätzliche Klassen, etwa kompaktere Maße im Handy-Querformat. */
  className?: string;
  children: string;
}

export function BigButton({ onClick, variant = 'primary', disabled = false, className = '', children }: BigButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`rounded-2xl border-4 border-stone-900 px-6 py-3 text-lg font-black text-stone-900 shadow-[0_5px_0_0_#1c1917] transition active:translate-y-1 active:shadow-none disabled:cursor-not-allowed disabled:opacity-50 disabled:active:translate-y-0 disabled:active:shadow-[0_5px_0_0_#1c1917] ${
        variant === 'primary' ? 'bg-yellow-300 hover:bg-yellow-200' : 'bg-white hover:bg-stone-100'
      } ${className}`}
    >
      {children}
    </button>
  );
}
