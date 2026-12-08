import type { ReactNode } from 'react';
import { TRAIT_INFO } from '../game/combat';
import { ATTACHMENTS, ATTACHMENT_ORDER, DECK_SIZE, ENEMIES, describeAttachment, getDogDef } from '../game/config';
import { bestCounterWeight, counterHints, deckCoverage, suggestDeck, uncoveredTraits } from '../game/deck';
import { towerCoolingMultiplier } from '../game/economy';
import { activeForm, activeForms, totalDogLevel, type Progress } from '../game/progress';
import type { StageTheme } from '../data/stages';
import type { AttachmentId, DogId, EnemyId, Trait } from '../game/types';
import { BigButton } from './GameScreen';
import { UnitIcon } from './UnitIcon';

interface PrepScreenProps {
  progress: Progress;
  /** z. B. „Stage 2 · Der Postweg" oder „Hundeschul-Dojo". */
  title: string;
  subtitle: string;
  theme: StageTheme;
  /** Attribute und Gegner laut Gegner-Radar. */
  traits: Trait[];
  /** Anteil jedes Attributs an den Gegnern; gewichtet die Deck-Empfehlung. */
  importance: Partial<Record<Trait, number>>;
  enemies: EnemyId[];
  /** Belohnungs- oder Rekordzeile unter dem Titel. */
  info: string;
  startLabel: string;
  /** Ersetzt das Gegner-Radar, z. B. durch das Verteidigungs-Team in der Arena. */
  radar?: ReactNode;
  /** Booster-Auswahl unter dem Hütten-Aufsatz; fehlt = keine Booster in diesem Modus. */
  boosters?: ReactNode;
  /** Grund, warum der Kampf nicht starten darf (z. B. Saison-Regel); null = startklar. */
  blockedReason?: string | null;
  /** Hunde, die für diesen Kampf zugelassen sind; fehlt = alle. */
  eligible?: (id: DogId) => boolean;
  backLabel?: string;
  onToggle: (id: DogId) => void;
  onMove: (id: DogId, direction: -1 | 1) => void;
  onSetDeck: (deck: DogId[]) => void;
  onSelectAttachment: (id: AttachmentId) => void;
  onStart: () => void;
  onBack: () => void;
}

/** „A", „A und B", „A, B und C". */
function joinGerman(items: string[]): string {
  return items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} und ${items[items.length - 1]}`;
}

function TraitChip({ trait, dim = false, children }: { trait: Trait; dim?: boolean; children?: string }) {
  return (
    <span
      className={`rounded border border-stone-900 px-1.5 text-[10px] font-black uppercase text-stone-900 ${
        dim ? 'opacity-35' : ''
      }`}
      style={{ backgroundColor: TRAIT_INFO[trait].color }}
    >
      {TRAIT_INFO[trait].label}
      {children && <span className="normal-case"> · {children}</span>}
    </span>
  );
}

/** Kampfvorbereitung: Gegner-Radar, Konter-Abdeckung und Deck-Builder vor jedem Kampf. */
export function PrepScreen({
  progress,
  title,
  subtitle,
  theme,
  traits,
  importance,
  enemies,
  info,
  startLabel,
  radar,
  boosters,
  blockedReason = null,
  eligible = () => true,
  backLabel = 'Zur Karte',
  onToggle,
  onMove,
  onSetDeck,
  onSelectAttachment,
  onStart,
  onBack,
}: PrepScreenProps) {
  const forms = activeForms(progress);
  const coverage = deckCoverage(progress.deck, forms, traits);
  const missing = uncoveredTraits(progress.deck, forms, traits);
  const suggestion = suggestDeck(progress.owned.filter(eligible), forms, traits, importance);
  const suggestionDiffers = suggestion.join() !== progress.deck.join();
  const suggestionMissing = uncoveredTraits(suggestion, forms, traits);
  const deckCost = progress.deck.reduce((sum, id) => sum + getDogDef(id, forms[id]).cost, 0);
  const cooling = towerCoolingMultiplier(progress.upgrades.towerCooling);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-3 p-3 pb-0 text-stone-900 sm:gap-4 sm:p-4 sm:pb-0">
      <header
        className="flex flex-wrap items-end justify-between gap-2 rounded-2xl border-4 border-stone-900 px-3 pb-3 pt-4 shadow-[0_5px_0_0_#1c1917] sm:gap-3 sm:px-4 sm:pt-6 short:pt-3"
        style={{ background: `linear-gradient(${theme.skyTop}, ${theme.skyBottom} 75%, ${theme.grass} 75%)` }}
      >
        <div>
          <div className="w-fit rounded bg-stone-900 px-2 py-0.5 text-xs font-black text-white">Kampfvorbereitung</div>
          <h1 className="mt-1 text-2xl font-black leading-tight sm:text-3xl short:text-2xl">{title}</h1>
          <p className="max-w-xl text-sm font-bold text-stone-800">{subtitle}</p>
        </div>
        <div className="rounded-xl border-2 border-stone-900 bg-white/90 px-3 py-1 text-sm font-black">{info}</div>
      </header>

      {/* Gegner-Radar mit Konter-Abdeckung */}
      {radar ?? (<section className="rounded-2xl border-4 border-stone-900 bg-white p-3 shadow-[0_5px_0_0_#1c1917]">
        <h2 className="text-lg font-black">Gegner-Radar</h2>
        <div className="mt-1 flex flex-wrap items-end gap-x-3 gap-y-1">
          {enemies.map((kind) => (
            <span key={kind} title={ENEMIES[kind].name} className="flex w-16 flex-col items-center text-center leading-tight">
              <UnitIcon kind={kind} className="h-10 w-auto" />
              <span className="text-[10px] font-bold text-stone-600">{ENEMIES[kind].name}</span>
            </span>
          ))}
        </div>
        <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
          {traits.map((trait) => {
            const dogs = coverage[trait];
            const ok = trait === 'NORMAL' || dogs.length > 0;
            // Nur Statuseffekte oder Druckwellen-Immunität: hilft, besiegt das Attribut aber nicht allein.
            const weak = trait !== 'NORMAL' && dogs.length > 0 && bestCounterWeight(progress.deck, forms, trait) < 2;
            return (
              <li
                key={trait}
                className={`flex flex-wrap items-center gap-1.5 rounded-lg border-2 px-2 py-1 text-xs font-bold ${
                  weak ? 'border-amber-500 bg-amber-50' : ok ? 'border-emerald-600 bg-emerald-50' : 'border-red-500 bg-red-50'
                }`}
              >
                <TraitChip trait={trait} />
                {dogs.length > 0 ? (
                  <span>
                    {weak ? '◐' : '✓'} {dogs.map((id) => getDogDef(id, forms[id]).name).join(', ')}
                    {weak && <span className="text-amber-700"> · nur Unterstützung</span>}
                  </span>
                ) : trait === 'NORMAL' ? (
                  <span className="text-stone-600">✓ jeder Hund hilft</span>
                ) : (
                  <span className="text-red-700">⚠ kein Konter im Deck</span>
                )}
              </li>
            );
          })}
        </ul>
      </section>)}

      {/* Deck */}
      <section className="rounded-2xl border-4 border-stone-900 bg-white p-3 shadow-[0_5px_0_0_#1c1917]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-black">
            Dein Deck{' '}
            <span className="text-sm font-bold text-stone-600">
              · {progress.deck.length} / {DECK_SIZE} · zusammen 🦴 {deckCost}
            </span>
          </h2>
          {suggestionDiffers && suggestion.length > 0 && (
            <button
              type="button"
              onClick={() => onSetDeck(suggestion)}
              className="rounded-xl border-2 border-stone-900 bg-sky-200 px-3 py-1 text-xs font-black shadow-[0_3px_0_0_#1c1917] transition hover:bg-sky-100 active:translate-y-0.5 active:shadow-none"
              title={suggestion.map((id) => getDogDef(id, forms[id]).name).join(', ')}
            >
              💡 Empfohlenes Deck übernehmen
            </button>
          )}
        </div>
        {missing.length > 0 && (
          <p className="mt-1 text-xs font-bold text-red-700">
            Gegen {joinGerman(missing.map((trait) => TRAIT_INFO[trait].label))} hat dein Deck keinen Konter.
            {suggestionMissing.length < missing.length
              ? ' Die Empfehlung schließt diese Lücke.'
              : ' Unter deinen Hunden ist auch keiner dafür; Kapseln oder Stages bringen neue.'}
          </p>
        )}
        <ol className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-5 sm:gap-2">
          {Array.from({ length: DECK_SIZE }, (_, index) => {
            const id = progress.deck[index];
            if (!id) {
              return (
                <li
                  key={`empty-${index}`}
                  className="flex min-h-28 items-center justify-center rounded-xl border-2 border-dashed border-stone-400 text-xs font-bold text-stone-400"
                >
                  Slot {index + 1} frei
                </li>
              );
            }
            const form = activeForm(progress, id);
            const def = getDogDef(id, form);
            return (
              <li
                key={id}
                className={`relative flex flex-col items-center rounded-xl border-2 px-1 pb-1.5 pt-1 ${
                  eligible(id) ? 'border-stone-900 bg-lime-100' : 'border-red-500 bg-red-100'
                }`}
              >
                <span className="absolute left-1 top-1 rounded bg-stone-900 px-1.5 text-[10px] font-black text-white">
                  {index + 1}
                </span>
                <UnitIcon kind={id} form={form} className="h-12 w-auto" />
                <span className="text-center text-xs font-black leading-tight">{def.name}</span>
                <span className="text-[10px] font-bold text-stone-600">
                  Lv {totalDogLevel(progress, id)} · 🦴 {def.cost}
                </span>
                <div className="mt-1 flex gap-1">
                  <SlotButton label="Nach vorn" disabled={index === 0} onClick={() => onMove(id, -1)}>
                    ◀
                  </SlotButton>
                  <SlotButton
                    label="Auf die Bank"
                    disabled={progress.deck.length <= 1}
                    onClick={() => onToggle(id)}
                  >
                    ✕
                  </SlotButton>
                  <SlotButton
                    label="Nach hinten"
                    disabled={index === progress.deck.length - 1}
                    onClick={() => onMove(id, 1)}
                  >
                    ▶
                  </SlotButton>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Hütten-Aufsatz */}
      <section className="rounded-2xl border-4 border-stone-900 bg-white p-3 shadow-[0_5px_0_0_#1c1917]">
        <h2 className="text-lg font-black">
          Hütten-Aufsatz <span className="text-sm font-bold text-stone-600">· Taste W im Kampf</span>
        </h2>
        <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {ATTACHMENT_ORDER.map((id) => {
            const attachment = ATTACHMENTS[id];
            const level = progress.attachmentLevels[id];
            const selected = progress.selectedAttachment === id;
            return (
              <li key={id}>
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onSelectAttachment(id)}
                  className={`flex h-full w-full flex-col gap-0.5 rounded-xl border-2 p-2 text-left transition ${
                    selected
                      ? 'border-stone-900 bg-yellow-200 shadow-[0_3px_0_0_#1c1917]'
                      : 'border-stone-400 bg-stone-50 hover:bg-white'
                  }`}
                >
                  <span className="flex items-center gap-1.5 text-sm font-black leading-tight">
                    <span className="text-xl">{attachment.icon}</span>
                    {attachment.name}
                  </span>
                  <span className="text-[11px] font-bold text-stone-600">
                    Level {level} · lädt {(attachment.chargeSeconds * cooling).toLocaleString('de-DE', { maximumFractionDigits: 1 })} s
                  </span>
                  <span className="text-[11px] font-semibold text-stone-700">{describeAttachment(id, level)}</span>
                  {selected && <span className="text-[11px] font-black text-amber-700">✓ ausgerüstet</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {boosters}

      {/* Alle eigenen Hunde */}
      <section className="rounded-2xl border-4 border-stone-900 bg-white p-3 shadow-[0_5px_0_0_#1c1917]">
        <h2 className="text-lg font-black">Zwinger</h2>
        <p className="mb-2 text-xs font-semibold text-stone-600">
          Antippen nimmt einen Hund ins Deck oder setzt ihn auf die Bank. Kräftige Abzeichen kontern Gegner dieser
          Stage.
        </p>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {progress.owned.map((id) => {
            const form = activeForm(progress, id);
            const def = getDogDef(id, form);
            const inDeck = progress.deck.includes(id);
            const deckFull = progress.deck.length >= DECK_SIZE;
            const disabled = inDeck ? progress.deck.length <= 1 : deckFull;
            const hints = counterHints(def);
            const useful = hints.some((hint) => traits.includes(hint.trait));
            const allowed = eligible(id);
            return (
              <li key={id}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onToggle(id)}
                  className={`flex h-full w-full items-center gap-2 rounded-xl border-2 p-1.5 text-left transition ${
                    inDeck
                      ? 'border-stone-900 bg-lime-200 shadow-[0_3px_0_0_#1c1917]'
                      : 'border-stone-400 bg-stone-50 hover:bg-white'
                  } ${disabled && !inDeck ? 'cursor-not-allowed opacity-60' : ''} ${
                    useful && !inDeck ? 'ring-2 ring-sky-400' : ''
                  } ${allowed ? '' : 'grayscale'}`}
                >
                  <UnitIcon kind={id} form={form} className="h-12 w-auto shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-black leading-tight">
                      {def.name} <span className="font-bold text-stone-500">🦴 {def.cost}</span>
                    </span>
                    <span className="block text-xs font-semibold text-stone-600">{def.role}</span>
                    <span className="mt-0.5 flex flex-wrap gap-1">
                      {hints.length === 0 ? (
                        <span className="text-[10px] font-bold text-stone-500">Allrounder ohne Konter</span>
                      ) : (
                        hints.map((hint) => (
                          <TraitChip key={hint.trait} trait={hint.trait} dim={!traits.includes(hint.trait)}>
                            {hint.how}
                          </TraitChip>
                        ))
                      )}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-black">
                    {!allowed && <span className="block text-red-700">gesperrt</span>}
                    {inDeck ? `Slot ${progress.deck.indexOf(id) + 1}` : deckFull ? 'Deck voll' : '+ Deck'}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Aktionsleiste klebt am unteren Rand, damit Start und Zurück ohne Scrollen erreichbar sind. */}
      <div className="sticky bottom-0 z-20 -mx-3 flex flex-wrap items-center justify-between gap-2 border-t-2 border-stone-900/15 bg-amber-50/95 px-3 py-2 backdrop-blur sm:-mx-4 sm:gap-3 sm:px-4 sm:py-3 short:py-1.5">
        <BigButton variant="secondary" onClick={onBack} className="short:px-4 short:py-1.5 short:text-base">
          {backLabel}
        </BigButton>
        <div className="flex flex-col items-end gap-1">
          {blockedReason && (
            <p className="max-w-md rounded-lg border-2 border-red-500 bg-red-50 px-2 py-1 text-right text-xs font-black text-red-700">
              {blockedReason}
            </p>
          )}
          <BigButton onClick={onStart} disabled={blockedReason !== null} className="short:px-4 short:py-1.5 short:text-base">
            {startLabel}
          </BigButton>
        </div>
      </div>
    </main>
  );
}

function SlotButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="h-6 w-6 rounded-md border-2 border-stone-900 bg-white text-[10px] font-black hover:bg-stone-100 disabled:opacity-30"
    >
      {children}
    </button>
  );
}
