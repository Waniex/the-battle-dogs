import { describeAbility } from '../game/combat';
import { BOWL_LEVELS, DOG_BASE_HP, EVOLUTIONS, EVOLUTION_LEVEL, getDogDef } from '../game/config';
import {
  MAX_UPGRADE_LEVEL,
  UPGRADE_ORDER,
  activeForm,
  getUpgradeLevel,
  isEvolutionUnlocked,
  upgradeCost,
  upgradeMultiplier,
  type Progress,
  type UpgradeKey,
} from '../game/progress';
import type { DogForm, DogId } from '../game/types';
import { BigButton } from './GameScreen';
import { UnitIcon } from './UnitIcon';

interface UpgradeScreenProps {
  progress: Progress;
  onPurchase: (key: UpgradeKey) => void;
  onSetForm: (id: DogId, form: DogForm) => void;
  onReset: () => void;
  onBack: () => void;
}

function isDog(key: UpgradeKey): key is DogId {
  return key !== 'house' && key !== 'regen';
}

function title(key: UpgradeKey, form: DogForm): string {
  if (key === 'house') return 'Hundehütte';
  if (key === 'regen') return 'Leckerli-Regeneration';
  return getDogDef(key, form).name;
}

/** Beschreibt die Werte eines Upgrades auf einem bestimmten Level. */
function describe(key: UpgradeKey, level: number, form: DogForm): string {
  const factor = upgradeMultiplier(key, level);
  if (key === 'house') return `${Math.round(DOG_BASE_HP * factor)} HP`;
  if (key === 'regen') return `${(BOWL_LEVELS[0].regen * factor).toFixed(1)} Leckerlis/s auf Napf-Level 1`;
  const def = getDogDef(key, form);
  return `${Math.round(def.maxHp * factor)} HP · ${Math.round(def.damage * factor)} Schaden`;
}

export function UpgradeScreen({ progress, onPurchase, onSetForm, onReset, onBack }: UpgradeScreenProps) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-4 p-4 text-stone-900">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-black">Zwinger &amp; Upgrades</h1>
        <div className="rounded-xl border-4 border-stone-900 bg-yellow-300 px-4 py-1 text-xl font-black tabular-nums shadow-[0_4px_0_0_#1c1917]">
          ⭐ {progress.xp} XP
        </div>
      </header>

      <ul className="flex flex-col gap-2">
        {UPGRADE_ORDER.filter((key) => !isDog(key) || progress.owned.includes(key)).map((key) => {
          const level = getUpgradeLevel(progress.upgrades, key);
          const cost = upgradeCost(key, level);
          const affordable = cost !== null && progress.xp >= cost;
          const dog = isDog(key) ? key : null;
          // Bonus-Level aus Duplikaten zählen für die Werte mit.
          const plus = dog ? progress.plusLevels[dog] : 0;
          const form: DogForm = dog ? activeForm(progress, dog) : 'normal';
          const evolutionOpen = dog !== null && isEvolutionUnlocked(progress, dog);
          return (
            <li
              key={key}
              className="rounded-2xl border-4 border-stone-900 bg-white p-2 shadow-[0_4px_0_0_#1c1917]"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-14 w-16 shrink-0 items-center justify-center">
                  {dog ? (
                    <UnitIcon kind={dog} evolved={form === 'evolved'} className="h-14 w-auto" />
                  ) : (
                    <span className="text-4xl leading-none">{key === 'house' ? '🏠' : '🥣'}</span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-black">
                    {title(key, form)}{' '}
                    <span className="rounded bg-stone-900 px-1.5 py-0.5 text-xs text-white">
                      Level {level} / {MAX_UPGRADE_LEVEL}
                      {plus > 0 && ` +${plus}`}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-stone-600">
                    {describe(key, level + plus, form)}
                    {cost !== null && (
                      <span className="text-emerald-700"> → {describe(key, level + plus + 1, form)}</span>
                    )}
                  </div>
                  {dog &&
                    getDogDef(dog, form).abilities.map((ability) => (
                      <div key={ability.type} className="text-xs font-bold text-orange-700">
                        ★ {describeAbility(ability)}
                      </div>
                    ))}
                </div>
                <button
                  type="button"
                  disabled={!affordable}
                  onClick={() => onPurchase(key)}
                  className={`shrink-0 rounded-xl border-4 border-stone-900 px-3 py-2 text-sm font-black tabular-nums shadow-[0_4px_0_0_#1c1917] transition active:translate-y-1 active:shadow-none ${
                    cost === null
                      ? 'bg-yellow-300'
                      : affordable
                        ? 'bg-lime-300 hover:bg-lime-200'
                        : 'bg-stone-300 text-stone-500'
                  }`}
                >
                  {cost === null ? 'MAX' : `⭐ ${cost}`}
                </button>
              </div>

              {/* Evolution: Vorschau bis Level 10, danach freier Formwechsel */}
              {dog && (
                <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 px-2 py-1.5 text-xs font-bold">
                  <UnitIcon kind={dog} evolved className="h-9 w-auto" />
                  <div className="min-w-0 flex-1">
                    <div className="font-black">Evolution: {EVOLUTIONS[dog].name}</div>
                    <div className="text-stone-600">{EVOLUTIONS[dog].summary}</div>
                  </div>
                  {evolutionOpen ? (
                    <div className="flex overflow-hidden rounded-lg border-2 border-stone-900">
                      {(['normal', 'evolved'] as const).map((option) => (
                        <button
                          key={option}
                          type="button"
                          onClick={() => onSetForm(dog, option)}
                          className={`px-2 py-1 font-black ${
                            form === option ? 'bg-stone-900 text-white' : 'bg-white hover:bg-stone-100'
                          }`}
                        >
                          {option === 'normal' ? 'Normal' : 'Evolution'}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <span className="rounded-lg border-2 border-dashed border-stone-500 px-2 py-1 text-stone-500">
                      🔒 ab Gesamtlevel {EVOLUTION_LEVEL}
                    </span>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <BigButton onClick={onBack}>Zur Karte</BigButton>
        <button
          type="button"
          onClick={() => {
            if (window.confirm('Wirklich alles löschen: XP, Goldene Knochen, Hunde, Upgrades, geschaffte Stages und Dojo-Rekord?')) onReset();
          }}
          className="text-sm font-bold text-red-700 underline"
        >
          Fortschritt zurücksetzen
        </button>
      </div>
    </main>
  );
}
