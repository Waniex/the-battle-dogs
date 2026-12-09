import { useState, type ReactNode } from 'react';
import { TRAIT_INFO } from '../game/combat';
import { DOGS, DOG_TAG_INFO, ENEMIES } from '../game/config';
import {
  clearedAt,
  deckAverageLevel,
  isAlphaDimensionOpen,
  isAlphaGate,
  isStageUnlocked,
  isWorldAccessible,
  isStarUnlocked,
  recommendedDeckLevel,
  repeatBones,
  stageWinXp,
  stageThreat,
  starsEarned,
  type Progress,
} from '../game/progress';
import type { DogTagKind, StageId, WorldNumber } from '../game/types';
import {
  ALPHA_STAGE_IDS,
  ALPHA_UNLOCK_PRESTIGE,
  ALPHA_WORLDS,
  EARTH_STAGE_IDS,
  EARTH_WORLDS,
  RADAR_WARNINGS,
  STAGES,
  STAGE_MODIFIERS,
  STAR_LEVELS,
  STAR_LEVEL_INFO,
  TREASURE_QUALITIES,
  WORLDS,
  describeWorldBonus,
  isAlphaWorld,
  stageBosses,
  stageEnemies,
  stageFirstClearTags,
  stageTraits,
  stageWarnings,
  starLabel,
  treasuresFound,
  worldBonusPower,
  worldStages,
  type StageDef,
  type StarLevel,
} from '../data/stages';
import { BigButton } from './GameScreen';
import { UnitIcon } from './UnitIcon';

/**
 * Die Stage, an der der Spieler gerade steht: die erste offene, noch nicht geschaffte.
 * Ist alles Erreichbare geschafft, die letzte offene Stage (vor Prestige 1 also das Erde-Finale 6-5).
 */
export function currentStage(progress: Progress): StageDef {
  const open = STAGES.filter((stage) => isStageUnlocked(progress, stage.id));
  return open.find((stage) => !progress.clearedStages.includes(stage.id)) ?? open[open.length - 1] ?? STAGES[0];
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
  if (cleared) return `Wiederholung: ⭐ ${stageWinXp(stage, false)} XP · 🦴 ${repeatBones(stage)}`;
  const tags = formatTags(stageFirstClearTags(stage, star));
  const tagText = tags ? ` · 🏷️ ${tags}` : '';
  if (star === 1) return `Erster Sieg: ⭐ ${stage.xpReward} XP · 🦴 ${stage.boneReward}${tagText}`;
  return `Erster ${star}★-Sieg: ⭐ ${stage.xpReward} XP · 🦴 ${STAR_LEVEL_INFO[star].firstClearBones}${tagText}`;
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
  /** Öffnet den Story-Comic des Kapitels, zu dem diese Welt gehört. */
  onOpenComic?: (world: WorldNumber) => void;
}

/**
 * Weltkarte: Kampagnen-Umschalter (erst ab Alpha-Prestige sichtbar), eine Blätter-Zeile für die Welten, je Welt ein
 * geschwungener Pfad mit 5 Stage-Knoten und darunter die Details der gewählten Stage mit Sterne-Stufe und Welt-Bonus.
 */
export function WorldMap({
  progress,
  world,
  onWorldChange,
  star: requestedStar,
  onStarChange,
  onPrepare,
  onOpenComic,
}: WorldMapProps) {
  const stages = worldStages(world);
  const worldDef = WORLDS.find((entry) => entry.id === world) ?? WORLDS[0];
  // Eine gewählte, aber in dieser Welt noch gesperrte Stufe fällt auf 1★ zurück.
  const star: StarLevel = isStarUnlocked(progress, world, requestedStar) ? requestedStar : 1;
  const starColor = STAR_LEVEL_INFO[star].color;
  const cleared = clearedAt(progress, star);
  const here = nextStageAt(progress, world, star) ?? (star === 1 ? currentStage(progress) : null);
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
    const target = nextStageAt(progress, next, nextStar) ?? worldStages(next)[0];
    setSelectedId(target.id);
  };

  // Kampagnen-Umschalter: Erde (Welten 1–6) oder Alpha-Dimension (Welten 7–12, ab Prestige 1).
  const inAlpha = isAlphaWorld(world);
  const alphaOpen = isAlphaDimensionOpen(progress);
  const visibleWorlds = inAlpha ? ALPHA_WORLDS : EARTH_WORLDS;
  const earthDone = progress.clearedStages.filter((id) => EARTH_STAGE_IDS.includes(id)).length;
  const alphaDone = progress.clearedStages.filter((id) => ALPHA_STAGE_IDS.includes(id)).length;
  const changeCampaign = (toAlpha: boolean) => {
    if (toAlpha === inAlpha || (toAlpha && !alphaOpen)) return;
    const list = toAlpha ? ALPHA_WORLDS : EARTH_WORLDS;
    // Springt in die Welt, in der die nächste offene, noch nicht geschaffte Stage liegt.
    const target = list.find((entry) => nextStageAt(progress, entry.id, 1) !== null) ?? list[0];
    changeWorld(target.id);
  };

  const changeStar = (next: StarLevel) => {
    onStarChange(next);
    const target = (next === 1 ? currentStage(progress) : nextStageAt(progress, world, next)) ?? stages[0];
    setSelectedId(target.world === world ? target.id : stages[0].id);
  };

  return (
    <section className="flex w-full max-w-6xl flex-col gap-3">
      {/* Kampagnen-Umschalter: erst ab Alpha-Prestige, davor gibt es nur die Erde. */}
      {alphaOpen && (
      <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Kampagne">
        <button
          type="button"
          role="tab"
          aria-selected={!inAlpha}
          onClick={() => changeCampaign(false)}
          className={`flex items-center gap-3 rounded-2xl border-4 border-stone-900 px-3 py-2 text-left shadow-[0_4px_0_0_#1c1917] transition active:translate-y-0.5 active:shadow-none ${
            inAlpha ? 'bg-white opacity-80 hover:opacity-100' : 'bg-gradient-to-r from-emerald-300 via-sky-300 to-indigo-300'
          }`}
        >
          <span className="text-3xl leading-none" aria-hidden="true">
            🌍
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-base font-black leading-tight sm:text-lg">Erde</span>
            <span className="text-[11px] font-black uppercase tracking-wide text-stone-700">
              Welten 1–6 · {earthDone}/{EARTH_STAGE_IDS.length}
            </span>
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={inAlpha}
          aria-disabled={!alphaOpen}
          title={alphaOpen ? undefined : `Benötigt Alpha-Prestige ${ALPHA_UNLOCK_PRESTIGE}`}
          onClick={() => changeCampaign(true)}
          className={`relative flex items-center gap-3 overflow-hidden rounded-2xl border-4 border-stone-900 px-3 py-2 text-left shadow-[0_4px_0_0_#1c1917] transition ${
            !alphaOpen
              ? 'cursor-not-allowed bg-stone-300 text-stone-600'
              : inAlpha
                ? 'bg-gradient-to-r from-violet-700 via-fuchsia-600 to-amber-500 text-white active:translate-y-0.5 active:shadow-none'
                : 'bg-gradient-to-r from-violet-200 to-fuchsia-200 hover:from-violet-300 hover:to-fuchsia-300 active:translate-y-0.5 active:shadow-none'
          }`}
        >
          <span className="text-3xl leading-none" aria-hidden="true">
            {alphaOpen ? '🌌' : '🔒'}
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-base font-black leading-tight sm:text-lg">Alpha-Dimension</span>
            <span className={`text-[11px] font-black uppercase tracking-wide ${inAlpha ? 'text-violet-100' : 'text-stone-700'}`}>
              {alphaOpen ? `Welten 7–12 · ${alphaDone}/${ALPHA_STAGE_IDS.length} · 💎×2` : `Benötigt Alpha-Prestige ${ALPHA_UNLOCK_PRESTIGE}`}
            </span>
          </span>
        </button>
      </div>
      )}

      {/* Welten der gewählten Kampagne zum Durchblättern */}
      <WorldPager progress={progress} worlds={visibleWorlds} world={world} star={star} onChange={changeWorld} />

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
          {onOpenComic && (
            <button
              type="button"
              onClick={() => onOpenComic(world)}
              className="absolute bottom-2 left-3 z-10 rounded-xl border-2 border-stone-900 bg-yellow-300 px-2 py-0.5 text-xs font-black text-stone-900 shadow-[0_2px_0_0_#1c1917] transition hover:bg-yellow-200 active:translate-y-0.5 active:shadow-none sm:text-sm"
            >
              💥 Story-Comic ansehen
            </button>
          )}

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

      </div>

      <StageDetails
        progress={progress}
        stage={selected}
        star={star}
        onPrepare={onPrepare}
        starPicker={
          isStarUnlocked(progress, world, 2) ? (
            <StarPicker progress={progress} world={world} star={star} onChange={changeStar} />
          ) : null
        }
        worldBonus={
          <span>
            Schätze {found}/5 ·{' '}
            {bonus > 0 ? `Welt-Bonus aktiv: ${describeWorldBonus(worldDef, bonus)}` : `Alle 5 in Gold: ${describeWorldBonus(worldDef, 1)}`}
          </span>
        }
      />
    </section>
  );
}

interface WorldPagerProps {
  progress: Progress;
  worlds: ReadonlyArray<(typeof WORLDS)[number]>;
  world: WorldNumber;
  star: StarLevel;
  onChange: (world: WorldNumber) => void;
}

/** Eine Zeile „◀ Welt 1 · Vorstadt ▶“ statt sechs Welt-Kacheln. */
function WorldPager({ progress, worlds, world, star, onChange }: WorldPagerProps) {
  const index = Math.max(0, worlds.findIndex((entry) => entry.id === world));
  const entry = worlds[index];
  const open = isStageUnlocked(progress, worldStages(entry.id)[0].id);
  const done = worldStages(entry.id).filter((stage) => clearedAt(progress, star).includes(stage.id)).length;
  const arrow =
    'grid h-11 w-11 shrink-0 place-items-center rounded-xl border-4 border-stone-900 bg-white text-lg font-black shadow-[0_3px_0_0_#1c1917] transition hover:bg-stone-100 active:translate-y-0.5 active:shadow-none disabled:cursor-not-allowed disabled:opacity-30';
  return (
    <div className="flex items-center gap-2">
      <button type="button" className={arrow} disabled={index === 0} onClick={() => onChange(worlds[index - 1].id)} aria-label="Vorige Welt">
        ◀
      </button>
      <div
        className="flex min-w-0 flex-1 flex-col items-center rounded-2xl border-4 border-stone-900 px-3 py-1 text-center shadow-[0_4px_0_0_#1c1917]"
        style={{ backgroundColor: entry.color }}
      >
        <span className="text-[10px] font-black uppercase tracking-wide text-stone-700">
          Welt {entry.id} von {worlds[worlds.length - 1].id} {open ? `· ${star}★ ${done}/5` : '· 🔒'}
        </span>
        <span className="truncate text-base font-black leading-tight sm:text-lg">{entry.name}</span>
      </div>
      <button
        type="button"
        className={arrow}
        disabled={index === worlds.length - 1}
        onClick={() => onChange(worlds[index + 1].id)}
        aria-label="Nächste Welt"
      >
        ▶
      </button>
    </div>
  );
}

interface StarPickerProps {
  progress: Progress;
  world: WorldNumber;
  star: StarLevel;
  onChange: (star: StarLevel) => void;
}

/** Sterne-Stufe der Welt; erscheint erst, wenn 2★ offen ist. */
function StarPicker({ progress, world, star, onChange }: StarPickerProps) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex gap-1.5" role="radiogroup" aria-label="Sterne-Stufe">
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
              onClick={() => onChange(level)}
              title={
                open
                  ? `${level}★: Gegner ${formatMultiplier(STAR_LEVEL_INFO[level].enemyMultiplier)} HP und Angriff`
                  : `Erst alle 5 Stages dieser Welt auf ${level - 1}★ schaffen`
              }
              className={`flex flex-1 flex-col items-center rounded-xl border-4 border-stone-900 px-1 py-0.5 font-black transition ${
                active ? 'shadow-[0_3px_0_0_#1c1917]' : open ? 'bg-stone-100 hover:bg-stone-50' : 'cursor-not-allowed bg-stone-200 text-stone-400'
              }`}
              style={active ? { backgroundColor: STAR_LEVEL_INFO[level].color } : undefined}
            >
              <span className="text-sm leading-tight">{open ? `${level}★` : `🔒 ${level}★`}</span>
              <span className="text-[10px] uppercase tracking-wide text-stone-600">{open ? `${done}/5` : 'gesperrt'}</span>
            </button>
          );
        })}
      </div>
      {star > 1 && (
        <p className="text-[11px] font-bold text-stone-600">
          Gegner {formatMultiplier(STAR_LEVEL_INFO[star].enemyMultiplier)} stark · Erstsieg +{STAR_LEVEL_INFO[star].firstClearBones} 🦴 ·{' '}
          {formatTags(stageFirstClearTags({ world }, star))}
        </p>
      )}
    </div>
  );
}

interface StageDetailsProps {
  progress: Progress;
  stage: StageDef;
  star: StarLevel;
  onPrepare: (stage: StageDef, star: StarLevel) => void;
  /** Sterne-Stufe der Welt, sobald 2★ offen ist; sonst null. */
  starPicker: ReactNode;
  /** Schätze der Welt und Welt-Bonus. */
  worldBonus: ReactNode;
}

function StageDetails({ progress, stage, star, onPrepare, starPicker, worldBonus }: StageDetailsProps) {
  const unlocked = isStageUnlocked(progress, stage.id, star);
  const cleared = clearedAt(progress, star).includes(stage.id);
  const dogPrize = star === 1 && stage.unlocksDog && !progress.owned.includes(stage.unlocksDog) ? stage.unlocksDog : null;
  const quality = progress.treasures[stage.id];
  const previous =
    star === 1
      ? isAlphaGate(stage)
        ? null
        : STAGES[STAGES.indexOf(stage) - 1] ?? null
      : worldStages(stage.world).find((entry) => entry.number === stage.number - 1) ?? null;
  const lockedText = !isWorldAccessible(progress, stage.world)
    ? `Benötigt Alpha-Prestige ${ALPHA_UNLOCK_PRESTIGE}`
    : previous
      ? `Erst Stage ${previous.world}-${previous.number} auf ${star}★ schaffen`
      : star > 1
        ? `Erst alle 5 Stages von Welt ${stage.world} auf ${star - 1}★ schaffen`
        : 'freischalten';
  const firstTreasureSure = star === 1 && !cleared;
  const magnificationPercent = Math.round(stageThreat(stage, star, progress.prestigeLevel) * 100).toLocaleString('de-DE');
  const warnings = stageWarnings(stage, true);
  const recommended = recommendedDeckLevel(stage, star, progress.prestigeLevel);
  const deckLevel = deckAverageLevel(progress);
  const underpowered = deckLevel < recommended;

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
            <span
              className="rounded border border-stone-900 bg-stone-900 px-1.5 text-[10px] font-black uppercase"
              style={{ color: STAR_LEVEL_INFO[star].color }}
              title="Magnification: HP und Angriff aller Gegner im Vergleich zum Grundwert"
            >
              Stärke {magnificationPercent} %
            </span>
          </div>
          <div className="flex flex-wrap items-end">
            {stageEnemies(stage).map((kind) => (
              <span key={kind} title={ENEMIES[kind].name}>
                <UnitIcon kind={kind} className="h-9 w-auto" />
              </span>
            ))}
          </div>
          {warnings.length > 0 && (
            <ul className="mt-1.5 flex flex-wrap gap-1.5" aria-label="Gefahren">
              {warnings.map((warning) => (
                <li
                  key={warning}
                  className="rounded-lg border-2 border-stone-900 bg-amber-200 px-2 py-0.5 text-xs font-black text-stone-900"
                  title={RADAR_WARNINGS[warning].description}
                >
                  {RADAR_WARNINGS[warning].label}
                </li>
              ))}
            </ul>
          )}
          <div
            className={`mt-1.5 rounded-lg border-2 px-2 py-1 text-xs font-black ${
              underpowered ? 'border-red-700 bg-red-100 text-red-900' : 'border-emerald-700 bg-emerald-50 text-emerald-900'
            }`}
          >
            Empfohlen: Ø Level {recommended} · dein Deck: Ø Level {deckLevel.toLocaleString('de-DE')}
            {underpowered && ' · Dein Rudel ist vermutlich zu schwach!'}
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
        {starPicker}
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
        <div className="text-[11px] font-bold text-stone-500">{worldBonus}</div>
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
