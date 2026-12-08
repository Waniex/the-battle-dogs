import { useState } from 'react';
import { TRAIT_INFO } from '../game/combat';
import { DOGS, ENEMIES } from '../game/config';
import { isStageUnlocked, type Progress } from '../game/progress';
import type { StageId, WorldNumber } from '../game/types';
import {
  STAGES,
  TREASURE_QUALITIES,
  WORLDS,
  WORLD_BONUS_MAX,
  stageBosses,
  stageEnemies,
  stageTraits,
  treasuresFound,
  worldBonusValue,
  worldStages,
  type StageDef,
} from '../data/stages';
import { BigButton } from './GameScreen';
import { UnitIcon } from './UnitIcon';

/** Die Stage, an der der Spieler gerade steht: die erste offene, noch nicht geschaffte (sonst das Finale). */
export function currentStage(progress: Progress): StageDef {
  return (
    STAGES.find((stage) => isStageUnlocked(progress, stage.id) && !progress.clearedStages.includes(stage.id)) ??
    STAGES[STAGES.length - 1]
  );
}

/** Position eines Stage-Knotens auf dem Pfad in Prozent der Kartenfläche. */
function nodePosition(index: number): { x: number; y: number } {
  return { x: 10 + index * 20, y: index % 2 === 0 ? 34 : 68 };
}

function formatBonus(value: number): string {
  return `+${(value * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 })} %`;
}

interface WorldMapProps {
  progress: Progress;
  world: WorldNumber;
  onWorldChange: (world: WorldNumber) => void;
  onPrepare: (stage: StageDef) => void;
}

/**
 * Weltkarte: drei Welten als Reiter, je Welt ein geschwungener Pfad mit 5 Stage-Knoten,
 * das Schatz-Regal mit Welt-Bonus und darunter die Details der gewählten Stage.
 */
export function WorldMap({ progress, world, onWorldChange, onPrepare }: WorldMapProps) {
  const stages = worldStages(world);
  const worldDef = WORLDS.find((entry) => entry.id === world) ?? WORLDS[0];
  const here = currentStage(progress);
  const [selectedId, setSelectedId] = useState<StageId>(() => (here.world === world ? here.id : stages[0].id));
  // Beim Weltwechsel springt die Auswahl auf die passende Stage der neuen Welt.
  const selected = stages.find((stage) => stage.id === selectedId) ?? (here.world === world ? here : stages[0]);

  const found = treasuresFound(progress.treasures, world);
  const bonus = worldBonusValue(progress.treasures, world);
  const backdrop = stages[0].theme;
  const clearedCount = stages.filter((stage) => progress.clearedStages.includes(stage.id)).length;

  const changeWorld = (next: WorldNumber) => {
    onWorldChange(next);
    const target = here.world === next ? here : worldStages(next)[0];
    setSelectedId(target.id);
  };

  return (
    <section className="flex w-full max-w-6xl flex-col gap-3">
      {/* Welt-Reiter */}
      <div className="grid grid-cols-3 gap-2" role="tablist" aria-label="Welten">
        {WORLDS.map((entry) => {
          const open = isStageUnlocked(progress, worldStages(entry.id)[0].id);
          const active = entry.id === world;
          const done = worldStages(entry.id).filter((stage) => progress.clearedStages.includes(stage.id)).length;
          return (
            <button
              key={entry.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => changeWorld(entry.id)}
              className={`flex flex-col items-start rounded-2xl border-4 border-stone-900 px-3 py-2 text-left shadow-[0_4px_0_0_#1c1917] transition active:translate-y-0.5 active:shadow-none ${
                active ? '' : 'bg-white opacity-80 hover:opacity-100'
              }`}
              style={active ? { backgroundColor: entry.color } : undefined}
            >
              <span className="text-[10px] font-black uppercase tracking-wide text-stone-700">
                Welt {entry.id} {open ? `· ${done}/5` : '· 🔒'}
              </span>
              <span className="text-sm font-black leading-tight sm:text-base">{entry.name}</span>
            </button>
          );
        })}
      </div>

      {/* Karte mit Pfad */}
      <div className="overflow-hidden rounded-3xl border-4 border-stone-900 shadow-[0_5px_0_0_#1c1917]">
        <div
          className="relative aspect-[5/3] w-full sm:aspect-[5/2]"
          style={{ background: `linear-gradient(${backdrop.skyTop}, ${backdrop.skyBottom} 62%, ${backdrop.hills} 62%, ${backdrop.grass})` }}
        >
          <div className="absolute left-3 top-2 max-w-[60%] rounded-xl bg-stone-900/70 px-3 py-1 text-white">
            <div className="text-sm font-black sm:text-lg">{worldDef.name}</div>
            <div className="hidden text-xs font-semibold text-stone-200 sm:block">{worldDef.subtitle}</div>
          </div>
          <div className="absolute right-3 top-2 rounded-xl bg-stone-900/70 px-3 py-1 text-xs font-black text-white sm:text-sm">
            {clearedCount}/5 geschafft
          </div>

          <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            <polyline
              points={stages.map((_, index) => `${nodePosition(index).x},${nodePosition(index).y}`).join(' ')}
              fill="none"
              stroke="rgba(28,25,23,0.55)"
              strokeWidth={5}
              strokeDasharray="2 10"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
            {clearedCount > 0 && (
              <polyline
                points={stages
                  .slice(0, Math.min(stages.length, clearedCount + 1))
                  .map((_, index) => `${nodePosition(index).x},${nodePosition(index).y}`)
                  .join(' ')}
                fill="none"
                stroke="#fcc419"
                strokeWidth={6}
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </svg>

          {stages.map((stage, index) => {
            const { x, y } = nodePosition(index);
            const unlocked = isStageUnlocked(progress, stage.id);
            const cleared = progress.clearedStages.includes(stage.id);
            const isHere = stage.id === here.id && !cleared;
            const isSelected = stage.id === selected.id;
            const quality = progress.treasures[stage.id];
            const hasBoss = stageBosses(stage).length > 0 || stage.composeElites !== undefined;
            const fill = cleared ? '#8ce99a' : isHere ? '#ffe066' : unlocked ? '#ffffff' : '#ced4da';
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => setSelectedId(stage.id)}
                aria-pressed={isSelected}
                aria-label={`Stage ${world}-${stage.number}: ${stage.name}${cleared ? ', geschafft' : unlocked ? '' : ', gesperrt'}`}
                className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
                style={{ left: `${x}%`, top: `${y}%` }}
              >
                <span
                  className={`relative grid h-12 w-12 place-items-center rounded-full border-4 border-stone-900 text-lg font-black shadow-[0_4px_0_0_#1c1917] transition sm:h-16 sm:w-16 sm:text-2xl ${
                    isSelected ? 'scale-110 ring-4 ring-white' : ''
                  } ${isHere ? 'animate-pulse' : ''}`}
                  style={{ backgroundColor: fill }}
                >
                  {unlocked ? (cleared ? '✓' : stage.number) : '🔒'}
                  {hasBoss && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 text-base sm:text-lg" aria-hidden>
                      👑
                    </span>
                  )}
                  <span
                    className="absolute -bottom-1 -right-2 grid h-6 w-6 place-items-center rounded-full border-2 bg-white text-xs sm:h-7 sm:w-7 sm:text-sm"
                    style={{ borderColor: quality ? TREASURE_QUALITIES[quality].color : '#adb5bd' }}
                    title={quality ? `${stage.treasure.name} (${TREASURE_QUALITIES[quality].name})` : 'Schatz noch nicht gefunden'}
                    aria-hidden
                  >
                    <span className={quality ? '' : 'opacity-30 grayscale'}>{stage.treasure.icon}</span>
                  </span>
                </span>
                <span className="mt-2 hidden max-w-[9rem] truncate rounded-md bg-stone-900/75 px-1.5 text-xs font-black text-white sm:block">
                  {stage.name}
                </span>
              </button>
            );
          })}
        </div>

        {/* Schatz-Regal und Welt-Bonus */}
        <div className="flex flex-col gap-2 border-t-4 border-stone-900 bg-white px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1.5">
            <span className="mr-1 text-xs font-black uppercase tracking-wide text-stone-500">Schätze {found}/5</span>
            {stages.map((stage) => {
              const quality = progress.treasures[stage.id];
              return (
                <span
                  key={stage.id}
                  className="grid h-9 w-9 place-items-center rounded-full border-4 bg-amber-50 text-lg"
                  style={{ borderColor: quality ? TREASURE_QUALITIES[quality].color : '#dee2e6' }}
                  title={quality ? `${stage.treasure.name} (${TREASURE_QUALITIES[quality].name})` : `${stage.name}: noch nicht gefunden`}
                >
                  <span className={quality ? '' : 'opacity-25 grayscale'}>{stage.treasure.icon}</span>
                </span>
              );
            })}
          </div>
          <div
            className={`rounded-xl border-2 px-3 py-1 text-sm font-black ${
              bonus > 0 ? 'border-stone-900 bg-lime-300' : 'border-dashed border-stone-400 text-stone-500'
            }`}
          >
            {bonus > 0
              ? `Welt-Bonus aktiv: ${formatBonus(bonus)} ${worldDef.bonusLabel}`
              : `Alle 5 Schätze: bis ${formatBonus(WORLD_BONUS_MAX)} ${worldDef.bonusLabel}`}
          </div>
        </div>
      </div>

      <StageDetails progress={progress} stage={selected} onPrepare={onPrepare} />
    </section>
  );
}

function StageDetails({ progress, stage, onPrepare }: { progress: Progress; stage: StageDef; onPrepare: (stage: StageDef) => void }) {
  const unlocked = isStageUnlocked(progress, stage.id);
  const cleared = progress.clearedStages.includes(stage.id);
  const dogPrize = stage.unlocksDog && !progress.owned.includes(stage.unlocksDog) ? stage.unlocksDog : null;
  const quality = progress.treasures[stage.id];
  const index = STAGES.indexOf(stage);
  const previous = index > 0 ? STAGES[index - 1] : null;

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border-4 border-stone-900 bg-white shadow-[0_5px_0_0_#1c1917] md:flex-row">
      <div
        className="flex shrink-0 items-end justify-between gap-2 px-4 py-3 md:w-56 md:flex-col md:items-start md:justify-end"
        style={{ background: `linear-gradient(${stage.theme.skyTop}, ${stage.theme.skyBottom} 70%, ${stage.theme.grass} 70%)` }}
      >
        <span className="rounded bg-stone-900 px-2 py-0.5 text-xs font-black text-white">
          Stage {stage.world}-{stage.number}
        </span>
        <span className="rounded bg-white/80 px-1.5 text-lg" aria-label={`Schwierigkeit ${stage.difficulty} von 5`}>
          {'🐾'.repeat(stage.difficulty)}
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-3">
        <h2 className="text-xl font-black leading-tight">{stage.name}</h2>
        <p className="text-sm font-semibold text-stone-600">{stage.subtitle}</p>
        <div className="rounded-xl border-2 border-stone-300 bg-stone-50 p-2">
          <div className="mb-1 flex flex-wrap items-center gap-1">
            <span className="mr-1 text-[10px] font-black uppercase tracking-wide text-stone-500">Gegner-Radar</span>
            {stageTraits(stage).map((trait) => (
              <span
                key={trait}
                className="rounded border border-stone-900 px-1.5 text-[10px] font-black uppercase text-stone-900"
                style={{ backgroundColor: TRAIT_INFO[trait].color }}
              >
                {TRAIT_INFO[trait].label}
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-end">
            {stageEnemies(stage).map((kind) => (
              <span key={kind} title={ENEMIES[kind].name}>
                <UnitIcon kind={kind} className="h-9 w-auto" />
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="flex shrink-0 flex-col justify-center gap-2 border-t-4 border-stone-900 p-3 md:w-72 md:border-l-4 md:border-t-0">
        <div className="text-sm font-bold text-stone-700">
          {cleared
            ? `✅ Geschafft · Sieg: ⭐ ${stage.xpReward} XP · 🦴 ${stage.boneReward}`
            : `Erster Sieg: ⭐ ${stage.xpReward * 2} XP · 🦴 ${stage.boneReward * 2}`}
          {dogPrize && <div className="text-emerald-700">+ neuer Hund: {DOGS[dogPrize].name}</div>}
        </div>
        <div className="flex items-center gap-2 rounded-xl border-2 border-stone-300 bg-amber-50 px-2 py-1 text-sm">
          <span
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border-4 bg-white text-lg"
            style={{ borderColor: quality ? TREASURE_QUALITIES[quality].color : '#dee2e6' }}
          >
            <span className={quality ? '' : 'opacity-30 grayscale'}>{stage.treasure.icon}</span>
          </span>
          <span className="min-w-0">
            <span className="block font-black leading-tight">{stage.treasure.name}</span>
            <span className="block text-xs font-bold text-stone-600">
              {quality
                ? quality < 3
                  ? `${TREASURE_QUALITIES[quality].name} · Siege können ihn verbessern`
                  : 'Gold · bestmöglich'
                : cleared
                  ? 'Noch nicht gefunden · 50 % pro Sieg'
                  : 'Erster Sieg findet ihn sicher'}
            </span>
          </span>
        </div>
        {unlocked ? (
          <BigButton onClick={() => onPrepare(stage)}>Kampf vorbereiten</BigButton>
        ) : (
          <div className="rounded-2xl border-4 border-dashed border-stone-500 bg-stone-200 px-3 py-3 text-center text-sm font-black text-stone-500">
            🔒 Erst {previous ? `Stage ${previous.world}-${previous.number} schaffen` : 'freischalten'}
          </div>
        )}
      </div>
    </article>
  );
}
