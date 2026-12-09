import { useEffect, useState } from 'react';
import { TRAIT_INFO } from '../game/combat';
import { DECK_SIZE, getDogDef } from '../game/config';
import { counterHints } from '../game/deck';
import { DECK_PRESET_NAME_MAX, activeForm, totalDogLevel, type Progress } from '../game/progress';
import type { DogId, Trait } from '../game/types';
import { UnitIcon } from './UnitIcon';

export function TraitChip({ trait, dim = false, children }: { trait: Trait; dim?: boolean; children?: string }) {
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

interface DeckPresetTabsProps {
  progress: Progress;
  onSelect: (index: number) => void;
  /** Mit Umbenennen-Feld für das aktive Deck (Zwinger); fehlt = nur Schnellwechsel (Gegner-Radar). */
  onRename?: (index: number, name: string) => void;
}

/** Drei Tabs „Deck 1 | Deck 2 | Deck 3“ mit Namen und Mini-Porträts; ein Klick wechselt das aktive Deck. */
export function DeckPresetTabs({ progress, onSelect, onRename }: DeckPresetTabsProps) {
  const active = progress.activePresetIndex;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="grid grid-cols-3 gap-1.5" role="tablist" aria-label="Deck-Presets">
        {progress.deckPresets.map((preset, index) => {
          const selected = index === active;
          return (
            <button
              key={index}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onSelect(index)}
              title={preset.dogs.map((id) => getDogDef(id, activeForm(progress, id)).name).join(', ')}
              className={`flex min-w-0 flex-col items-start rounded-xl border-2 border-stone-900 px-2 py-1 text-left transition active:translate-y-0.5 active:shadow-none ${
                selected ? 'bg-orange-400 text-white shadow-[0_3px_0_0_#1c1917]' : 'bg-white hover:bg-stone-100'
              }`}
            >
              <span className="flex w-full items-baseline gap-1 text-xs font-black leading-tight sm:text-sm">
                <span className="shrink-0">Deck {index + 1}</span>
                <span className={`truncate text-[10px] font-bold sm:text-xs ${selected ? 'text-orange-50' : 'text-stone-500'}`}>
                  {preset.name}
                </span>
              </span>
              <span className="flex h-6 items-end gap-0.5 max-sm:hidden">
                {preset.dogs.map((id) => (
                  <UnitIcon key={id} kind={id} form={activeForm(progress, id)} className="h-6 w-auto" />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      {onRename && <PresetNameField key={active} name={progress.deckPresets[active].name} onRename={(name) => onRename(active, name)} />}
    </div>
  );
}

/** Namensfeld des aktiven Decks; gespeichert wird beim Verlassen des Felds oder mit Enter. */
function PresetNameField({ name, onRename }: { name: string; onRename: (name: string) => void }) {
  const [value, setValue] = useState(name);
  useEffect(() => setValue(name), [name]);
  const commit = () => {
    if (value.trim() !== name) onRename(value);
    else setValue(name);
  };
  return (
    <label className="flex items-center gap-2 text-xs font-black">
      <span className="shrink-0">✏️ Name</span>
      <input
        type="text"
        value={value}
        maxLength={DECK_PRESET_NAME_MAX}
        onChange={(event) => setValue(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
          if (event.key === 'Escape') {
            setValue(name);
            event.currentTarget.blur();
          }
        }}
        className="w-full max-w-xs rounded-lg border-2 border-stone-900 bg-white px-2 py-1 text-sm font-bold"
      />
    </label>
  );
}

interface DeckSlotsProps {
  progress: Progress;
  eligible: (id: DogId) => boolean;
  onToggle: (id: DogId) => void;
  onMove: (id: DogId, direction: -1 | 1) => void;
}

/** Die fünf Deck-Slots mit Reihenfolge-Pfeilen und „Auf die Bank“. */
export function DeckSlots({ progress, eligible, onToggle, onMove }: DeckSlotsProps) {
  return (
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
              <SlotButton label="Auf die Bank" disabled={progress.deck.length <= 1} onClick={() => onToggle(id)}>
                ✕
              </SlotButton>
              <SlotButton label="Nach hinten" disabled={index === progress.deck.length - 1} onClick={() => onMove(id, 1)}>
                ▶
              </SlotButton>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

interface KennelPickerProps {
  progress: Progress;
  /** Attribute der Gegner; passende Konter werden hervorgehoben. Leer = keine Hervorhebung. */
  traits: ReadonlyArray<Trait>;
  eligible: (id: DogId) => boolean;
  onToggle: (id: DogId) => void;
}

/** Alle eigenen Hunde: Antippen nimmt einen Hund ins Deck oder setzt ihn auf die Bank. */
export function KennelPicker({ progress, traits, eligible, onToggle }: KennelPickerProps) {
  return (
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
                inDeck ? 'border-stone-900 bg-lime-200 shadow-[0_3px_0_0_#1c1917]' : 'border-stone-400 bg-stone-50 hover:bg-white'
              } ${disabled && !inDeck ? 'cursor-not-allowed opacity-60' : ''} ${useful && !inDeck ? 'ring-2 ring-sky-400' : ''} ${
                allowed ? '' : 'grayscale'
              }`}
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
                      <TraitChip key={hint.trait} trait={hint.trait} dim={traits.length > 0 && !traits.includes(hint.trait)}>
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
