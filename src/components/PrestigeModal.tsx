import { useEffect, useState } from 'react';
import { DOG_TAG_ORDER, DOGS } from '../game/config';
import {
  PRESTIGE,
  PRESTIGE_UPGRADES,
  PRESTIGE_UPGRADE_ORDER,
  dogLevelCapFor,
  alphaCrystalsPerStage,
  newGamePlusMultiplier,
  prestigeUpgradeCost,
  prestigeUpgradeEffect,
  type PrestigeUpgradeId,
} from '../game/prestige';
import { canPrestige, isAlphaDimensionOpen, kennelRank, prestigeCrystalPreview, type Progress } from '../game/progress';
import { ALPHA_STAGE_IDS, ALPHA_UNLOCK_PRESTIGE, EARTH_STAGE_IDS, getStage } from '../data/stages';
import type { StageId } from '../game/types';
import { PrestigeBadge } from './PrestigeBadge';

interface PrestigeModalProps {
  progress: Progress;
  /** Führt die Alpha-Wiedergeburt aus; liefert die gutgeschriebenen Kristalle oder null, wenn sie nicht ging. */
  onPrestige: () => number | null;
  /** Kauft die nächste Stufe eines Skillbaum-Upgrades. */
  onBuyUpgrade: (id: PrestigeUpgradeId) => void;
  onClose: () => void;
}

type PrestigeTab = 'rebirth' | 'tree';

const number = (value: number) => value.toLocaleString('de-DE');
const percent = (factor: number) => `+${Math.round((factor - 1) * 100)} %`;

/**
 * Alpha-Prestige: Reset-Vorschau mit Kristall-Ausbeute und Bestätigung sowie der dauerhafte Skillbaum
 * mit den fünf Upgrades, die jede Wiedergeburt überstehen.
 */
export function PrestigeModal({ progress, onPrestige, onBuyUpgrade, onClose }: PrestigeModalProps) {
  const unlocked = canPrestige(progress);
  const [tab, setTab] = useState<PrestigeTab>(unlocked || progress.alphaCrystals === 0 ? 'rebirth' : 'tree');
  const [confirming, setConfirming] = useState(false);
  const [reborn, setReborn] = useState<{ level: number; crystals: number } | null>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (confirming) setConfirming(false);
      else onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirming, onClose]);

  const handlePrestige = () => {
    const level = progress.prestigeLevel + 1;
    const crystals = onPrestige();
    setConfirming(false);
    if (crystals === null) return;
    setReborn({ level, crystals });
    setTab('tree');
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/80" role="dialog" aria-modal="true" aria-labelledby="prestige-title">
      <div className="flex min-h-full items-center justify-center p-3 sm:p-4">
        <div className="w-full max-w-3xl overflow-hidden rounded-3xl border-4 border-stone-900 bg-amber-50 text-stone-900 shadow-[0_6px_0_0_#1c1917]">
          {/* Kopf */}
          <div className="bg-gradient-to-br from-indigo-950 via-violet-800 to-fuchsia-700 p-4 text-white sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 id="prestige-title" className="text-2xl font-black sm:text-3xl">
                  🐺 Alpha-Prestige
                </h2>
                <p className="text-sm font-semibold text-violet-100">
                  Werde wiedergeboren, sammle Alpha-Kristalle und mach dein Rudel dauerhaft stärker.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Schließen"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border-4 border-stone-900 bg-white text-lg font-black text-stone-900 shadow-[0_3px_0_0_#1c1917] active:translate-y-0.5 active:shadow-none"
              >
                ✕
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm font-black">
              <span className="flex items-center gap-1 rounded-xl border-2 border-white/40 bg-white/15 px-3 py-1">
                {progress.prestigeLevel > 0 ? <PrestigeBadge level={progress.prestigeLevel} /> : '☆'} Prestige {progress.prestigeLevel}
              </span>
              <span className="rounded-xl border-2 border-white/40 bg-white/15 px-3 py-1 tabular-nums">
                💎 {number(progress.alphaCrystals)} Alpha-Kristalle
              </span>
              <span className="rounded-xl border-2 border-white/40 bg-white/15 px-3 py-1">
                Level-Cap {dogLevelCapFor(progress.prestigeLevel)}
              </span>
            </div>
          </div>

          {/* Reiter */}
          <div className="flex gap-2 border-b-4 border-stone-900 bg-white px-3 pt-3 sm:px-5" role="tablist">
            {(
              [
                ['rebirth', '🔄 Wiedergeburt'],
                ['tree', '🌳 Skillbaum'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => {
                  setTab(id);
                  setConfirming(false);
                }}
                className={`-mb-1 rounded-t-xl border-4 border-b-0 border-stone-900 px-3 py-1.5 text-sm font-black sm:text-base ${
                  tab === id ? 'bg-amber-50' : 'bg-stone-200 text-stone-600 hover:bg-stone-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="p-3 sm:p-5">
            {reborn && (
              <div className="mb-4 rounded-2xl border-4 border-stone-900 bg-gradient-to-r from-violet-300 to-fuchsia-300 p-3 text-center shadow-[0_4px_0_0_#1c1917]">
                <div className="text-xl font-black">✨ Willkommen in Prestige {reborn.level}!</div>
                <div className="text-sm font-bold">
                  +{number(reborn.crystals)} Alpha-Kristalle. Gib sie im Skillbaum aus, dann geht es zurück nach Welt 1.
                </div>
              </div>
            )}
            {tab === 'rebirth' ? (
              <RebirthPanel
                progress={progress}
                unlocked={unlocked}
                confirming={confirming}
                onAsk={() => setConfirming(true)}
                onCancel={() => setConfirming(false)}
                onConfirm={handlePrestige}
              />
            ) : (
              <SkillTree progress={progress} onBuyUpgrade={onBuyUpgrade} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Wiedergeburt

interface RebirthPanelProps {
  progress: Progress;
  unlocked: boolean;
  confirming: boolean;
  onAsk: () => void;
  onCancel: () => void;
  onConfirm: () => void;
}

function RebirthPanel({ progress, unlocked, confirming, onAsk, onCancel, onConfirm }: RebirthPanelProps) {
  const crystals = prestigeCrystalPreview(progress);
  const rank = kennelRank(progress);
  const finalStage = getStage(PRESTIGE.unlockStage);
  const nextLevel = progress.prestigeLevel + 1;
  const treasures = Object.keys(progress.treasures).length;
  const starStages = progress.clearedStagesStar2.length + progress.clearedStagesStar3.length;
  const boughtLevels = progress.owned.reduce((sum, id) => sum + progress.upgrades.dogs[id] - 1, 0);
  const plusLevels = progress.owned.reduce((sum, id) => sum + progress.plusLevels[id], 0);
  const rights = progress.owned.filter((id) => progress.trueForms.includes(id) || progress.trueFormRights.includes(id));
  const tags = DOG_TAG_ORDER.reduce((sum, kind) => sum + progress.dogTags[kind], 0);
  const labLevels =
    progress.upgrades.house - 1 +
    progress.upgrades.regen - 1 +
    progress.upgrades.silo +
    progress.upgrades.xpCollar +
    progress.upgrades.treasureNose +
    progress.upgrades.towerCooling;

  const alphaOpen = isAlphaDimensionOpen(progress);
  const alphaOf = (cleared: ReadonlyArray<StageId>) => cleared.filter((id) => ALPHA_STAGE_IDS.includes(id)).length;
  const earthOf = (cleared: ReadonlyArray<StageId>) => cleared.filter((id) => EARTH_STAGE_IDS.includes(id)).length;
  const earthCleared = earthOf(progress.clearedStages);

  const crystalRows: Array<[string, string, number]> = [
    [`${earthCleared} Erde-Stages auf 1★`, `× ${PRESTIGE.crystalsPerStage[1]}`, crystals.star1],
    [`${earthOf(progress.clearedStagesStar2)} Erde-Stages auf 2★`, `× ${PRESTIGE.crystalsPerStage[2]}`, crystals.star2],
    [`${earthOf(progress.clearedStagesStar3)} Erde-Stages auf 3★`, `× ${PRESTIGE.crystalsPerStage[3]}`, crystals.star3],
    ...(alphaOpen
      ? ([
          [`${alphaOf(progress.clearedStages)} Alpha-Stages auf 1★`, `× ${alphaCrystalsPerStage(1)}`, crystals.alpha1],
          [`${alphaOf(progress.clearedStagesStar2)} Alpha-Stages auf 2★`, `× ${alphaCrystalsPerStage(2)}`, crystals.alpha2],
          [`${alphaOf(progress.clearedStagesStar3)} Alpha-Stages auf 3★`, `× ${alphaCrystalsPerStage(3)}`, crystals.alpha3],
        ] as Array<[string, string, number]>)
      : []),
    [`${treasures} Welt-Schätze`, `× ${PRESTIGE.crystalsPerTreasure}`, crystals.treasures],
    [`Zwinger-Rang ${number(rank)}`, `÷ ${PRESTIGE.ranksPerCrystal}`, crystals.rank],
    ...(crystals.pharaoh > 0 ? ([['🏺 Pharao-Napf', 'Bonus', crystals.pharaoh]] as Array<[string, string, number]>) : []),
  ];

  return (
    <div className="flex flex-col gap-4">
      {!unlocked && (
        <div className="rounded-2xl border-4 border-dashed border-stone-500 bg-white p-3 text-center">
          <div className="text-lg font-black">🔒 Noch gesperrt</div>
          <div className="text-sm font-bold text-stone-600">
            Besiege Stage {finalStage.world}-{finalStage.number} „{finalStage.name}“ auf 1★, um wiedergeboren zu werden.
          </div>
          <div className="mx-auto mt-2 flex max-w-sm items-center gap-2 text-xs font-black tabular-nums">
            <span className="block h-2 flex-1 overflow-hidden rounded-full bg-stone-300">
              <span
                className="block h-full rounded-full bg-violet-500"
                style={{ width: `${(earthCleared / EARTH_STAGE_IDS.length) * 100}%` }}
              />
            </span>
            {earthCleared} / {EARTH_STAGE_IDS.length} Stages
          </div>
        </div>
      )}

      {/* Kristall-Ausbeute */}
      <section className="rounded-2xl border-4 border-stone-900 bg-white p-3 shadow-[0_4px_0_0_#1c1917]">
        <h3 className="font-black">💎 Ausbeute der Wiedergeburt</h3>
        <table className="mt-2 w-full text-sm font-bold">
          <tbody>
            {crystalRows.map(([label, factor, value]) => (
              <tr key={label} className="border-b border-stone-200">
                <td className="py-1">{label}</td>
                <td className="py-1 text-right text-stone-500">{factor}</td>
                <td className="w-20 py-1 text-right font-black tabular-nums">+{number(value)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td className="pt-2 text-base font-black" colSpan={2}>
                Alpha-Kristalle
              </td>
              <td className="pt-2 text-right text-xl font-black tabular-nums text-violet-700">💎 {number(crystals.total)}</td>
            </tr>
          </tfoot>
        </table>
      </section>

      {/* Gegenüberstellung */}
      <div className="grid gap-3 sm:grid-cols-2">
        <section className="rounded-2xl border-4 border-stone-900 bg-red-50 p-3">
          <h3 className="font-black text-red-800">↺ Wird zurückgesetzt</h3>
          <ul className="mt-1 space-y-1 text-sm font-semibold">
            <li>🗺️ Kampagne: {progress.clearedStages.length} Stages auf 1★, {starStages} auf 2★/3★ → zurück auf Stage 1-1</li>
            <li>💰 Welt-Schätze: {treasures} → 0</li>
            <li>🐕 Hunde-Level: {number(boughtLevels)} gekaufte Level → alle zurück auf Level 1</li>
            <li>🔬 Technologie-Labor: {labLevels} Stufen → Stufe 1</li>
            <li>⭐ Unverbrauchte XP: {number(progress.xp)} → 0</li>
          </ul>
        </section>
        <section className="rounded-2xl border-4 border-stone-900 bg-emerald-50 p-3">
          <h3 className="font-black text-emerald-800">✔ Bleibt erhalten</h3>
          <ul className="mt-1 space-y-1 text-sm font-semibold">
            <li>🐾 {progress.owned.length} Hunde mit {plusLevels} Bonus-Leveln</li>
            <li>
              ✨ {rights.length} True-Form-{rights.length === 1 ? 'Recht' : 'Rechte'}
              {rights.length > 0 && ` (${rights.map((id) => DOGS[id].name).join(', ')})`}, wieder aktiv ab Level 35
            </li>
            <li>🦴 {number(progress.bones)} Goldene Knochen · 🏷️ {number(tags)} Hundemarken</li>
            <li>🏆 Arena-Wertung {number(progress.arenaRating)} · 🥋 Dojo-Rekord {number(progress.dojoHighscore)}</li>
            <li>🐺 Rudel, Hütten-Aufsätze, Skins und der ganze Skillbaum</li>
            {alphaOpen && <li>🌌 Zugang zur Alpha-Dimension (Welten 7–12); ihre Stages starten neu und bringen wieder doppelte Kristalle</li>}
          </ul>
        </section>
      </div>

      {/* Nächster Durchlauf */}
      <section className="rounded-2xl border-4 border-stone-900 bg-violet-100 p-3 text-sm font-bold">
        <h3 className="flex items-center gap-1 font-black">
          Prestige {nextLevel} <PrestigeBadge level={nextLevel} />
        </h3>
        <ul className="mt-1 space-y-1">
          <li>
            📈 Level-Cap {dogLevelCapFor(progress.prestigeLevel)} → <b>{dogLevelCapFor(nextLevel)}</b>
          </li>
          <li>
            😾 Kampagnen-Gegner {percent(newGamePlusMultiplier(progress.prestigeLevel))} → <b>{percent(newGamePlusMultiplier(nextLevel))}</b> HP und Angriff
          </li>
          <li>🏅 Neues Abzeichen vor deinem Namen in Bestenliste, Arena und Rudel</li>
          {nextLevel === ALPHA_UNLOCK_PRESTIGE && (
            <li>🌌 Öffnet die Alpha-Dimension: Welten 7–12 mit neuen Gegnern, Schätzen und doppelten Alpha-Kristallen</li>
          )}
        </ul>
      </section>

      {/* Bestätigung */}
      {confirming ? (
        <div className="rounded-2xl border-4 border-red-700 bg-red-100 p-3 text-center" role="alertdialog" aria-labelledby="prestige-confirm">
          <div id="prestige-confirm" className="text-lg font-black text-red-900">
            Wirklich wiedergeboren werden?
          </div>
          <div className="text-sm font-bold text-red-900">
            Kampagne, Schätze, Hunde-Level, Labor und XP sind danach weg. Das lässt sich nicht rückgängig machen.
          </div>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={onConfirm}
              className="rounded-xl border-4 border-stone-900 bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2 font-black text-white shadow-[0_4px_0_0_#1c1917] active:translate-y-1 active:shadow-none"
            >
              🐺 Ja, für +{number(crystals.total)} 💎 wiedergeboren werden
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl border-4 border-stone-900 bg-white px-4 py-2 font-black shadow-[0_4px_0_0_#1c1917] active:translate-y-1 active:shadow-none"
            >
              Abbrechen
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={!unlocked}
          onClick={onAsk}
          className={`rounded-2xl border-4 border-stone-900 px-4 py-3 text-lg font-black shadow-[0_4px_0_0_#1c1917] ${
            unlocked
              ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white active:translate-y-1 active:shadow-none'
              : 'cursor-not-allowed bg-stone-200 text-stone-500'
          }`}
        >
          {unlocked ? `🐺 Alpha-Wiedergeburt (+${number(crystals.total)} 💎)` : `🔒 Erst Stage ${finalStage.world}-${finalStage.number} schaffen`}
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Skillbaum

function SkillTree({ progress, onBuyUpgrade }: { progress: Progress; onBuyUpgrade: (id: PrestigeUpgradeId) => void }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm font-semibold text-stone-600">
        Die fünf Alpha-Upgrades steigen bis Stufe {PRESTIGE.maxUpgradeLevel} und überstehen jede Wiedergeburt.
        Kristalle gibt es nur durch die Alpha-Wiedergeburt.
      </p>
      <ul className="grid gap-3 md:grid-cols-2">
        {PRESTIGE_UPGRADE_ORDER.map((id) => {
          const def = PRESTIGE_UPGRADES[id];
          const level = progress.prestigeUpgrades[id];
          const cost = prestigeUpgradeCost(id, level);
          const affordable = cost !== null && progress.alphaCrystals >= cost;
          return (
            <li key={id} className="flex flex-col gap-2 rounded-2xl border-4 border-stone-900 bg-white p-3 shadow-[0_4px_0_0_#1c1917]">
              <div className="flex items-start gap-2">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border-2 border-stone-900 bg-violet-200 text-2xl" aria-hidden>
                  {def.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <span className="font-black">{def.name}</span>
                    <span className="text-xs font-black tabular-nums text-violet-700">
                      Stufe {level} / {PRESTIGE.maxUpgradeLevel}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-stone-600">{def.perLevel} pro Stufe</div>
                  <div className="text-xs font-semibold text-stone-500">{def.description}</div>
                </div>
              </div>
              <div className="flex gap-0.5" aria-hidden>
                {Array.from({ length: PRESTIGE.maxUpgradeLevel }, (_, index) => (
                  <span
                    key={index}
                    className={`h-2 flex-1 rounded-sm ${index < level ? 'bg-gradient-to-b from-violet-400 to-fuchsia-600' : 'bg-stone-200'}`}
                  />
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-bold">
                  Aktuell: <b>{level > 0 ? prestigeUpgradeEffect(id, level) : 'noch keine Wirkung'}</b>
                </span>
                <button
                  type="button"
                  disabled={!affordable}
                  onClick={() => onBuyUpgrade(id)}
                  className={`rounded-xl border-2 border-stone-900 px-3 py-1 font-black ${
                    affordable ? 'bg-violet-300 hover:bg-violet-200 active:translate-y-0.5' : 'cursor-not-allowed bg-stone-200 text-stone-500'
                  }`}
                >
                  {cost === null ? '✔ Maximum' : `💎 ${number(cost)} · Stufe ${level + 1}`}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
