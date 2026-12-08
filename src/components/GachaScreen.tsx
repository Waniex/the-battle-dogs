import { useEffect, useRef, useState } from 'react';
import { describeAbility } from '../game/combat';
import { DOGS } from '../game/config';
import { GACHA, RARITY_INFO, capsulePool, type CapsuleRarity, type PullResult } from '../game/gacha';
import { MAX_PLUS_LEVEL, duplicateXp, type Progress } from '../game/progress';
import type { SoundManager } from '../game/SoundManager';
import type { DogId } from '../game/types';
import { BigButton } from './GameScreen';
import { UnitIcon } from './UnitIcon';

interface GachaScreenProps {
  progress: Progress;
  sound: SoundManager;
  /** Zieht Kapseln und liefert die Ergebnisse, oder null, wenn die Knochen nicht reichen. */
  onPull: (kind: 'single' | 'multi') => PullResult[] | null;
  onRedeem: (id: DogId, choice: 'level' | 'xp') => void;
  onBack: () => void;
}

const SHAKE_MS = 1400;
const RARITY_RANK: Record<CapsuleRarity, number> = { rare: 0, super: 1, ultra: 2 };
const CAPSULE_ORDER: CapsuleRarity[] = ['rare', 'super', 'ultra'];

/** Prozedural gezeichnete Kapsel in der Farbe ihrer Seltenheit; wackelt, solange `shaking` gilt. */
function Capsule({ rarity, shaking, delay }: { rarity: CapsuleRarity; shaking: boolean; delay: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = 64;
    const height = 76;
    canvas.width = width * dpr;
    canvas.height = height * dpr;

    let frameId = 0;
    const start = performance.now();
    const draw = (now: number) => {
      const time = (now - start) / 1000 + delay;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.translate(width / 2, height - 10);
      if (shaking) {
        ctx.rotate(Math.sin(time * 22) * 0.22);
        ctx.translate(0, -Math.abs(Math.sin(time * 11)) * 6);
      }
      // Schatten
      ctx.beginPath();
      ctx.ellipse(0, 4, 20, 4, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fill();
      // Untere Hälfte
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#2b2118';
      ctx.beginPath();
      ctx.arc(0, -28, 24, 0, Math.PI);
      ctx.closePath();
      ctx.fillStyle = '#f8f9fa';
      ctx.fill();
      ctx.stroke();
      // Obere Hälfte in Seltenheitsfarbe, Ultra Selten als Regenbogen
      let fill: string | CanvasGradient = RARITY_INFO[rarity].color;
      if (rarity === 'ultra') {
        const rainbow = ctx.createLinearGradient(-24, 0, 24, 0);
        ['#ff6b6b', '#ffd43b', '#69db7c', '#4dabf7', '#b197fc'].forEach((color, index) =>
          rainbow.addColorStop(index / 4, color),
        );
        fill = rainbow;
      }
      ctx.beginPath();
      ctx.arc(0, -28, 24, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.stroke();
      // Glanzlicht und Pfote
      ctx.beginPath();
      ctx.arc(-9, -40, 5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fill();
      ctx.fillStyle = '#2b2118';
      const pawDots: Array<[number, number, number]> = [
        [0, -18, 4],
        [-6, -22.6, 2],
        [0, -25, 2],
        [6, -22.6, 2],
      ];
      for (const [x, y, radius] of pawDots) {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      if (shaking) frameId = requestAnimationFrame(draw);
    };
    frameId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frameId);
  }, [rarity, shaking, delay]);

  return <canvas ref={canvasRef} className="h-[76px] w-16" aria-hidden="true" />;
}

export function GachaScreen({ progress, sound, onPull, onRedeem, onBack }: GachaScreenProps) {
  const [results, setResults] = useState<PullResult[]>([]);
  const [phase, setPhase] = useState<'idle' | 'shaking' | 'revealed'>('idle');
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const pull = (kind: 'single' | 'multi') => {
    if (phase === 'shaking') return;
    sound.unlock();
    const pulled = onPull(kind);
    if (!pulled) return;
    setResults(pulled);
    setPhase('shaking');
    sound.capsuleShake();
    timerRef.current = window.setTimeout(() => {
      const best = pulled.reduce<CapsuleRarity>(
        (top, result) => (RARITY_RANK[result.rarity] > RARITY_RANK[top] ? result.rarity : top),
        'rare',
      );
      sound.capsuleOpen(best);
      setPhase('revealed');
    }, SHAKE_MS);
  };

  const spareDogs = (Object.keys(progress.spares) as DogId[]).filter((id) => progress.spares[id] > 0);
  const busy = phase === 'shaking';

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col gap-4 p-4 text-stone-900">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-black">Hundehütten-Kapseln</h1>
        <div className="rounded-xl border-4 border-stone-900 bg-amber-300 px-4 py-1 text-xl font-black tabular-nums shadow-[0_4px_0_0_#1c1917]">
          🦴 {progress.bones} Goldene Knochen
        </div>
      </header>

      <section className="rounded-2xl border-4 border-stone-900 bg-white p-4 shadow-[0_5px_0_0_#1c1917]">
        <div className="flex flex-wrap items-stretch justify-center gap-3">
          <button
            type="button"
            disabled={busy || progress.bones < GACHA.singleCost}
            onClick={() => pull('single')}
            className="rounded-2xl border-4 border-stone-900 bg-sky-300 px-5 py-3 text-left font-black shadow-[0_5px_0_0_#1c1917] transition enabled:hover:bg-sky-200 enabled:active:translate-y-1 enabled:active:shadow-none disabled:bg-stone-300 disabled:text-stone-500"
          >
            <div className="text-lg">1 Kapsel</div>
            <div className="text-sm tabular-nums">🦴 {GACHA.singleCost}</div>
          </button>
          <button
            type="button"
            disabled={busy || progress.bones < GACHA.multiCost}
            onClick={() => pull('multi')}
            className="rounded-2xl border-4 border-stone-900 bg-yellow-300 px-5 py-3 text-left font-black shadow-[0_5px_0_0_#1c1917] transition enabled:hover:bg-yellow-200 enabled:active:translate-y-1 enabled:active:shadow-none disabled:bg-stone-300 disabled:text-stone-500"
          >
            <div className="text-lg">10 + 1 Kapseln</div>
            <div className="text-sm tabular-nums">🦴 {GACHA.multiCost} · mind. 1× Super Selten</div>
          </button>
        </div>
        <div className="mt-3 flex flex-wrap justify-center gap-2 text-xs font-black">
          {CAPSULE_ORDER.map((rarity) => (
            <span
              key={rarity}
              className="rounded border-2 border-stone-900 px-2 py-0.5"
              style={{ backgroundColor: RARITY_INFO[rarity].color }}
            >
              {RARITY_INFO[rarity].label} {Math.round(GACHA.rates[rarity] * 100)} %
            </span>
          ))}
        </div>

        {/* Ziehung: erst wackelnde Kapseln, dann die Hunde */}
        {phase !== 'idle' && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {results.map((result, index) => (
              <div
                key={index}
                className="flex w-24 flex-col items-center rounded-xl border-4 p-1 text-center"
                style={{ borderColor: RARITY_INFO[result.rarity].color }}
              >
                {phase === 'shaking' ? (
                  <Capsule rarity={result.rarity} shaking delay={index * 0.13} />
                ) : (
                  <>
                    <UnitIcon kind={result.id} className="h-[76px] w-auto" />
                    <div className="text-[11px] font-black leading-tight">{DOGS[result.id].name}</div>
                    <div className="text-[10px] font-bold text-stone-600">
                      {RARITY_INFO[result.rarity].label}
                    </div>
                    <div
                      className={`mt-0.5 rounded px-1.5 text-[10px] font-black ${
                        result.isNew ? 'bg-lime-300' : 'bg-stone-200 text-stone-600'
                      }`}
                    >
                      {result.isNew ? 'NEU!' : 'Duplikat'}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Duplikate einlösen */}
      {spareDogs.length > 0 && (
        <section className="rounded-2xl border-4 border-stone-900 bg-white p-4 shadow-[0_5px_0_0_#1c1917]">
          <h2 className="text-lg font-black">Duplikate einlösen</h2>
          <p className="mb-2 text-xs font-semibold text-stone-600">
            Ein Bonus-Level zählt für Werte und für die Evolution ab Gesamtlevel 10.
          </p>
          <ul className="flex flex-col gap-2">
            {spareDogs.map((id) => {
              const plus = progress.plusLevels[id];
              const maxed = plus >= MAX_PLUS_LEVEL;
              return (
                <li key={id} className="flex flex-wrap items-center gap-3">
                  <UnitIcon kind={id} className="h-12 w-auto shrink-0" />
                  <div className="min-w-0 flex-1 text-sm">
                    <div className="font-black">
                      {DOGS[id].name} × {progress.spares[id]}
                    </div>
                    <div className="font-semibold text-stone-600">
                      Level {progress.upgrades.dogs[id]} + {plus}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={maxed}
                    onClick={() => onRedeem(id, 'level')}
                    className="rounded-xl border-2 border-stone-900 bg-lime-300 px-3 py-1 text-xs font-black shadow-[0_3px_0_0_#1c1917] transition enabled:hover:bg-lime-200 enabled:active:translate-y-0.5 enabled:active:shadow-none disabled:bg-stone-300 disabled:text-stone-500"
                  >
                    {maxed ? 'Bonus-Level voll' : '+1 Bonus-Level'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRedeem(id, 'xp')}
                    className="rounded-xl border-2 border-stone-900 bg-yellow-300 px-3 py-1 text-xs font-black tabular-nums shadow-[0_3px_0_0_#1c1917] transition hover:bg-yellow-200 active:translate-y-0.5 active:shadow-none"
                  >
                    ⭐ {duplicateXp(id)} XP
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Sammlung */}
      <section className="rounded-2xl border-4 border-stone-900 bg-white p-4 shadow-[0_5px_0_0_#1c1917]">
        <h2 className="mb-2 text-lg font-black">Kapsel-Hunde</h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {CAPSULE_ORDER.flatMap((rarity) =>
            capsulePool(rarity).map((id) => {
              const owned = progress.owned.includes(id);
              return (
                <li
                  key={id}
                  className="flex items-center gap-3 rounded-xl border-4 p-2"
                  style={{ borderColor: RARITY_INFO[rarity].color }}
                >
                  <UnitIcon
                    kind={id}
                    className={`h-12 w-auto shrink-0 ${owned ? '' : 'opacity-40 brightness-0'}`}
                  />
                  <div className="min-w-0 text-sm">
                    <div className="font-black">
                      {owned ? DOGS[id].name : '???'}{' '}
                      <span className="text-[10px] font-bold text-stone-600">{RARITY_INFO[rarity].label}</span>
                    </div>
                    {owned ? (
                      DOGS[id].abilities.map((ability) => (
                        <div key={ability.type} className="text-xs font-bold text-orange-700">
                          ★ {describeAbility(ability)}
                        </div>
                      ))
                    ) : (
                      <div className="text-xs font-semibold text-stone-500">Noch nicht gezogen</div>
                    )}
                  </div>
                </li>
              );
            }),
          )}
        </ul>
      </section>

      <div>
        <BigButton onClick={onBack}>Zur Karte</BigButton>
      </div>
    </main>
  );
}
