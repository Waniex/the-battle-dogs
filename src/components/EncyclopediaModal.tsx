import { useState, type ReactNode } from 'react';
import { EVOLUTION_LEVEL, TRUE_FORM_LEVEL } from '../game/config';
import {
  DOG_LORE_ENTRIES,
  ENEMY_LORE_ENTRIES,
  isDogLoreUnlocked,
  isEnemyLoreUnlocked,
  unclaimedLoreIds,
  type DogLoreEntry,
  type EnemyLoreEntry,
} from '../game/codex';
import type { Progress } from '../game/progress';
import type { DogForm, UnitKind } from '../game/types';
import { LORE_REWARD_BONES, type LoreId } from '../data/lore';
import { ModalShell } from './ModalShell';
import { UnitIcon } from './UnitIcon';

type LexiconTab = 'dogs' | 'enemies';

const FORM_LABEL: Record<DogForm, string> = {
  normal: 'Grundform',
  evolved: 'Evolution',
  true: 'True Form',
};

const FORM_CHIP: Record<DogForm, string> = {
  normal: 'bg-stone-200',
  evolved: 'bg-sky-200',
  true: 'bg-fuchsia-200',
};

interface EncyclopediaModalProps {
  progress: Progress;
  onClaim: (id: LoreId) => void;
  onClaimAll: () => void;
  onClose: () => void;
}

/** Hunde- und Gegner-Lexikon mit absurden Hintergrundgeschichten und +10 Knochen je neuem Eintrag. */
export function EncyclopediaModal({ progress, onClaim, onClaimAll, onClose }: EncyclopediaModalProps) {
  const [tab, setTab] = useState<LexiconTab>('dogs');
  const unclaimed = new Set(unclaimedLoreIds(progress));
  const dogUnlocked = DOG_LORE_ENTRIES.filter((entry) => isDogLoreUnlocked(progress, entry)).length;
  const enemyUnlocked = ENEMY_LORE_ENTRIES.filter((entry) => isEnemyLoreUnlocked(progress, entry)).length;
  const dogWaiting = DOG_LORE_ENTRIES.filter((entry) => unclaimed.has(entry.id)).length;
  const enemyWaiting = ENEMY_LORE_ENTRIES.filter((entry) => unclaimed.has(entry.id)).length;

  return (
    <ModalShell
      titleId="lexicon-title"
      title="📖 Lexikon"
      subtitle={`${dogUnlocked + enemyUnlocked} von ${DOG_LORE_ENTRIES.length + ENEMY_LORE_ENTRIES.length} Einträgen entdeckt · jeder neue Eintrag bringt 🦴 ${LORE_REWARD_BONES}`}
      onClose={onClose}
    >
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" className="flex flex-1 gap-2">
          <TabButton
            active={tab === 'dogs'}
            label={`🐕 Hunde-Rudel (${dogUnlocked}/${DOG_LORE_ENTRIES.length})`}
            badge={dogWaiting}
            onClick={() => setTab('dogs')}
          />
          <TabButton
            active={tab === 'enemies'}
            label={`🐱 Gegner-Akte (${enemyUnlocked}/${ENEMY_LORE_ENTRIES.length})`}
            badge={enemyWaiting}
            onClick={() => setTab('enemies')}
          />
        </div>
        <button
          type="button"
          disabled={unclaimed.size === 0}
          onClick={onClaimAll}
          className="rounded-xl border-4 border-stone-900 bg-gradient-to-b from-yellow-200 to-amber-400 px-3 py-1.5 text-sm font-black shadow-[0_3px_0_0_#1c1917] transition hover:from-yellow-100 active:translate-y-0.5 active:shadow-none disabled:cursor-not-allowed disabled:from-stone-200 disabled:to-stone-300 disabled:text-stone-500"
        >
          {unclaimed.size > 0
            ? `Alle Belohnungen abholen (+${(unclaimed.size * LORE_REWARD_BONES).toLocaleString('de-DE')} 🦴)`
            : 'Alle Belohnungen abgeholt'}
        </button>
      </div>

      <ul className="mt-3 grid gap-2 md:grid-cols-2">
        {tab === 'dogs'
          ? DOG_LORE_ENTRIES.map((entry) => (
              <DogCard
                key={entry.id}
                entry={entry}
                unlocked={isDogLoreUnlocked(progress, entry)}
                owned={progress.owned.includes(entry.dog)}
                waiting={unclaimed.has(entry.id)}
                onClaim={onClaim}
              />
            ))
          : ENEMY_LORE_ENTRIES.map((entry) => (
              <EnemyCard
                key={entry.id}
                entry={entry}
                unlocked={isEnemyLoreUnlocked(progress, entry)}
                waiting={unclaimed.has(entry.id)}
                onClaim={onClaim}
              />
            ))}
      </ul>
    </ModalShell>
  );
}

function TabButton({ active, label, badge, onClick }: { active: boolean; label: string; badge: number; onClick: () => void }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`relative flex-1 rounded-xl border-4 border-stone-900 px-2 py-1.5 text-xs font-black shadow-[0_3px_0_0_#1c1917] transition active:translate-y-0.5 active:shadow-none sm:text-sm ${
        active ? 'bg-orange-400' : 'bg-white hover:bg-stone-100'
      }`}
    >
      {label}
      {badge > 0 && (
        <span className="absolute -right-2 -top-2 grid h-6 min-w-6 place-items-center rounded-full border-2 border-stone-900 bg-red-500 px-1 text-[11px] text-white">
          {badge}
        </span>
      )}
    </button>
  );
}

function lockedDogHint(entry: DogLoreEntry, owned: boolean): string {
  if (!owned) return 'Dieser Hund ist noch nicht in deinem Rudel. Vielleicht wartet er in einer Kapsel?';
  if (entry.form === 'evolved') return `Wird mit Gesamtlevel ${EVOLUTION_LEVEL} freigeschaltet.`;
  return `Schalte die True Form frei (ab Gesamtlevel ${TRUE_FORM_LEVEL} mit Hundemarken).`;
}

function DogCard({
  entry,
  unlocked,
  owned,
  waiting,
  onClaim,
}: {
  entry: DogLoreEntry;
  unlocked: boolean;
  owned: boolean;
  waiting: boolean;
  onClaim: (id: LoreId) => void;
}) {
  return (
    <LoreCard
      kind={entry.dog}
      form={entry.form}
      name={unlocked ? entry.name : '???'}
      chip={<span className={`rounded border border-stone-900 px-1.5 text-[10px] font-black uppercase ${FORM_CHIP[entry.form]}`}>{FORM_LABEL[entry.form]}</span>}
      text={unlocked ? entry.text : lockedDogHint(entry, owned)}
      unlocked={unlocked}
      waiting={waiting}
      onClaim={() => onClaim(entry.id)}
    />
  );
}

function EnemyCard({
  entry,
  unlocked,
  waiting,
  onClaim,
}: {
  entry: EnemyLoreEntry;
  unlocked: boolean;
  waiting: boolean;
  onClaim: (id: LoreId) => void;
}) {
  return (
    <LoreCard
      kind={entry.enemy}
      name={unlocked ? entry.name : '???'}
      text={unlocked ? entry.text : 'Noch nie gesehen. Sobald dieser Gegner in einem Kampf auftaucht, füllt sich seine Akte.'}
      unlocked={unlocked}
      waiting={waiting}
      onClaim={() => onClaim(entry.id)}
    />
  );
}

function LoreCard({
  kind,
  form,
  name,
  chip,
  text,
  unlocked,
  waiting,
  onClaim,
}: {
  kind: UnitKind;
  form?: DogForm;
  name: string;
  chip?: ReactNode;
  text: string;
  unlocked: boolean;
  waiting: boolean;
  onClaim: () => void;
}) {
  return (
    <li
      className={`flex gap-3 rounded-xl border-2 border-stone-900 p-2 ${
        waiting ? 'bg-yellow-50 ring-4 ring-amber-300' : unlocked ? 'bg-white' : 'bg-stone-100'
      }`}
    >
      <div className={`grid h-16 w-20 shrink-0 place-items-center rounded-lg border-2 border-stone-900 ${unlocked ? 'bg-sky-100' : 'bg-stone-300'}`}>
        <UnitIcon kind={kind} form={form} className={`h-14 w-auto ${unlocked ? '' : 'opacity-50 brightness-0'}`} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1 text-sm font-black">
          {name}
          {chip}
        </div>
        <p className={`text-xs font-semibold leading-snug ${unlocked ? 'text-stone-700' : 'italic text-stone-500'}`}>{text}</p>
        {waiting && (
          <button
            type="button"
            onClick={onClaim}
            className="mt-1.5 rounded-lg border-2 border-stone-900 bg-gradient-to-b from-yellow-200 to-amber-400 px-2 py-0.5 text-xs font-black shadow-[0_2px_0_0_#1c1917] transition hover:from-yellow-100 active:translate-y-0.5 active:shadow-none"
          >
            +{LORE_REWARD_BONES} Knochen abholen
          </button>
        )}
      </div>
    </li>
  );
}
