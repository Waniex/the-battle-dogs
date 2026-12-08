import { useEffect, useRef, useState } from 'react';
import { describeAbility } from '../game/combat';
import { DOGS } from '../game/config';
import {
  BANNERS,
  BANNER_ORDER,
  CAPSULE_RARITIES,
  GACHA,
  RARITY_INFO,
  bannerFeaturedShare,
  bannerOfDay,
  capsulePool,
  gachaRates,
  msUntilBannerChange,
  type BannerId,
  type CapsuleRarity,
  type PullResult,
} from '../game/gacha';
import { canRedeemLevel, duplicateXp, shrineLevel, type Progress } from '../game/progress';
import type { SoundManager } from '../game/SoundManager';
import type { DogId } from '../game/types';
import { BigButton } from './GameScreen';
import { UnitIcon } from './UnitIcon';

interface GachaScreenProps {
  progress: Progress;
  sound: SoundManager;
  /** Zieht Kapseln und liefert die Ergebnisse, oder null, wenn die Knochen nicht reichen. */
  onPull: (kind: 'single' | 'multi', banner: BannerId) => PullResult[] | null;
  onRedeem: (id: DogId, choice: 'level' | 'xp') => void;
  onBack: () => void;
}

const SHAKE_MS = 1400;
const RARITY_RANK: Record<CapsuleRarity, number> = { rare: 0, super: 1, ultra: 2, legend: 3 };

function percent(value: number): string {
  return `${(value * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 })} %`;
}

function formatCountdown(ms: number): string {
  const minutes = Math.max(0, Math.ceil(ms / 60_000));
  return minutes >= 60 ? `${Math.floor(minutes / 60)} Std. ${minutes % 60} Min.` : `${minutes} Min.`;
}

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
      // Obere Hälfte in Seltenheitsfarbe, Ultra Selten als Regenbogen, Legend Selten als hellblauer Kristall
      let fill: string | CanvasGradient = RARITY_INFO[rarity].color;
      if (rarity === 'ultra') {
        const rainbow = ctx.createLinearGradient(-24, 0, 24, 0);
        ['#ff6b6b', '#ffd43b', '#69db7c', '#4dabf7', '#b197fc'].forEach((color, index) =>
          rainbow.addColorStop(index / 4, color),
        );
        fill = rainbow;
      } else if (rarity === 'legend') {
        const crystal = ctx.createLinearGradient(-24, -52, 24, -28);
        crystal.addColorStop(0, '#e3fafc');
        crystal.addColorStop(0.45, '#66d9e8');
        crystal.addColorStop(0.7, '#a5d8ff');
        crystal.addColorStop(1, '#3bc9db');
        fill = crystal;
      }
      if (rarity === 'legend') {
        // Kristall-Schein hinter der Kapsel
        const glow = ctx.createRadialGradient(0, -28, 6, 0, -28, 38);
        glow.addColorStop(0, `rgba(153, 233, 242, ${0.55 + Math.sin(time * 6) * 0.2})`);
        glow.addColorStop(1, 'rgba(153, 233, 242, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, -28, 38, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, -28, 24, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.stroke();
      if (rarity === 'legend') {
        // Kristall-Facetten
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.moveTo(-20, -30);
        ctx.lineTo(-8, -48);
        ctx.lineTo(4, -30);
        ctx.lineTo(14, -46);
        ctx.lineTo(21, -30);
        ctx.stroke();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#2b2118';
      }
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
      if (rarity === 'legend') {
        // Funkelnde Sterne um die Kapsel
        for (let i = 0; i < 3; i++) {
          const angle = time * 1.6 + (i * Math.PI * 2) / 3;
          const size = 2.5 + Math.sin(time * 9 + i) * 1.2;
          const x = Math.cos(angle) * 27;
          const y = -30 + Math.sin(angle) * 22;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(x, y - size * 1.8);
          ctx.lineTo(x + size * 0.5, y);
          ctx.lineTo(x, y + size * 1.8);
          ctx.lineTo(x - size * 0.5, y);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
      if (shaking || rarity === 'legend') frameId = requestAnimationFrame(draw);
    };
    frameId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frameId);
  }, [rarity, shaking, delay]);

  return <canvas ref={canvasRef} className="h-[76px] w-16" aria-hidden="true" />;
}

export function GachaScreen({ progress, sound, onPull, onRedeem, onBack }: GachaScreenProps) {
  const [now] = useState(() => new Date());
  const todayBanner = bannerOfDay(now);
  const [banner, setBanner] = useState<BannerId>(todayBanner);
  const [results, setResults] = useState<PullResult[]>([]);
  const [phase, setPhase] = useState<'idle' | 'shaking' | 'revealed'>('idle');
  const timerRef = useRef<number | null>(null);
  const altarLevel = shrineLevel(progress);
  const rates = gachaRates(altarLevel, banner);
  const activeBanner = BANNERS[banner];
  const share = bannerFeaturedShare(banner, now);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const pull = (kind: 'single' | 'multi') => {
    if (phase === 'shaking') return;
    sound.unlock();
    const pulled = onPull(kind, banner);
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

      {/* Banner-Auswahl: eines ist jeden Tag im Fokus, alle drei sind jederzeit wählbar. */}
      <section aria-label="Kapsel-Banner" className="grid grid-cols-3 gap-1.5 sm:gap-2">
        {BANNER_ORDER.map((id) => {
          const def = BANNERS[id];
          const selected = id === banner;
          const today = id === todayBanner;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={selected}
              disabled={busy}
              onClick={() => setBanner(id)}
              className={`flex min-w-0 flex-col gap-1 overflow-hidden rounded-xl border-4 border-stone-900 p-1.5 text-left text-white transition sm:rounded-2xl sm:p-2 ${
                selected ? 'shadow-[0_5px_0_0_#1c1917] ring-4 ring-yellow-300' : 'opacity-75 hover:opacity-100'
              }`}
              style={{ background: `linear-gradient(160deg, ${def.colors[0]}, ${def.colors[1]})` }}
            >
              <span
                className={`w-fit rounded px-1.5 text-[10px] font-black ${
                  today ? 'bg-yellow-300 text-stone-900' : 'bg-stone-900/40 text-white'
                }`}
              >
                {today ? 'HEUTE' : 'Wählbar'}
                <span className="max-sm:hidden">{today ? ' IM FOKUS' : ' jederzeit'}</span>
              </span>
              <span className="text-xs font-black leading-tight sm:text-lg" style={{ textShadow: '0 1px 0 #1c1917' }}>
                {def.icon} {def.name}
              </span>
              <span className="text-[11px] font-bold max-sm:hidden" style={{ textShadow: '0 1px 0 #1c1917' }}>
                {def.focus}
              </span>
              <span className="flex flex-wrap gap-0.5">
                {def.featured.map((dog) => (
                  <span
                    key={dog}
                    title={DOGS[dog].name}
                    className="rounded-md border-2 bg-white/85 px-0.5"
                    style={{ borderColor: RARITY_INFO[DOGS[dog].rarity as CapsuleRarity].color }}
                  >
                    <UnitIcon kind={dog} className={`h-5 w-auto sm:h-8 ${progress.owned.includes(dog) ? '' : 'brightness-0'}`} />
                  </span>
                ))}
              </span>
            </button>
          );
        })}
      </section>

      <section className="rounded-2xl border-4 border-stone-900 bg-white p-3 shadow-[0_5px_0_0_#1c1917] sm:p-4">
        <div className="mb-3 text-center">
          <h2 className="text-xl font-black">
            {activeBanner.icon} {activeBanner.name}
          </h2>
          <p className="text-xs font-black text-stone-800 sm:hidden">{activeBanner.focus}</p>
          <p className="text-xs font-bold text-stone-600">
            {Math.round(share * 100)} % jeder Seltenheit fallen auf die Fokus-Hunde
            {banner === todayBanner
              ? ` (Tages-Bonus) · Wechsel in ${formatCountdown(msUntilBannerChange(now))}`
              : ' · im Fokus-Banner des Tages sogar 75 %'}
          </p>
        </div>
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
          {CAPSULE_RARITIES.filter((rarity) => rates[rarity] > 0).map((rarity) => (
            <span
              key={rarity}
              className="rounded border-2 border-stone-900 px-2 py-0.5"
              style={{ backgroundColor: RARITY_INFO[rarity].color }}
            >
              {RARITY_INFO[rarity].label} {percent(rates[rarity])}
            </span>
          ))}
        </div>
        {altarLevel > 0 && (
          <p className="mt-1 text-center text-xs font-bold text-violet-700">
            🕯️ Opferschrein Level {altarLevel}: bessere Chancen auf Super und Ultra Selten
          </p>
        )}
        {rates.legend > 0 && (
          <p className="mt-1 text-center text-xs font-black text-cyan-700">
            💎 Nur hier: Legend-Seltene in der hellblau-kristallenen Kapsel
          </p>
        )}

        {/* Ziehung: erst wackelnde Kapseln, dann die Hunde */}
        {phase !== 'idle' && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {results.map((result, index) => (
              <div
                key={index}
                className={`flex w-24 flex-col items-center rounded-xl border-4 p-1 text-center ${
                  phase === 'revealed' && result.rarity === 'legend' ? 'animate-pulse bg-cyan-50' : ''
                }`}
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
                      {result.featured && ' · Fokus'}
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
              const maxed = !canRedeemLevel(progress, id);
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
        <p className="mb-2 text-xs font-semibold text-stone-600">
          Die allgemeinen Hunde gibt es in jedem Banner, die Fokus-Hunde nur in ihrem eigenen.
        </p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {[
            ...CAPSULE_RARITIES.flatMap((rarity) => capsulePool(rarity).map((id) => ({ id, rarity, source: 'Alle Banner' }))),
            ...BANNER_ORDER.flatMap((bannerId) =>
              BANNERS[bannerId].featured.map((id) => ({
                id,
                rarity: DOGS[id].rarity as CapsuleRarity,
                source: `${BANNERS[bannerId].icon} ${BANNERS[bannerId].name}`,
              })),
            ),
          ].map(({ id, rarity, source }) => {
              const owned = progress.owned.includes(id);
              return (
                <li
                  key={id}
                  className={`flex items-center gap-3 rounded-xl border-4 p-2 ${rarity === 'legend' ? 'bg-cyan-50' : ''}`}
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
                    <div className="text-[10px] font-bold text-stone-500">{source}</div>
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
            })}
        </ul>
      </section>

      <div>
        <BigButton onClick={onBack}>Zur Karte</BigButton>
      </div>
    </main>
  );
}
