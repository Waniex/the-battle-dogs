import { useEffect, useRef, useState } from 'react';
import { describeAbility } from '../game/combat';
import {
  ATTACHMENTS,
  ATTACHMENT_ORDER,
  DOG_ORDER,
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
  DOG_LEVEL_CAP,
  MAX_KENNEL_RANK,
  MAX_TECH_LEVEL,
  RANK_MILESTONES,
  RANK_STEP,
  SHRINE_DONATIONS,
  SHRINE_MAX_LEVEL,
  TECHS,
  TECH_ORDER,
  describeRankMilestone,
  describeTech,
  nextRankMilestone,
  rankBonuses,
  rankMilestoneIcon,
  shrineGachaBonus,
  shrineTagBonus,
  shrineXpForLevel,
  towerCoolingMultiplier,
  type TechId,
} from '../game/economy';
import {
  activeForm,
  attachmentUpgradeCost,
  FULL_LEVEL_GAIN,
  SOFT_CAP_LEVEL,
  SOFT_LEVEL_GAIN,
  dogLevelCap,
  dogStatMultiplier,
  hasTagsForTrueForm,
  hasTrueFormRight,
  isEvolutionUnlocked,
  isTrueFormLevelReached,
  isTrueFormUnlocked,
  kennelRank,
  shrineLevel,
  totalDogLevel,
  trueFormCost,
  upgradeCost,
  type Progress,
  type UpgradeKey,
} from '../game/progress';
import { HOUSE_SKINS, HOUSE_SKIN_ORDER, type HouseSkinId } from '../game/houseSkins';
import { Renderer } from '../game/Renderer';
import type { AttachmentId, DogForm, DogId, DogTagKind } from '../game/types';
import { FEATURES, unlockHint, type FeatureId } from '../game/features';
import { DeckPresetTabs, DeckSlots, KennelPicker } from './DeckEditor';
import { EnemyCodex } from './EnemyCodex';
import { BigButton } from './GameScreen';
import { UnitIcon } from './UnitIcon';

/** Bereiche des Zwinger-Menüs. */
export type UpgradeTab = 'dogs' | 'deck' | 'lab' | 'rank' | 'shrine' | 'attachments' | 'skins' | 'codex';

/** Bereiche mit Freischaltung (feature) bleiben bis dahin sichtbar, aber mit Schloss. */
const TABS: ReadonlyArray<{ id: UpgradeTab; label: string; feature?: FeatureId }> = [
  { id: 'dogs', label: '🐕 Hunde' },
  { id: 'deck', label: '🃏 Decks' },
  { id: 'lab', label: '🔬 Tech-Labor', feature: 'lab' },
  { id: 'rank', label: '🏅 Zwinger-Rang' },
  { id: 'shrine', label: '🕯️ Opferschrein', feature: 'shrine' },
  { id: 'attachments', label: '🏠 Aufsätze', feature: 'attachments' },
  { id: 'skins', label: '🎨 Hütten-Design' },
  { id: 'codex', label: '📖 Lexikon' },
];

interface UpgradeScreenProps {
  progress: Progress;
  /** Bereich, der beim Öffnen gezeigt wird. */
  initialTab?: UpgradeTab;
  onPurchase: (key: UpgradeKey) => void;
  onSetForm: (id: DogId, form: DogForm) => void;
  onUnlockTrueForm: (id: DogId) => void;
  onUpgradeAttachment: (id: AttachmentId) => void;
  onSelectAttachment: (id: AttachmentId) => void;
  onDonate: (amount: number) => void;
  /** Kauft einen Hütten-Skin (und rüstet ihn aus) oder rüstet einen gekauften aus. */
  onHouseSkin: (id: HouseSkinId) => void;
  /** Deck-Builder: Preset wechseln, umbenennen, Hund ins Deck oder auf die Bank, Reihenfolge ändern. */
  onSelectPreset: (index: number) => void;
  onRenamePreset: (index: number, name: string) => void;
  onToggleDeck: (id: DogId) => void;
  onMoveDeck: (id: DogId, direction: -1 | 1) => void;
  /** Ob ein Bereich schon freigeschaltet ist (Fortschritt oder Test-Modus). */
  isUnlocked: (id: FeatureId) => boolean;
  onReset: () => void;
  onBack: () => void;
}

const FORM_LABEL: Record<DogForm, string> = { normal: 'Normal', evolved: 'Evolution', true: 'True Form' };

function formatNumber(value: number): string {
  return Math.floor(value).toLocaleString('de-DE');
}

/** Platzhalter für einen noch gesperrten Bereich: was er bietet und wann er frei wird. */
function LockedPanel({ feature }: { feature: FeatureId }) {
  const info = FEATURES[feature];
  return (
    <section className="flex flex-col items-center gap-1 rounded-2xl border-4 border-dashed border-stone-400 bg-stone-50 p-6 text-center">
      <span className="text-4xl" aria-hidden>
        🔒
      </span>
      <h2 className="text-xl font-black">
        {info.icon} {info.name}
      </h2>
      <p className="text-sm font-semibold text-stone-600">{info.description}</p>
      <p className="rounded-lg bg-stone-900 px-3 py-1 text-sm font-black text-white">{unlockHint(feature)}</p>
    </section>
  );
}

interface DeckPanelProps {
  progress: Progress;
  onSelectPreset: (index: number) => void;
  onRenamePreset: (index: number, name: string) => void;
  onToggleDeck: (id: DogId) => void;
  onMoveDeck: (id: DogId, direction: -1 | 1) => void;
}

/** Zwinger-Deck-Builder: drei speicherbare Decks mit Namen, Slots und alle eigenen Hunde. */
function DeckPanel({ progress, onSelectPreset, onRenamePreset, onToggleDeck, onMoveDeck }: DeckPanelProps) {
  const everyone = () => true;
  return (
    <>
      <section className="rounded-2xl border-4 border-stone-900 bg-white p-3 shadow-[0_5px_0_0_#1c1917]">
        <h2 className="text-lg font-black">Deck-Presets</h2>
        <p className="mb-2 text-xs font-semibold text-stone-600">
          Drei Decks für verschiedene Gegner. Das aktive Deck ziehst du in jeden Kampf; vor dem Start wechselst du es auch
          direkt im Gegner-Radar.
        </p>
        <DeckPresetTabs progress={progress} onSelect={onSelectPreset} onRename={onRenamePreset} />
        <DeckSlots progress={progress} eligible={everyone} onToggle={onToggleDeck} onMove={onMoveDeck} />
      </section>
      <section className="rounded-2xl border-4 border-stone-900 bg-white p-3 shadow-[0_5px_0_0_#1c1917]">
        <h2 className="text-lg font-black">Alle Hunde</h2>
        <p className="mb-2 text-xs font-semibold text-stone-600">Antippen nimmt einen Hund ins aktive Deck oder setzt ihn auf die Bank.</p>
        <KennelPicker progress={progress} traits={[]} eligible={everyone} onToggle={onToggleDeck} />
      </section>
    </>
  );
}

/** HP und Schaden eines Hundes auf einem Gesamtlevel. */
function describeDog(id: DogId, level: number, form: DogForm): string {
  const factor = dogStatMultiplier(level);
  const def = getDogDef(id, form);
  return `${formatNumber(def.maxHp * factor)} HP · ${formatNumber(def.damage * factor)} Schaden`;
}

/** Kauf-Knopf mit XP-Preis; zeigt MAX am Ende der Kurve. */
function CostButton({ cost, xp, onClick }: { cost: number | null; xp: number; onClick: () => void }) {
  const affordable = cost !== null && xp >= cost;
  return (
    <button
      type="button"
      disabled={!affordable}
      onClick={onClick}
      className={`shrink-0 rounded-xl border-4 border-stone-900 px-3 py-2 text-sm font-black tabular-nums shadow-[0_4px_0_0_#1c1917] transition active:translate-y-1 active:shadow-none ${
        cost === null ? 'bg-yellow-300' : affordable ? 'bg-lime-300 hover:bg-lime-200' : 'bg-stone-300 text-stone-500'
      }`}
    >
      {cost === null ? 'MAX' : `⭐ ${formatNumber(cost)}`}
    </button>
  );
}

/** Fortschrittsbalken von 0 bis 1. */
function Bar({ value, color }: { value: number; color: string }) {
  return (
    <div className="h-3 w-full overflow-hidden rounded-full border-2 border-stone-900 bg-stone-200">
      <div className="h-full" style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, backgroundColor: color }} />
    </div>
  );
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
  initialTab = 'dogs',
  onPurchase,
  onSetForm,
  onUnlockTrueForm,
  onUpgradeAttachment,
  onSelectAttachment,
  onDonate,
  onHouseSkin,
  onSelectPreset,
  onRenamePreset,
  onToggleDeck,
  onMoveDeck,
  isUnlocked,
  onReset,
  onBack,
}: UpgradeScreenProps) {
  const [tab, setTab] = useState<UpgradeTab>(initialTab);
  const tabFeature = TABS.find((entry) => entry.id === tab)?.feature;
  const lockedFeature = tabFeature !== undefined && !isUnlocked(tabFeature) ? tabFeature : null;
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-3 p-3 lg:max-w-5xl text-stone-900 sm:gap-4 sm:p-4">
      <header className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <h1 className="text-2xl font-black sm:text-3xl">Zwinger &amp; Upgrades</h1>
        <div className="flex flex-wrap gap-2">
          <div className="rounded-xl border-4 border-stone-900 bg-sky-200 px-3 py-1 text-lg font-black tabular-nums shadow-[0_4px_0_0_#1c1917]">
            🏅 Rang {kennelRank(progress)}
          </div>
          <div className="rounded-xl border-4 border-stone-900 bg-yellow-300 px-3 py-1 text-lg font-black tabular-nums shadow-[0_4px_0_0_#1c1917]">
            ⭐ {formatNumber(progress.xp)} XP
          </div>
        </div>
      </header>

      <nav className="grid grid-cols-4 gap-1.5 sm:flex sm:flex-wrap sm:gap-2" role="tablist" aria-label="Bereiche">
        {TABS.map((entry) => {
          const locked = entry.feature !== undefined && !isUnlocked(entry.feature);
          return (
            <button
              key={entry.id}
              type="button"
              role="tab"
              aria-selected={tab === entry.id}
              onClick={() => setTab(entry.id)}
              title={locked && entry.feature ? unlockHint(entry.feature) : undefined}
              className={`rounded-xl border-4 border-stone-900 px-1 py-1.5 text-xs font-black leading-tight shadow-[0_3px_0_0_#1c1917] transition active:translate-y-0.5 active:shadow-none sm:px-3 sm:text-sm ${
                tab === entry.id ? 'bg-orange-400 text-white' : locked ? 'bg-stone-200 text-stone-500' : 'bg-white hover:bg-stone-100'
              }`}
            >
              {locked ? `🔒 ${entry.label.replace(/^\S+\s/, '')}` : entry.label}
            </button>
          );
        })}
      </nav>

      {lockedFeature ? (
        <LockedPanel feature={lockedFeature} />
      ) : (
        <>
          {tab === 'dogs' && (
            <DogPanel progress={progress} onPurchase={onPurchase} onSetForm={onSetForm} onUnlockTrueForm={onUnlockTrueForm} />
          )}
          {tab === 'deck' && (
            <DeckPanel
              progress={progress}
              onSelectPreset={onSelectPreset}
              onRenamePreset={onRenamePreset}
              onToggleDeck={onToggleDeck}
              onMoveDeck={onMoveDeck}
            />
          )}
          {tab === 'lab' && <LabPanel progress={progress} onPurchase={onPurchase} />}
          {tab === 'rank' && <RankPanel progress={progress} />}
          {tab === 'codex' && <EnemyCodex />}
          {tab === 'shrine' && <ShrinePanel progress={progress} onDonate={onDonate} />}
          {tab === 'attachments' && (
            <AttachmentPanel progress={progress} onUpgradeAttachment={onUpgradeAttachment} onSelectAttachment={onSelectAttachment} />
          )}
        </>
      )}
      {tab === 'skins' && <SkinPanel progress={progress} onHouseSkin={onHouseSkin} />}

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

// ---------------------------------------------------------------- Hütten-Design

/** Animierte Vorschau eines Hütten-Skins, gezeichnet vom Kampf-Renderer. */
function HousePreview({ skin }: { skin: HouseSkinId }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const width = 160;
    const height = 130;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const renderer = new Renderer(ctx, dpr);
    const start = performance.now();
    let frameId = 0;
    const draw = (now: number) => {
      renderer.renderHousePreview(skin, width, height, (now - start) / 1000);
      frameId = requestAnimationFrame(draw);
    };
    frameId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frameId);
  }, [skin]);
  return <canvas ref={canvasRef} className="h-[130px] w-[160px] rounded-xl bg-sky-100" aria-hidden="true" />;
}

function SkinPanel({ progress, onHouseSkin }: { progress: Progress; onHouseSkin: (id: HouseSkinId) => void }) {
  return (
    <section className="rounded-2xl border-4 border-stone-900 bg-white p-3 shadow-[0_5px_0_0_#1c1917]">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-black">Hütten-Design</h2>
        <span className="rounded-lg border-2 border-stone-900 bg-amber-200 px-2 py-0.5 text-sm font-black tabular-nums">
          🦴 {formatNumber(progress.bones)}
        </span>
      </div>
      <p className="mb-2 text-xs font-semibold text-stone-600">
        Gekaufte Designs gehören dir dauerhaft. Nur das ausgerüstete Design steht im Kampf und bringt seinen Bonus.
      </p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {HOUSE_SKIN_ORDER.map((id) => {
          const skin = HOUSE_SKINS[id];
          const owned = progress.houseSkins.includes(id);
          const equipped = progress.houseSkin === id;
          const affordable = progress.bones >= skin.cost;
          return (
            <li
              key={id}
              className={`flex flex-col items-center gap-1 rounded-xl border-4 p-2 text-center ${
                equipped ? 'border-stone-900 bg-yellow-100 shadow-[0_3px_0_0_#1c1917]' : 'border-stone-300 bg-stone-50'
              }`}
            >
              <HousePreview skin={id} />
              <div className="text-base font-black leading-tight">
                {skin.icon} {skin.name}
              </div>
              <div className="text-xs font-bold text-orange-700">{skin.bonus || 'Kein Bonus, dafür Klassiker'}</div>
              {equipped ? (
                <span className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-black text-white">✓ Ausgerüstet</span>
              ) : owned ? (
                <button
                  type="button"
                  onClick={() => onHouseSkin(id)}
                  className="rounded-xl border-4 border-stone-900 bg-sky-300 px-3 py-1 text-sm font-black shadow-[0_3px_0_0_#1c1917] transition hover:bg-sky-200 active:translate-y-0.5 active:shadow-none"
                >
                  Ausrüsten
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!affordable}
                  onClick={() => onHouseSkin(id)}
                  className={`rounded-xl border-4 border-stone-900 px-3 py-1 text-sm font-black tabular-nums shadow-[0_3px_0_0_#1c1917] transition active:translate-y-0.5 active:shadow-none ${
                    affordable ? 'bg-lime-300 hover:bg-lime-200' : 'bg-stone-300 text-stone-500'
                  }`}
                >
                  Kaufen · 🦴 {formatNumber(skin.cost)}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------- Hunde

function DogPanel({
  progress,
  onPurchase,
  onSetForm,
  onUnlockTrueForm,
}: {
  progress: Progress;
  onPurchase: (key: UpgradeKey) => void;
  onSetForm: (id: DogId, form: DogForm) => void;
  onUnlockTrueForm: (id: DogId) => void;
}) {
  const levelCap = dogLevelCap(progress);
  return (
    <>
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
          Hunde steigen bis Gesamtlevel {levelCap}
          {progress.prestigeLevel > 0 && ` (Prestige ${progress.prestigeLevel}: +${levelCap - DOG_LEVEL_CAP})`}: Level 1–10 sind günstig, 11–20 moderat, ab 21 wird jedes Level
          22 % teurer. Bonus-Level aus Duplikaten zählen mit und sparen die günstigen Stufen. Bis Level {SOFT_CAP_LEVEL}{' '}
          bringt jedes Level +{Math.round(FULL_LEVEL_GAIN * 100)} % HP und Angriff, danach nur noch +
          {Math.round(SOFT_LEVEL_GAIN * 100)} %. Den großen Sprung macht die True Form ab Gesamtlevel {TRUE_FORM_LEVEL}.
        </span>
      </section>

      <ul className="grid gap-2 lg:grid-cols-2">
        {DOG_ORDER.filter((id) => progress.owned.includes(id)).map((dog) => {
          const total = totalDogLevel(progress, dog);
          const plus = progress.plusLevels[dog];
          const cost = upgradeCost(progress, dog);
          const form = activeForm(progress, dog);
          return (
            <li key={dog} className="rounded-2xl border-4 border-stone-900 bg-white p-2 shadow-[0_4px_0_0_#1c1917]">
              <div className="flex items-center gap-3">
                <div className="flex h-14 w-16 shrink-0 items-center justify-center">
                  <UnitIcon kind={dog} form={form} className="h-14 w-auto" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-black">
                    {getDogDef(dog, form).name}{' '}
                    <span className="rounded bg-stone-900 px-1.5 py-0.5 text-xs text-white tabular-nums">
                      Level {total} / {levelCap}
                      {plus > 0 && ` (davon +${plus} Bonus)`}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-stone-600">
                    {describeDog(dog, total, form)}
                    {cost !== null && <span className="text-emerald-700"> → {describeDog(dog, total + 1, form)}</span>}
                  </div>
                  {getDogDef(dog, form).abilities.map((ability) => (
                    <div key={ability.type} className="text-xs font-bold text-orange-700">
                      ★ {describeAbility(ability)}
                    </div>
                  ))}
                </div>
                <CostButton cost={cost} xp={progress.xp} onClick={() => onPurchase(dog)} />
              </div>
              <FormPanel progress={progress} dog={dog} form={form} onSetForm={onSetForm} onUnlockTrueForm={onUnlockTrueForm} />
            </li>
          );
        })}
      </ul>
    </>
  );
}

// ---------------------------------------------------------------- Technologie-Labor

function LabPanel({ progress, onPurchase }: { progress: Progress; onPurchase: (key: UpgradeKey) => void }) {
  return (
    <section className="flex flex-col gap-2">
      <p className="rounded-2xl border-4 border-stone-900 bg-white px-3 py-2 text-sm font-semibold text-stone-700 shadow-[0_4px_0_0_#1c1917]">
        Sechs dauerhafte Technologien, jede bis Stufe {MAX_TECH_LEVEL}. Sie wirken in jedem Kampf: Kampagne, Events, Dojo und
        Arena.
      </p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {TECH_ORDER.map((id: TechId) => {
          const tech = TECHS[id];
          const level = progress.upgrades[id];
          const cost = upgradeCost(progress, id);
          return (
            <li key={id} className="flex flex-col gap-1.5 rounded-2xl border-4 border-stone-900 bg-white p-2 shadow-[0_4px_0_0_#1c1917]">
              <div className="flex items-center gap-2">
                <span className="text-3xl leading-none">{tech.icon}</span>
                <div className="min-w-0 flex-1">
                  <div className="font-black leading-tight">{tech.name}</div>
                  <div className="text-xs font-semibold text-stone-600">{tech.summary}</div>
                </div>
              </div>
              <Bar value={level / MAX_TECH_LEVEL} color="#4dabf7" />
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-bold text-stone-700">
                  <span className="rounded bg-stone-900 px-1.5 py-0.5 text-xs text-white tabular-nums">
                    Stufe {level} / {MAX_TECH_LEVEL}
                  </span>{' '}
                  {describeTech(id, level)}
                  {cost !== null && <span className="text-emerald-700"> → {describeTech(id, level + 1)}</span>}
                </div>
                <CostButton cost={cost} xp={progress.xp} onClick={() => onPurchase(id)} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------- Zwinger-Rang

function RankPanel({ progress }: { progress: Progress }) {
  const rank = kennelRank(progress);
  const next = nextRankMilestone(rank);
  const previousRank = next ? next.rank - RANK_STEP : MAX_KENNEL_RANK;
  const bonuses = rankBonuses(rank);
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 rounded-2xl border-4 border-stone-900 bg-sky-100 p-3 shadow-[0_4px_0_0_#1c1917]">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="text-xs font-black uppercase tracking-wide text-stone-500">Zwinger-Rang</div>
            <div className="text-4xl font-black tabular-nums">
              {rank} <span className="text-base text-stone-500">/ {MAX_KENNEL_RANK}</span>
            </div>
          </div>
          <div className="text-right text-sm font-bold text-stone-700">
            {next ? (
              <>
                Nächster Meilenstein bei Rang {next.rank}:
                <br />
                {rankMilestoneIcon(next.kind)} {describeRankMilestone(next)}
              </>
            ) : (
              'Alle Meilensteine erreicht!'
            )}
          </div>
        </div>
        {next && <Bar value={(rank - previousRank) / (next.rank - previousRank)} color="#339af0" />}
        <p className="text-xs font-semibold text-stone-600">
          Der Rang ist die Summe der Gesamtlevel aller eigenen Hunde. Alle 25 Ränge gibt es einen dauerhaften Bonus;
          Knochenpakete werden automatisch gutgeschrieben.
        </p>
        <div className="flex flex-wrap gap-2 text-sm font-black">
          <span className="rounded-lg border-2 border-stone-900 bg-white px-2 py-0.5">🍖 +{bonuses.startTreats} Start-Leckerlis</span>
          <span className="rounded-lg border-2 border-stone-900 bg-white px-2 py-0.5">❤️ +{Math.round(bonuses.dogHp * 100)} % Hunde-HP</span>
          <span className="rounded-lg border-2 border-stone-900 bg-white px-2 py-0.5">⚔️ +{Math.round(bonuses.dogAtk * 100)} % Angriff</span>
        </div>
      </div>
      <ol className="grid gap-1.5 sm:grid-cols-2">
        {RANK_MILESTONES.map((milestone) => {
          const reached = milestone.rank <= rank;
          const upcoming = next?.rank === milestone.rank;
          return (
            <li
              key={milestone.rank}
              className={`flex items-center gap-2 rounded-xl border-2 px-2 py-1 text-sm font-bold ${
                reached
                  ? 'border-emerald-600 bg-emerald-50'
                  : upcoming
                    ? 'border-sky-500 bg-sky-50 ring-2 ring-sky-300'
                    : 'border-stone-300 bg-white text-stone-500'
              }`}
            >
              <span className="w-16 shrink-0 font-black tabular-nums">Rang {milestone.rank}</span>
              <span className="text-lg">{rankMilestoneIcon(milestone.kind)}</span>
              <span className="min-w-0 flex-1">{describeRankMilestone(milestone)}</span>
              <span>{reached ? '✓' : '🔒'}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

// ---------------------------------------------------------------- XP-Opferschrein

function ShrinePanel({ progress, onDonate }: { progress: Progress; onDonate: (amount: number) => void }) {
  const level = shrineLevel(progress);
  const maxed = level >= SHRINE_MAX_LEVEL;
  const from = shrineXpForLevel(level);
  const to = shrineXpForLevel(level + 1);
  return (
    <section className="flex flex-col gap-3 rounded-2xl border-4 border-stone-900 bg-gradient-to-b from-violet-100 to-white p-3 shadow-[0_4px_0_0_#1c1917]">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="text-xs font-black uppercase tracking-wide text-violet-700">🕯️ XP-Opferschrein · Glücks-Altar</div>
          <div className="text-4xl font-black tabular-nums">
            Level {level} <span className="text-base text-stone-500">/ {SHRINE_MAX_LEVEL}</span>
          </div>
        </div>
        <div className="text-right text-sm font-bold text-stone-700">
          Gespendet: ⭐ {formatNumber(progress.shrineXp)}
          {!maxed && (
            <>
              <br />
              Nächstes Level bei ⭐ {formatNumber(to)}
            </>
          )}
        </div>
      </div>
      {!maxed && <Bar value={(progress.shrineXp - from) / (to - from)} color="#9775fa" />}
      <div className="flex flex-wrap gap-2 text-sm font-black">
        <span className="rounded-lg border-2 border-stone-900 bg-white px-2 py-0.5">
          🎁 +{(shrineGachaBonus(level) * 100).toLocaleString('de-DE')} % Super-/Ultra-Selten in Kapseln
        </span>
        <span className="rounded-lg border-2 border-stone-900 bg-white px-2 py-0.5">
          🏷️ +{Math.round(shrineTagBonus(level) * 100)} % Chance auf Bonus-Hundemarken
        </span>
      </div>
      <p className="text-xs font-semibold text-stone-600">
        Überschüssige XP opfern: Jedes Schrein-Level bringt +0,5 % Chance auf Super- und Ultra-Seltene im Gacha und +2 % auf
        Hundemarken-Drops. Level n braucht insgesamt 10.000 × (1 + 2 + … + n) XP.
      </p>
      <div className="grid gap-2 sm:grid-cols-3">
        {SHRINE_DONATIONS.map((amount) => {
          const possible = !maxed && progress.xp >= amount;
          return (
            <button
              key={amount}
              type="button"
              disabled={!possible}
              onClick={() => onDonate(amount)}
              className="rounded-2xl border-4 border-stone-900 bg-violet-300 px-3 py-2 font-black shadow-[0_4px_0_0_#1c1917] transition enabled:hover:bg-violet-200 enabled:active:translate-y-1 enabled:active:shadow-none disabled:bg-stone-300 disabled:text-stone-500"
            >
              <div className="text-lg tabular-nums">⭐ {formatNumber(amount)}</div>
              <div className="text-xs">{maxed ? 'Schrein voll' : 'XP opfern'}</div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- Hütten-Aufsätze

function AttachmentPanel({
  progress,
  onUpgradeAttachment,
  onSelectAttachment,
}: {
  progress: Progress;
  onUpgradeAttachment: (id: AttachmentId) => void;
  onSelectAttachment: (id: AttachmentId) => void;
}) {
  const cooling = towerCoolingMultiplier(progress.upgrades.towerCooling);
  return (
    <section className="flex flex-col gap-2">
      <ul className="grid gap-2 sm:grid-cols-2">
        {ATTACHMENT_ORDER.map((id) => {
          const attachment = ATTACHMENTS[id];
          const level = progress.attachmentLevels[id];
          const cost = attachmentUpgradeCost(id, level);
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
                  <div className="text-xs font-semibold text-stone-600">
                    {attachment.summary} · lädt {(attachment.chargeSeconds * cooling).toLocaleString('de-DE', { maximumFractionDigits: 1 })} s
                  </div>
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
                <CostButton cost={cost} xp={progress.xp} onClick={() => onUpgradeAttachment(id)} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------- Formen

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
  // Nach einer Alpha-Wiedergeburt kehrt eine schon einmal freigeschaltete True Form ab Level 35 ohne Marken zurück.
  const trueRight = hasTrueFormRight(progress, dog);
  const options: DogForm[] = ['normal', ...(evolutionOpen ? (['evolved'] as const) : []), ...(trueOpen ? (['true'] as const) : [])];
  const cost = trueFormCost(dog);
  const canUnlock = trueLevelReached && !trueOpen && hasTagsForTrueForm(progress, dog);

  return (
    <div className="mt-2 flex flex-col gap-1.5 text-xs font-bold">
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 px-2 py-1.5">
        <UnitIcon kind={dog} form="evolved" className="h-9 w-auto" />
        <div className="min-w-0 flex-1 basis-40">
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
        <div className="min-w-0 flex-1 basis-40">
          <div className="font-black">True Form: {TRUE_FORMS[dog].name}</div>
          <div className="text-stone-600">{TRUE_FORMS[dog].summary} · +25 % HP und Schaden</div>
          {!trueOpen && !trueRight && <TagCost cost={cost} owned={progress.dogTags} />}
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
          <span
            className="flex min-w-36 flex-col gap-1 rounded-lg border-2 border-dashed border-stone-500 px-2 py-1 text-stone-500"
            title={
              trueRight
                ? `Recht aus einem früheren Durchlauf: Ab Gesamtlevel ${TRUE_FORM_LEVEL} ist die True Form ohne Marken wieder da`
                : `Die True Form braucht Gesamtlevel ${TRUE_FORM_LEVEL} und die Hundemarken`
            }
          >
            <span>{trueRight ? `🐺 Alpha-Recht: ab Lvl ${TRUE_FORM_LEVEL} wieder aktiv` : `🔒 Benötigt Lvl ${TRUE_FORM_LEVEL} + Hundemarken`}</span>
            <span className="flex items-center gap-1.5 tabular-nums">
              <span className="block h-1.5 flex-1 overflow-hidden rounded-full bg-stone-300">
                <span
                  className="block h-full rounded-full bg-fuchsia-400"
                  style={{ width: `${Math.min(100, (totalDogLevel(progress, dog) / TRUE_FORM_LEVEL) * 100)}%` }}
                />
              </span>
              {totalDogLevel(progress, dog)} / {TRUE_FORM_LEVEL}
            </span>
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
