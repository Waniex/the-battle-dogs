import { useCallback, useEffect, useRef, useState } from 'react';
import { describeAbility } from '../game/combat';
import { WORLD, getDogDef } from '../game/config';
import { GameEngine } from '../game/GameEngine';
import { Renderer } from '../game/Renderer';
import { SoundManager } from '../game/SoundManager';
import { DOJO_THEME_LABEL, dojoRankForScore, dojoWaveTheme, nextDojoRank } from '../game/dojo';
import type { BattleReward, DojoReport, TreasureFind, UpgradeLevels } from '../game/progress';
import { TREASURE_QUALITIES, getStage, type ArenaDef, type WorldBonuses } from '../data/stages';
import type { DogForm, DogId, GameMode, HudSnapshot, SlotSnapshot } from '../game/types';
import { UnitIcon } from './UnitIcon';

const STEP = 1 / 60;
const MAX_STEPS_PER_FRAME = 5;
/** Kurzes Einfrieren der Spiellogik bei kritischen Treffern (Hitstop). */
const HITSTOP_SECONDS = 0.04;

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
  /** Kampagne: wird genau einmal pro Kampf aufgerufen und liefert die gutgeschriebene Belohnung. */
  onBattleEnd: (won: boolean, enemyBaseHpRatio: number) => BattleReward;
  /** Dojo: wird genau einmal pro Durchgang aufgerufen und liefert das Zeugnis. */
  onDojoEnd: (score: number, wave: number) => DojoReport;
  onExit: () => void;
}

export function GameScreen({
  sound,
  mode,
  stage,
  upgrades,
  deck,
  forms,
  bonuses,
  onBattleEnd,
  onDojoEnd,
  onExit,
}: GameScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Upgrades, Deck und Boni gelten für den ganzen Kampf, deshalb wird die Engine nur einmal gebaut.
  const [engine] = useState(() => new GameEngine({ mode, stage, upgrades, deck, forms, bonuses }));
  const [hud, setHud] = useState<HudSnapshot>(() => engine.getHudSnapshot());
  const [muted, setMuted] = useState(sound.muted);
  const [reward, setReward] = useState<BattleReward | null>(null);
  const [report, setReport] = useState<DojoReport | null>(null);
  const rewardedRef = useRef(false);
  const onBattleEndRef = useRef(onBattleEnd);
  onBattleEndRef.current = onBattleEnd;
  const onDojoEndRef = useRef(onDojoEnd);
  onDojoEndRef.current = onDojoEnd;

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
          engine.update(STEP);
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
        if (engine.mode === 'DOJO') {
          setReport(onDojoEndRef.current(engine.score, engine.wave));
        } else {
          const ratio = engine.enemyBase.hp / engine.enemyBase.maxHp;
          setReward(onBattleEndRef.current(engine.status === 'won', ratio));
        }
      }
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

  const fireCannon = useCallback(() => {
    sound.unlock();
    engine.fireCannon();
  }, [engine, sound]);

  const restart = useCallback(() => {
    sound.unlock();
    engine.reset();
    rewardedRef.current = false;
    setReward(null);
    setReport(null);
  }, [engine, sound]);

  const toggleMute = useCallback(() => {
    sound.muted = !sound.muted;
    setMuted(sound.muted);
  }, [sound]);

  // Tastatur: 1-5 Hunde, Q Fressnapf, W Bell-Kanone, P Pause.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      const key = event.key.toLowerCase();
      const slotIndex = ['1', '2', '3', '4', '5'].indexOf(key);
      if (slotIndex >= 0 && slotIndex < deck.length) deploy(deck[slotIndex]);
      else if (key === 'q') upgradeBowl();
      else if (key === 'w') fireCannon();
      else if (key === 'p') engine.togglePause();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deploy, upgradeBowl, fireCannon, engine, deck]);

  const minutes = Math.floor(hud.elapsed / 60);
  const seconds = Math.floor(hud.elapsed % 60);
  const isDojo = hud.mode === 'DOJO';
  const liveRank = dojoRankForScore(hud.score);
  const upcomingRank = nextDojoRank(hud.score);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 p-3">
      <div className="relative overflow-hidden rounded-2xl border-4 border-stone-900 bg-sky-200 shadow-[0_6px_0_0_#1c1917]">
        {/*
          Obere HUD-Leiste: Auf großen Bildschirmen schweben die Kästen über dem Canvas (lg:contents löst
          die Leiste auf), auf schmalen stehen sie als eigene Zeile darüber und verdecken nichts.
        */}
        <div className="flex flex-wrap items-start justify-between gap-2 border-b-4 border-stone-900 bg-amber-50 p-2 lg:contents">
        {/* Leckerli-Zähler */}
        <div className="rounded-xl border-2 border-stone-900 bg-amber-100/95 px-3 py-1 text-stone-900 shadow-[0_3px_0_0_#1c1917] lg:absolute lg:left-3 lg:top-3">
          <div className="text-xs font-bold uppercase tracking-wide text-amber-800">Leckerlis</div>
          <div className="text-xl font-black tabular-nums leading-tight">
            🦴 {hud.treats} <span className="text-sm font-bold text-stone-500">/ {hud.maxTreats}</span>
          </div>
          <div className="text-xs font-semibold text-stone-600">+{hud.regenPerSecond} pro Sekunde</div>
        </div>

        {/* Wellen-Anzeige (im Endbildschirm ausgeblendet, damit sie die Überschrift nicht stört) */}
        <div className={`order-last w-full rounded-xl sm:order-none sm:w-auto lg:absolute lg:left-1/2 lg:top-3 lg:-translate-x-1/2 ${hud.status === 'playing' ? '' : 'lg:hidden'} border-2 border-stone-900 bg-white/90 px-3 py-1 text-center text-stone-900 shadow-[0_3px_0_0_#1c1917]`}>
          {isDojo ? (
            <>
              <div
                className={`text-2xl font-black tabular-nums leading-tight ${hud.timeLeft <= 15 ? 'text-red-600' : ''}`}
              >
                ⏱ {formatClock(hud.timeLeft)}
              </div>
              <div className="text-sm font-black">
                Welle {hud.wave}
                {hud.wave > 0 && (
                  <span className="font-bold text-stone-600"> · {DOJO_THEME_LABEL[dojoWaveTheme(hud.wave)]}</span>
                )}
              </div>
              <div className="text-base font-black tabular-nums text-fuchsia-800">{formatScore(hud.score)} Punkte</div>
              <div className="text-xs font-bold text-stone-600">
                Rang: {liveRank.name}
                {upcomingRank && (
                  <span className="tabular-nums"> · noch {formatScore(upcomingRank.minScore - hud.score)}</span>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="text-xs font-bold text-stone-600">{stage.name}</div>
              <div className="text-sm font-black">Welle {hud.wave}</div>
              <div className="text-xs font-semibold tabular-nums text-stone-600">
                nächste in {Math.ceil(hud.nextWaveIn)} s
              </div>
            </>
          )}
        </div>

        <div className="flex gap-2 lg:absolute lg:right-3 lg:top-3">
          <HudButton label={muted ? 'Ton an' : 'Ton aus'} onClick={toggleMute}>
            {muted ? '🔇' : '🔊'}
          </HudButton>
          <HudButton label={hud.paused ? 'Weiter' : 'Pause'} onClick={() => engine.togglePause()}>
            {hud.paused ? '▶' : '⏸'}
          </HudButton>
        </div>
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
                Zur Karte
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
              {hud.status === 'won'
                ? `Der ${stage.enemyBaseName} ist zerlegt. Das Revier gehört wieder den Hunden!`
                : 'Die Hundehütte ist gefallen. Schüttel dich kurz und versuch es noch einmal.'}
            </p>
            {reward && (
              <div className="rounded-xl border-4 border-stone-900 bg-yellow-300 px-4 py-1 text-xl font-black tabular-nums text-stone-900 shadow-[0_4px_0_0_#1c1917]">
                ⭐ +{reward.xp} XP
                {reward.bones > 0 && <span className="ml-3">🦴 +{reward.bones}</span>}
                {reward.firstClear && <span className="ml-2 text-sm">(Erstsieg-Bonus!)</span>}
                {hud.status === 'lost' && reward.xp > 0 && <span className="ml-2 text-sm">(Trostpreis)</span>}
                {reward.unlockedDog && (
                  <div className="text-sm">Neuer Hund: {getDogDef(reward.unlockedDog, 'normal').name}!</div>
                )}
              </div>
            )}
            {reward?.treasure && <TreasureLine find={reward.treasure} />}
            <div className="text-sm font-semibold tabular-nums text-stone-200">
              Zeit {minutes}:{String(seconds).padStart(2, '0')} · Welle {hud.wave} · {hud.dogsDeployed} Hunde
              geschickt · {hud.enemiesDefeated} Gegner besiegt
            </div>
            <div className="mt-2 flex flex-wrap justify-center gap-3">
              <BigButton onClick={restart}>Nochmal spielen</BigButton>
              <BigButton variant="secondary" onClick={onExit}>
                Zur Karte
              </BigButton>
            </div>
          </div>
          </div>
        )}
      </div>

      {/*
        Untere HUD-Leiste: Fressnapf links, Einheiten-Slots in der Mitte, Bell-Kanone rechts.
        Auf schmalen Bildschirmen stehen Fressnapf und Kanone nebeneinander und die Slots als Raster darunter.
      */}
      <div className="grid grid-cols-2 items-stretch gap-2 sm:grid-cols-[auto_minmax(0,1fr)_auto] lg:gap-3">
        <button
          type="button"
          onClick={upgradeBowl}
          disabled={hud.bowlUpgradeCost === null}
          className={`flex w-full flex-col items-center justify-center rounded-2xl border-4 border-stone-900 px-1 py-2 text-stone-900 shadow-[0_5px_0_0_#1c1917] transition active:translate-y-1 active:shadow-none sm:w-24 lg:w-32 ${
            hud.bowlUpgradeCost === null
              ? 'bg-yellow-300'
              : hud.bowlAffordable
                ? 'bg-orange-300 hover:bg-orange-200'
                : 'bg-stone-300 text-stone-500'
          }`}
        >
          <span className="text-3xl leading-none">🥣</span>
          <span className="text-sm font-black">Fressnapf</span>
          <span className="text-xs font-bold">
            Level {hud.bowlLevel} / {hud.bowlMaxLevel}
          </span>
          <span className="mt-1 rounded-md bg-stone-900 px-2 py-0.5 text-xs font-black tabular-nums text-white">
            {hud.bowlUpgradeCost === null ? 'MAX' : `🦴 ${hud.bowlUpgradeCost}`}
          </span>
          <span className="mt-0.5 text-[10px] font-bold text-stone-600">Taste Q</span>
        </button>

        <div className="order-last col-span-2 grid min-w-0 grid-cols-5 gap-1 sm:order-none sm:col-span-1 sm:flex sm:items-stretch sm:justify-center sm:gap-2">
          {hud.slots.map((slot, index) => (
            <UnitSlot key={slot.id} slot={slot} hotkey={index + 1} onDeploy={deploy} />
          ))}
        </div>

        <button
          type="button"
          onClick={fireCannon}
          className={`flex w-full flex-col items-center justify-center rounded-2xl border-4 border-stone-900 px-1 py-2 text-stone-900 shadow-[0_5px_0_0_#1c1917] transition active:translate-y-1 active:shadow-none sm:w-24 lg:w-32 ${
            hud.cannonReady ? 'animate-pulse bg-yellow-300 hover:bg-yellow-200' : 'bg-stone-300 text-stone-500'
          }`}
        >
          <span className="text-3xl leading-none">📢</span>
          <span className="text-sm font-black">Bell-Kanone</span>
          <span className="text-xs font-bold tabular-nums">
            {hud.cannonReady ? 'WUFF! Bereit' : `lädt ${Math.ceil(hud.cannonSecondsLeft)} s`}
          </span>
          <span className="mt-1 block h-2 w-full overflow-hidden rounded-full border border-stone-900 bg-stone-500">
            <span
              className={`block h-full ${hud.cannonReady ? 'bg-yellow-400' : 'bg-sky-400'}`}
              style={{ width: `${hud.cannonCharge * 100}%` }}
            />
          </span>
          <span className="mt-0.5 text-[10px] font-bold text-stone-600">Taste W</span>
        </button>
      </div>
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
  const def = getDogDef(slot.id, slot.evolved ? 'evolved' : 'normal');

  return (
    <button
      type="button"
      onClick={() => onDeploy(slot.id)}
      title={[`${slot.name} – ${def.role}`, ...def.abilities.map(describeAbility)].join('\n')}
      className={`relative flex w-full min-w-0 flex-col items-center overflow-hidden rounded-xl border-4 border-stone-900 px-0.5 pb-1.5 pt-1 sm:w-28 sm:shrink sm:rounded-2xl sm:px-1 sm:pb-2 text-stone-900 shadow-[0_5px_0_0_#1c1917] transition active:translate-y-1 active:shadow-none ${
        slot.ready ? 'bg-lime-200 hover:bg-lime-100' : 'bg-stone-300'
      }`}
    >
      <span className="absolute left-1.5 top-1 rounded bg-stone-900 px-1.5 text-[10px] font-black text-white">
        {hotkey}
      </span>
      <UnitIcon kind={slot.id} evolved={slot.evolved} className={`h-10 w-auto sm:h-14 ${slot.ready ? '' : 'opacity-50 grayscale'}`} />
      <span className="flex min-h-8 max-w-full items-center break-words text-center text-[9px] font-black leading-tight sm:break-normal sm:text-xs">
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
      <span className="mt-1.5 block h-2 w-full overflow-hidden rounded-full border border-stone-900 bg-stone-500">
        <span
          className={`block h-full ${onCooldown ? 'bg-sky-400' : 'bg-lime-500'}`}
          style={{ width: `${readyPercent}%` }}
        />
      </span>
      {onCooldown && (
        <span className="pointer-events-none absolute inset-x-0 top-0 flex h-16 items-center justify-center bg-stone-900/45 text-lg font-black tabular-nums text-white">
          {slot.cooldownRemaining.toFixed(1)}
        </span>
      )}
    </button>
  );
}

function HudButton({ label, onClick, children }: { label: string; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-stone-900 bg-white/90 text-lg shadow-[0_3px_0_0_#1c1917] transition hover:bg-white active:translate-y-0.5 active:shadow-none"
    >
      {children}
    </button>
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
  children: string;
}

export function BigButton({ onClick, variant = 'primary', children }: BigButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-2xl border-4 border-stone-900 px-6 py-3 text-lg font-black text-stone-900 shadow-[0_5px_0_0_#1c1917] transition active:translate-y-1 active:shadow-none ${
        variant === 'primary' ? 'bg-yellow-300 hover:bg-yellow-200' : 'bg-white hover:bg-stone-100'
      }`}
    >
      {children}
    </button>
  );
}
