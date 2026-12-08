import { describeAbility } from '../game/combat';
import {
  ATTACHMENTS,
  ATTACHMENT_ORDER,
  BOWL_LEVELS,
  DOG_BASE_HP,
  DOG_TAG_INFO,
  DOG_TAG_ORDER,
  EVOLUTIONS,
  EVOLUTION_LEVEL,
  MAX_ATTACHMENT_LEVEL,
  TRUE_FORMS,
  TRUE_FORM_LEVEL,
  describeAttachment,
  getDogDef,
} from '../game/config';
import {
  MAX_UPGRADE_LEVEL,
  UPGRADE_ORDER,
  activeForm,
  attachmentUpgradeCost,
  getUpgradeLevel,
  hasTagsForTrueForm,
  isEvolutionUnlocked,
  isTrueFormLevelReached,
  isTrueFormUnlocked,
  totalDogLevel,
  trueFormCost,
  upgradeCost,
  upgradeMultiplier,
  type Progress,
  type UpgradeKey,
} from '../game/progress';
import type { AttachmentId, DogForm, DogId, DogTagKind } from '../game/types';
import { BigButton } from './GameScreen';
import { UnitIcon } from './UnitIcon';

interface UpgradeScreenProps {
  progress: Progress;
  onPurchase: (key: UpgradeKey) => void;
  onSetForm: (id: DogId, form: DogForm) => void;
  onUnlockTrueForm: (id: DogId) => void;
  onUpgradeAttachment: (id: AttachmentId) => void;
  onSelectAttachment: (id: AttachmentId) => void;
  onReset: () => void;
  onBack: () => void;
}

const FORM_LABEL: Record<DogForm, string> = { normal: 'Normal', evolved: 'Evolution', true: 'True Form' };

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

/** Hundemarken als kleine farbige Abzeichen, z. B. „5× Bronze". */
function TagCost({ cost, owned }: { cost: Partial<Record<DogTagKind, number>>; owned: Record<DogTagKind, number> }) {
  return (
    <span className="flex flex-wrap gap-1">
      {DOG_TAG_ORDER.filter((kind) => (cost[kind] ?? 0) > 0).map((kind) => {
        const needed = cost[kind] ?? 0;
        const enough = owned[kind] >= needed;
        return (
          <span
            key={kind}
            className={`rounded border-2 px-1 tabular-nums ${enough ? 'bg-white' : 'bg-red-50 text-red-700'}`}
            style={{ borderColor: DOG_TAG_INFO[kind].color }}
          >
            🏷️ {needed}× {DOG_TAG_INFO[kind].name.replace('-Marke', '')} ({owned[kind]})
          </span>
        );
      })}
    </span>
  );
}

export function UpgradeScreen({
  progress,
  onPurchase,
  onSetForm,
  onUnlockTrueForm,
  onUpgradeAttachment,
  onSelectAttachment,
  onReset,
  onBack,
}: UpgradeScreenProps) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-4 p-4 text-stone-900">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-black">Zwinger &amp; Upgrades</h1>
        <div className="rounded-xl border-4 border-stone-900 bg-yellow-300 px-4 py-1 text-xl font-black tabular-nums shadow-[0_4px_0_0_#1c1917]">
          ⭐ {progress.xp} XP
        </div>
      </header>

      {/* Hundemarken-Inventar */}
      <section className="flex flex-wrap items-center gap-2 rounded-2xl border-4 border-stone-900 bg-white px-3 py-2 shadow-[0_4px_0_0_#1c1917]">
        <span className="text-sm font-black">Hundemarken:</span>
        {DOG_TAG_ORDER.map((kind) => (
          <span
            key={kind}
            className="rounded-lg border-2 px-2 py-0.5 text-sm font-black tabular-nums"
            style={{ borderColor: DOG_TAG_INFO[kind].color, color: DOG_TAG_INFO[kind].color }}
          >
            🏷️ {progress.dogTags[kind]} {DOG_TAG_INFO[kind].name.replace('-Marke', '')}
          </span>
        ))}
        <span className="w-full text-xs font-semibold text-stone-600">
          Für die True Form ab Gesamtlevel {TRUE_FORM_LEVEL}. Hundemarken gibt es bei den Marken-Prüfungen im
          Event-Kalender.
        </span>
      </section>

      {/* Hütten-Aufsätze */}
      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-black">Hütten-Aufsätze</h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {ATTACHMENT_ORDER.map((id) => {
            const attachment = ATTACHMENTS[id];
            const level = progress.attachmentLevels[id];
            const cost = attachmentUpgradeCost(id, level);
            const affordable = cost !== null && progress.xp >= cost;
            const selected = progress.selectedAttachment === id;
            return (
              <li
                key={id}
                className={`flex flex-col gap-1 rounded-2xl border-4 border-stone-900 p-2 shadow-[0_4px_0_0_#1c1917] ${
                  selected ? 'bg-yellow-100' : 'bg-white'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-3xl leading-none">{attachment.icon}</span>
                  <div className="min-w-0 flex-1">
                    <div className="font-black leading-tight">
                      {attachment.name}{' '}
                      <span className="rounded bg-stone-900 px-1.5 py-0.5 text-xs text-white">
                        Level {level} / {MAX_ATTACHMENT_LEVEL}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-stone-600">{attachment.summary}</div>
                  </div>
                </div>
                <div className="text-sm font-semibold text-stone-700">
                  {describeAttachment(id, level)}
                  {cost !== null && <span className="text-emerald-700"> → {describeAttachment(id, level + 1)}</span>}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={selected}
                    onClick={() => onSelectAttachment(id)}
                    className={`rounded-lg border-2 border-stone-900 px-2 py-1 text-xs font-black ${
                      selected ? 'bg-stone-900 text-white' : 'bg-white hover:bg-stone-100'
                    }`}
                  >
                    {selected ? '✓ Ausgerüstet' : 'Ausrüsten'}
                  </button>
                  <button
                    type="button"
                    disabled={!affordable}
                    onClick={() => onUpgradeAttachment(id)}
                    className={`rounded-xl border-4 border-stone-900 px-3 py-1 text-sm font-black tabular-nums shadow-[0_3px_0_0_#1c1917] transition active:translate-y-0.5 active:shadow-none ${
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
              </li>
            );
          })}
        </ul>
      </section>

      <h2 className="text-xl font-black">Hunde &amp; Hütte</h2>
      <ul className="flex flex-col gap-2">
        {UPGRADE_ORDER.filter((key) => !isDog(key) || progress.owned.includes(key)).map((key) => {
          const level = getUpgradeLevel(progress.upgrades, key);
          const cost = upgradeCost(key, level);
          const affordable = cost !== null && progress.xp >= cost;
          const dog = isDog(key) ? key : null;
          // Bonus-Level aus Duplikaten zählen für die Werte mit.
          const plus = dog ? progress.plusLevels[dog] : 0;
          const form: DogForm = dog ? activeForm(progress, dog) : 'normal';
          return (
            <li
              key={key}
              className="rounded-2xl border-4 border-stone-900 bg-white p-2 shadow-[0_4px_0_0_#1c1917]"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-14 w-16 shrink-0 items-center justify-center">
                  {dog ? (
                    <UnitIcon kind={dog} form={form} className="h-14 w-auto" />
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

              {dog && (
                <FormPanel
                  progress={progress}
                  dog={dog}
                  form={form}
                  onSetForm={onSetForm}
                  onUnlockTrueForm={onUnlockTrueForm}
                />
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

interface FormPanelProps {
  progress: Progress;
  dog: DogId;
  form: DogForm;
  onSetForm: (id: DogId, form: DogForm) => void;
  onUnlockTrueForm: (id: DogId) => void;
}

/** Evolution und True Form: Vorschau, Freischaltung und Formwechsel zwischen allen freien Stufen. */
function FormPanel({ progress, dog, form, onSetForm, onUnlockTrueForm }: FormPanelProps) {
  const evolutionOpen = isEvolutionUnlocked(progress, dog);
  const trueOpen = isTrueFormUnlocked(progress, dog);
  const trueLevelReached = isTrueFormLevelReached(progress, dog);
  const options: DogForm[] = ['normal', ...(evolutionOpen ? (['evolved'] as const) : []), ...(trueOpen ? (['true'] as const) : [])];
  const cost = trueFormCost(dog);
  const canUnlock = trueLevelReached && !trueOpen && hasTagsForTrueForm(progress, dog);

  return (
    <div className="mt-2 flex flex-col gap-1.5 text-xs font-bold">
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 px-2 py-1.5">
        <UnitIcon kind={dog} form="evolved" className="h-9 w-auto" />
        <div className="min-w-0 flex-1">
          <div className="font-black">Evolution: {EVOLUTIONS[dog].name}</div>
          <div className="text-stone-600">{EVOLUTIONS[dog].summary}</div>
        </div>
        {!evolutionOpen && (
          <span className="rounded-lg border-2 border-dashed border-stone-500 px-2 py-1 text-stone-500">
            🔒 ab Gesamtlevel {EVOLUTION_LEVEL}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-gradient-to-r from-violet-100 to-fuchsia-50 px-2 py-1.5">
        <UnitIcon kind={dog} form="true" className="h-9 w-auto" />
        <div className="min-w-0 flex-1">
          <div className="font-black">True Form: {TRUE_FORMS[dog].name}</div>
          <div className="text-stone-600">{TRUE_FORMS[dog].summary} · +25 % HP und Schaden</div>
          {!trueOpen && <TagCost cost={cost} owned={progress.dogTags} />}
        </div>
        {trueOpen ? null : trueLevelReached ? (
          <button
            type="button"
            disabled={!canUnlock}
            onClick={() => onUnlockTrueForm(dog)}
            className={`rounded-lg border-2 border-stone-900 px-2 py-1 font-black ${
              canUnlock ? 'bg-fuchsia-300 hover:bg-fuchsia-200' : 'bg-stone-200 text-stone-500'
            }`}
          >
            {canUnlock ? '✨ Freischalten' : 'Marken fehlen'}
          </button>
        ) : (
          <span className="rounded-lg border-2 border-dashed border-stone-500 px-2 py-1 text-stone-500">
            🔒 ab Gesamtlevel {TRUE_FORM_LEVEL} (jetzt {totalDogLevel(progress, dog)})
          </span>
        )}
      </div>

      {options.length > 1 && (
        <div className="flex items-center gap-2">
          <span className="text-stone-600">Form im Kampf:</span>
          <div className="flex overflow-hidden rounded-lg border-2 border-stone-900">
            {options.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => onSetForm(dog, option)}
                className={`px-2 py-1 font-black ${form === option ? 'bg-stone-900 text-white' : 'bg-white hover:bg-stone-100'}`}
              >
                {FORM_LABEL[option]}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
