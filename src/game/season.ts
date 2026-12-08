import { DOGS, getDogDef } from './config';
import { isoWeek } from '../data/events';
import type { WorldBonuses } from '../data/stages';
import type { DogForm, DogId, DogTagKind } from './types';

/**
 * Wöchentliche Dojo-Saisons: Saison-ID nach ISO-Kalenderwoche, Countdown bis Sonntag 23:59,
 * die wöchentliche Sonderregel und die Platzierungs-Belohnungen. Reine Logik ohne DOM.
 */

/** ISO-Jahr einer Woche: Es gehört das Jahr, in dem der Donnerstag dieser Woche liegt. */
export function isoWeekYear(date: Date): number {
  const thursday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  thursday.setDate(thursday.getDate() + 3 - ((thursday.getDay() + 6) % 7));
  return thursday.getFullYear();
}

/** Saison-ID der Woche, z. B. „2026-W50". Entspricht to_char(now(), 'IYYY-"W"IW') in Postgres. */
export function seasonId(date: Date): string {
  return `${isoWeekYear(date)}-W${String(isoWeek(date)).padStart(2, '0')}`;
}

/** Saison-ID der Vorwoche. */
export function previousSeasonId(date: Date): string {
  const lastWeek = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 7, 12);
  return seasonId(lastWeek);
}

export function isSeasonId(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-W\d{2}$/.test(value);
}

/** Saisonende: Sonntag derselben Woche um 23:59:59 Ortszeit. */
export function seasonEndsAt(date: Date): Date {
  const daysToSunday = (7 - date.getDay()) % 7;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + daysToSunday, 23, 59, 59, 999);
}

/** Restzeit als „3 T 04:12:09" bzw. „04:12:09" am letzten Tag. */
export function formatCountdown(milliseconds: number): string {
  const total = Math.max(0, Math.floor(milliseconds / 1000));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const clock = [hours, minutes, seconds].map((part) => String(part).padStart(2, '0')).join(':');
  return days > 0 ? `${days} T ${clock}` : clock;
}

// ---------------------------------------------------------------- Wöchentliche Sonderregel

export type SeasonRuleId = 'A' | 'B' | 'C';

/** Höchstpreis eines Hundes unter der Leichtgewicht-Regel. */
export const LIGHTWEIGHT_MAX_COST = 450;

export interface SeasonRule {
  id: SeasonRuleId;
  name: string;
  description: string;
  icon: string;
}

export const SEASON_RULES: Record<SeasonRuleId, SeasonRule> = {
  A: {
    id: 'A',
    name: 'Basis & Selten',
    description: 'Nur Basis- und Seltene Hunde sind erlaubt.',
    icon: '🐕',
  },
  B: {
    id: 'B',
    name: 'Leichtgewicht',
    description: `Nur Hunde, die höchstens ${LIGHTWEIGHT_MAX_COST} Leckerlis kosten.`,
    icon: '🪶',
  },
  C: {
    id: 'C',
    name: 'Turbo-Fütterung',
    description: 'Alle Hunde erlaubt, die Leckerli-Regeneration ist verdoppelt.',
    icon: '⚡',
  },
};

const RULE_ROTATION: ReadonlyArray<SeasonRuleId> = ['A', 'B', 'C'];

/** Regel der Woche, rotierend nach ISO-Wochennummer. */
export function seasonRule(date: Date): SeasonRule {
  return SEASON_RULES[RULE_ROTATION[isoWeek(date) % RULE_ROTATION.length]];
}

/** Darf der Hund in dieser Form unter der Regel antreten? */
export function isDogAllowed(rule: SeasonRule, id: DogId, form: DogForm): boolean {
  if (rule.id === 'A') return DOGS[id].rarity === 'starter' || DOGS[id].rarity === 'rare';
  if (rule.id === 'B') return getDogDef(id, form).cost <= LIGHTWEIGHT_MAX_COST;
  return true;
}

/** Warum das Deck nicht antreten darf, oder null, wenn es passt. */
export function seasonDeckError(
  rule: SeasonRule,
  deck: ReadonlyArray<DogId>,
  forms: Record<DogId, DogForm>,
): string | null {
  const blocked = deck.filter((id) => !isDogAllowed(rule, id, forms[id]));
  if (blocked.length === 0) return null;
  const names = blocked.map((id) => getDogDef(id, forms[id]).name).join(', ');
  return `Regel „${rule.name}": ${names} ${blocked.length === 1 ? 'darf' : 'dürfen'} diese Woche nicht mitkämpfen.`;
}

/** Kampf-Boni im Saison-Dojo: Turbo-Fütterung verdoppelt die Regeneration. */
export function seasonBonuses(rule: SeasonRule, bonuses: WorldBonuses): WorldBonuses {
  return rule.id === 'C' ? { ...bonuses, regen: bonuses.regen * 2 } : bonuses;
}

// ---------------------------------------------------------------- Saison-Ergebnisse und Belohnungen

/** Bester Saison-Durchgang des Spielers in einer Woche. */
export interface SeasonRecord {
  season: string;
  score: number;
  wave: number;
  deck: DogId[];
}

export interface SeasonReward {
  tier: 'top10' | 'top50' | 'participant';
  label: string;
  bones: number;
  tags: Partial<Record<DogTagKind, number>>;
}

export const SEASON_REWARDS: Record<SeasonReward['tier'], SeasonReward> = {
  top10: { tier: 'top10', label: 'Top 10', bones: 1500, tags: { gold: 2, rainbow: 1 } },
  top50: { tier: 'top50', label: 'Top 50', bones: 600, tags: { silver: 2, gold: 1 } },
  participant: { tier: 'participant', label: 'Teilnahme', bones: 150, tags: { bronze: 2 } },
};

/** Belohnung für einen Saison-Platz (1-basiert). */
export function seasonRewardForRank(rank: number): SeasonReward {
  if (rank <= 10) return SEASON_REWARDS.top10;
  if (rank <= 50) return SEASON_REWARDS.top50;
  return SEASON_REWARDS.participant;
}

/** So viele vergangene Saisons merkt sich der Spielstand. */
export const SEASON_HISTORY = 6;

/** Trägt einen Durchgang ein, falls er der beste der Woche ist; ältere Wochen fallen hinten heraus. */
export function mergeSeasonRecord(records: ReadonlyArray<SeasonRecord>, run: SeasonRecord): SeasonRecord[] {
  const current = records.find((record) => record.season === run.season);
  const others = records.filter((record) => record.season !== run.season);
  const best = current && current.score >= run.score ? current : { ...run, deck: [...run.deck] };
  return [best, ...others].sort((a, b) => b.season.localeCompare(a.season)).slice(0, SEASON_HISTORY);
}
