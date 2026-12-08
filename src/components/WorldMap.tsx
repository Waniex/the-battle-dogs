import { useState } from 'react';
import { TRAIT_INFO } from '../game/combat';
import { DOGS, DOG_TAG_INFO, ENEMIES } from '../game/config';
import { clearedAt, isStageUnlocked, isStarUnlocked, starsEarned, type Progress } from '../game/progress';
import type { DogTagKind, StageId, WorldNumber } from '../game/types';
import {
  STAGES,
  STAGE_MODIFIERS,
  STAR_LEVELS,
  STAR_LEVEL_INFO,
  TREASURE_QUALITIES,
  WORLDS,
  describeWorldBonus,
  stageBosses,
  stageEnemies,
  stageTraits,
  starLabel,
  treasuresFound,
  worldBonusPower,
  worldStages,
  type StageDef,
  type StarLevel,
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

/** Die nächste offene, noch nicht geschaffte Stage einer Welt auf einer Sterne-Stufe (sonst null). */
function nextStageAt(progress: Progress, world: WorldNumber, star: StarLevel): StageDef | null {
  const cleared = clearedAt(progress, star);
  return worldStages(world).find((stage) => isStageUnlocked(progress, stage.id, star) && !cleared.includes(stage.id)) ?? null;
}

/** Multiplikator in deutscher Schreibweise, z. B. 1,5×. */
export function formatMultiplier(value: number): string {
  return `${value.toLocaleString('de-DE', { maximumFractionDigits: 2 })}×`;
}

function formatTags(tags: Partial<Record<DogTagKind, number>>): string {
  return (Object.entries(tags) as Array<[DogTagKind, number]>)
    .filter(([, count]) => count > 0)
    .map(([kind, count]) => `${count}× ${DOG_TAG_INFO[kind].name}`)
    .join(', ');
}

/** Belohnungs-Zeile einer Stage auf der gewählten Sterne-Stufe, passend zu computeBattleReward. */
export function stageRewardText(progress: Progress, stage: StageDef, star: StarLevel): string {
  const cleared = clearedAt(progress, star).includes(stage.id);
  if (star === 1) {
    return cleared
      ? `Sieg: ⭐ ${stage.xpReward} XP · 🦴 ${stage.boneReward}`
      : `Erster Sieg: ⭐ ${stage.xpReward * 2} XP · 🦴 ${stage.boneReward * 2}`;
  }
  if (cleared) return `Sieg: ⭐ ${stage.xpReward} XP · 🦴 ${stage.boneReward}`;
  const bonus = STAR_LEVEL_INFO[star];
  const tags = formatTags(bonus.firstClearTags);
  return `Erster ${star}★-Sieg: ⭐ ${stage.xpReward} XP · 🦴 ${stage.boneReward + bonus.firstClearBones}${tags ? ` · 🏷️ ${tags}` : ''}`;
}

/** Position eines Stage-Knotens auf dem Pfad in Prozent der Kartenfläche. */
function nodePosition(index: number): { x: number; y: number } {
  return { x: 10 + index * 20, y: index % 2 === 0 ? 34 : 68 };
}

interface WorldMapProps {
  progress: Progress;
  world: WorldNumber;
  onWorldChange: (world: WorldNumber) => void;
  star: StarLevel;
  onStarChange: (star: StarLevel) => void;
  onPrepare: (stage: StageDef, star: StarLevel) => void;
}

/**
 * Weltkarte: sechs Welten als Reiter, der Umschalter für die Sterne-Stufe, je Welt ein geschwungener Pfad
 * mit 5 Stage-Knoten, das Schatz-Regal mit Welt-Bonus und darunter die Details der gewählten Stage.
 */
export function WorldMap({ progress, world, onWorldChange, star: requestedStar, onStarChange, onPrepare }: WorldMapProps) {
  const stages = worldStages(world);
  const worldDef = WORLDS.find((entry) => entry.id === world) ?? WORLDS[0];
  // Eine gewählte, aber in dieser Welt noch gesperrte Stufe fällt auf 1★ zurück.
  const star: StarLevel = isStarUnlocked(progress, world, requestedStar) ? requestedStar : 1;
  const starColor = STAR_LEVEL_INFO[star].color;
  const cleared = clearedAt(progress, star);
  const here = star === 1 ? currentStage(progress) : nextStageAt(progress, world, star);
  const [selectedId, setSelectedId] = useState<StageId>(() => (here?.world === world ? here.id : stages[0].id));
  // Beim Weltwechsel springt die Auswahl auf die passende Stage der neuen Welt.
  const selected = stages.find((stage) => stage.id === selectedId) ?? (here?.world === world ? here : stages[0]);

  const found = treasuresFound(progress.treasures, world);
  const bonus = worldBonusPower(progress.treasures, world);
  const backdrop = stages[0].theme;
  const clearedCount = stages.filter((stage) => cleared.includes(stage.id)).length;

  const changeWorld = (next: WorldNumber) => {
    onWorldChange(next);
    const nextStar: StarLevel = isStarUnlocked(progress, next, star) ? star : 1;
    if (nextStar !== star) onStarChange(nextStar);
    const target = (nextStar === 1 ? currentStage(progress) : nextStageAt(progress, next, nextStar)) ?? worldStages(next)[0];
    setSelectedId(target.world === next ? target.id : worldStages(next)[0].id);
  };

  const changeStar = (next: StarLevel) => {
    onStarChange(next);
    const target = (next === 1 ? currentStage(progress) : nextStageAt(progress, world, next)) ?? stages[0];
    setSelectedId(target.world === world ? target.id : stages[0].id);
  };

  return (
    <section className="flex w-full max-w-6xl flex-col gap-3">
      {/* Welt-Reiter */}
      <div className="grid grid-cols-3 gap-2 lg:grid-cols-6" role="tablist" aria-label="Welten">
        {WORLDS.map((entry) => {
          const open = isStageUnlocked(progress, worldStages(entry.id)[0].id);
          const active = entry.id === world;
          const tabStar: StarLevel = isStarUnlocked(progress, entry.id, star) ? star : 1;
          const tabCleared = clearedAt(progress, tabStar);
          const done = worldStages(entry.id).filter((stage) => tabCleared.includes(stage.id)).length;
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
                Welt {entry.id} {open ? `· ${tabStar}★ ${done}/5` : '· 🔒'}
              </span>
              <span className="text-sm font-black leading-tight sm:text-base">{entry.name}</span>
            </button>
          );
        })}
      </div>

      {/* Sterne-Stufe */}
      <div className="flex flex-col gap-2 rounded-2xl border-4 border-stone-900 bg-white px-3 py-2 shadow-[0_4px_0_0_#1c1917] sm:flex-row sm:items-center">
        <span className="text-xs font-black uppercase tracking-wide text-stone-500">Sterne-Stufe</span>
        <div className="flex gap-2" role="radiogroup" aria-label="Sterne-Stufe">
          {STAR_LEVELS.map((level) => {
            const open = isStarUnlocked(progress, world, level);
            const active = level === star;
            const done = worldStages(world).filter((stage) => clearedAt(progress, level).includes(stage.id)).length;
            return (
              <button
                key={level}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={!open}
                onClick={() => changeStar(level)}
                title={
                  open
                    ? `${level}★: Gegner ${formatMultiplier(STAR_LEVEL_INFO[level].enemyMultiplier)} HP und Angriff`
                    : `Erst alle 5 Stages dieser Welt auf ${level - 1}★ schaffen`
                }
                className={`flex min-w-[4.5rem] flex-col items-center rounded-xl border-4 border-stone-900 px-2 py-1 font-black transition ${
                  active ? 'shadow-[0_3px_0_0_#1c1917]' : open ? 'bg-stone-100 hover:bg-stone-50' : 'cursor-not-allowed bg-stone-200 text-stone-400'
                }`}
                style={active ? { backgroundColor: STAR_LEVEL_INFO[level].color } : undefined}
              >
                <span className="text-base leading-tight">{open ? `${level}★` : `🔒 ${level}★`}</span>
                <span className="text-[10px] uppercase tracking-wide text-stone-600">{open ? `${done}/5` : 'gesperrt'}</span>
              </button>
            );
          })}
        </div>
        <p className="text-xs font-bold text-stone-600 sm:ml-2">
          {star === 1
            ? isStarUnlocked(progress, world, 2)
              ? `2★ ist offen: Gegner ${formatMultiplier(STAR_LEVEL_INFO[2].enemyMultiplier)} stark, Erstsieg mit Extra-Knochen und Silber-/Gold-Marken.`
              : 'Schaffe alle 5 Stages dieser Welt, um 2★ freizuschalten.'
            : `Gegner haben ${formatMultiplier(STAR_LEVEL_INFO[star].enemyMultiplier)} HP und Angriff. Erstsieg: +${STAR_LEVEL_INFO[star].firstClearBones} 🦴 · ${formatTags(STAR_LEVEL_INFO[star].firstClearTags)}${
                star === 2 && !isStarUnlocked(progress, world, 3) ? ' · Alle 5 auf 2★ öffnen 3★.' : ''
              }`}
        </p>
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
            <span style={{ color: starColor }}>{star}★</span> {clearedCount}/5 geschafft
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
                stroke={star === 1 ? '#fcc419' : starColor}
                strokeWidth={6}
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </svg>

          {stages.map((stage, index) => {
            const { x, y } = nodePosition(index);
            const unlocked = isStageUnlocked(progress, stage.id, star);
            const done = cleared.includes(stage.id);
            const isHere = here !== null && stage.id === here.id && !done;
            const isSelected = stage.id === selected.id;
            const quality = progress.treasures[stage.id];
            const earned = starsEarned(progress, stage.id);
            const hasBoss = stageBosses(stage).length > 0 || stage.composeElites !== undefined;
            const fill = done ? (star === 1 ? '#8ce99a' : starColor) : isHere ? '#ffe066' : unlocked ? '#ffffff' : '#ced4da';
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => setSelectedId(stage.id)}
                aria-pressed={isSelected}
                aria-label={`Stage ${world}-${stage.number}: ${stage.name}, ${star}★${done ? ', geschafft' : unlocked ? '' : ', gesperrt'}`}
                className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
                style={{ left: `${x}%`, top: `${y}%` }}
              >
                <span
                  className={`relative grid h-12 w-12 place-items-center rounded-full border-4 border-stone-900 text-lg font-black shadow-[0_4px_0_0_#1c1917] transition sm:h-16 sm:w-16 sm:text-2xl ${
                    isSelected ? 'scale-110 ring-4 ring-white' : ''
                  } ${isHere ? 'animate-pulse' : ''}`}
                  style={{ backgroundColor: fill }}
                >
                  {unlocked ? (done ? '✓' : stage.number) : '🔒'}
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
                <span
                  className="mt-1 rounded-md bg-stone-900/80 px-1 text-[10px] font-black leading-tight tracking-widest sm:text-xs"
                  style={{ color: earned === 0 ? '#868e96' : STAR_LEVEL_INFO[earned].color }}
                  title={earned === 0 ? 'Noch nicht geschafft' : `Bestes Ergebnis: ${earned}★`}
                  aria-hidden
                >
                  {earned === 0 ? '☆☆☆' : starLabel(earned)}
                </span>
                <span className="mt-1 hidden max-w-[9rem] truncate rounded-md bg-stone-900/75 px-1.5 text-xs font-black text-white sm:block">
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
              ? `Welt-Bonus aktiv: ${describeWorldBonus(worldDef, bonus)}`
              : `Alle 5 Schätze in Gold: ${describeWorldBonus(worldDef, 1)}`}
          </div>
        </div>
      </div>

      <StageDetails progress={progress} stage={selected} star={star} onPrepare={onPrepare} />
    </section>
  );
}

interface StageDetailsProps {
  progress: Progress;
  stage: StageDef;
  star: StarLevel;
  onPrepare: (stage: StageDef, star: StarLevel) => void;
}

function StageDetails({ progress, stage, star, onPrepare }: StageDetailsProps) {
  const unlocked = isStageUnlocked(progress, stage.id, star);
  const cleared = clearedAt(progress, star).includes(stage.id);
  const dogPrize = star === 1 && stage.unlocksDog && !progress.owned.includes(stage.unlocksDog) ? stage.unlocksDog : null;
  const quality = progress.treasures[stage.id];
  const previous =
    star === 1
      ? STAGES[STAGES.indexOf(stage) - 1] ?? null
      : worldStages(stage.world).find((entry) => entry.number === stage.number - 1) ?? null;
  const lockedText = previous
    ? `Erst Stage ${previous.world}-${previous.number} auf ${star}★ schaffen`
    : star > 1
      ? `Erst alle 5 Stages von Welt ${stage.world} auf ${star - 1}★ schaffen`
      : 'freischalten';
  const firstTreasureSure = star === 1 && !cleared;

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border-4 border-stone-900 bg-white shadow-[0_5px_0_0_#1c1917] md:flex-row">
      <div
        className="flex shrink-0 items-end justify-between gap-2 px-4 py-3 md:w-56 md:flex-col md:items-start md:justify-end"
        style={{ background: `linear-gradient(${stage.theme.skyTop}, ${stage.theme.skyBottom} 70%, ${stage.theme.grass} 70%)` }}
      >
        <span className="rounded bg-stone-900 px-2 py-0.5 text-xs font-black text-white">
          Stage {stage.world}-{stage.number} · <span style={{ color: STAR_LEVEL_INFO[star].color }}>{starLabel(star)}</span>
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
            {star > 1 && (
              <span className="rounded border border-stone-900 bg-stone-900 px-1.5 text-[10px] font-black uppercase" style={{ color: STAR_LEVEL_INFO[star].color }}>
                {formatMultiplier(STAR_LEVEL_INFO[star].enemyMultiplier)} HP &amp; ATK
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-end">
            {stageEnemies(stage).map((kind) => (
              <span key={kind} title={ENEMIES[kind].name}>
                <UnitIcon kind={kind} className="h-9 w-auto" />
              </span>
            ))}
          </div>
          {stage.modifiers && stage.modifiers.length > 0 && (
            <ul className="mt-1.5 flex flex-wrap gap-1.5" aria-label="Stage-Regeln">
              {stage.modifiers.map((modifier) => (
                <li
                  key={modifier}
                  className="rounded-lg border-2 border-stone-900 bg-red-100 px-2 py-0.5 text-xs font-black text-red-900"
                  title={STAGE_MODIFIERS[modifier].description}
                >
                  {STAGE_MODIFIERS[modifier].icon} {STAGE_MODIFIERS[modifier].label}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <div className="flex shrink-0 flex-col justify-center gap-2 border-t-4 border-stone-900 p-3 md:w-72 md:border-l-4 md:border-t-0">
        <div className="text-sm font-bold text-stone-700">
          {cleared && '✅ Geschafft · '}
          {stageRewardText(progress, stage, star)}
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
                : firstTreasureSure
                  ? 'Erster Sieg findet ihn sicher'
                  : 'Noch nicht gefunden · 50 % pro Sieg'}
            </span>
          </span>
        </div>
        {unlocked ? (
          <BigButton onClick={() => onPrepare(stage, star)}>{`Kampf vorbereiten · ${star}★`}</BigButton>
        ) : (
          <div className="rounded-2xl border-4 border-dashed border-stone-500 bg-stone-200 px-3 py-3 text-center text-sm font-black text-stone-500">
            🔒 {lockedText}
          </div>
        )}
      </div>
    </article>
  );
}
