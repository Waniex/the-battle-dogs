/**
 * Kratzbaum-Turm: monatlicher Aufstieg über 50 Etagen. Jeder Kalendermonat beginnt wieder auf Etage 1;
 * Meilensteine zahlen je Kalendermonat genau einmal, auch wenn der Test-Schalter den Turm zurücksetzt.
 */
import { addDogTags, scaleXp, type BattleReward, type Progress } from './progress';
import {
  TOWER_BADGE,
  TOWER_FLOOR_COUNT,
  TOWER_MILESTONES,
  getTowerFloor,
  towerMonthId,
  type TowerFloorDef,
  type TowerMilestone,
} from '../data/towerFloors';
import type { DogTagKind } from './types';
import { DOG_TAG_INFO, DOG_TAG_ORDER } from './config';

export interface TowerState {
  monthId: string;
  /** Etage, die als Nächstes zu bezwingen ist (1 bis 50). */
  floor: number;
  /** Alle 50 Etagen in diesem Durchgang bezwungen. */
  finished: boolean;
}

/** Stand des Turms in diesem Kalendermonat; ein neuer Monat beginnt auf Etage 1. */
export function towerState(progress: Progress, now: Date): TowerState {
  const monthId = towerMonthId(now);
  if (progress.towerMonthId !== monthId) return { monthId, floor: 1, finished: false };
  return { monthId, floor: progress.towerCurrentFloor, finished: progress.towerFinished };
}

/** Schreibt den Monatswechsel in den Spielstand; unverändert, wenn der Monat schon stimmt. */
export function syncTowerMonth(progress: Progress, now: Date): Progress {
  const monthId = towerMonthId(now);
  if (progress.towerMonthId === monthId) return progress;
  return { ...progress, towerMonthId: monthId, towerCurrentFloor: 1, towerFinished: false };
}

/** Test-Schalter „Monats-Reset simulieren“: zurück auf Etage 1, bereits gezahlte Meilensteine bleiben gezahlt. */
export function simulateTowerMonthReset(progress: Progress, now: Date): Progress {
  return { ...progress, towerMonthId: towerMonthId(now), towerCurrentFloor: 1, towerFinished: false };
}

function milestoneKey(monthId: string, floor: number): string {
  return `${monthId}:${floor}`;
}

/** Meilenstein dieser Etage, sofern er in diesem Kalendermonat noch nicht ausgezahlt wurde. */
export function pendingMilestone(progress: Progress, floor: number, monthId: string): TowerMilestone | null {
  const milestone = TOWER_MILESTONES[floor];
  if (!milestone) return null;
  return progress.towerMilestonesPaid.includes(milestoneKey(monthId, floor)) ? null : milestone;
}

export function hasTowerBadge(progress: Progress): boolean {
  return progress.towerConquests.length > 0;
}

export interface TowerReward extends BattleReward {
  /** Ausgezahlter Meilenstein dieser Etage; null ohne Meilenstein oder wenn er diesen Monat schon gezahlt wurde. */
  milestone: TowerMilestone | null;
  /** Etage 50 zum ersten Mal überhaupt bezwungen: das Turm-Bezwinger-Abzeichen ist neu. */
  newBadge: boolean;
}

/**
 * Belohnung für einen Kampf auf einer Etage. Nur die aktuelle Etage zählt; eine Niederlage bringt wie bei
 * Event-Kämpfen etwas XP für den angerichteten Schaden.
 */
export function computeTowerReward(
  progress: Progress,
  floor: TowerFloorDef,
  won: boolean,
  enemyBaseHpRatio: number,
  now: Date,
): TowerReward {
  const state = towerState(progress, now);
  const current = !state.finished && floor.floor === state.floor;
  if (!won || !current) {
    const damageDone = Math.max(0, Math.min(1, 1 - enemyBaseHpRatio));
    return {
      xp: current ? scaleXp(progress, Math.round((floor.xpReward * 0.3 * damageDone) / 5) * 5) : 0,
      bones: 0,
      firstClear: false,
      unlockedDog: null,
      treasure: null,
      dogTags: {},
      milestone: null,
      newBadge: false,
    };
  }
  const milestone = pendingMilestone(progress, floor.floor, state.monthId);
  const dogTags: Partial<Record<DogTagKind, number>> = { ...(milestone?.tags ?? {}) };
  return {
    xp: scaleXp(progress, floor.xpReward),
    bones: floor.boneReward + (milestone?.bones ?? 0),
    firstClear: false,
    unlockedDog: null,
    treasure: null,
    dogTags,
    milestone,
    newBadge: floor.floor === TOWER_FLOOR_COUNT && !hasTowerBadge(progress),
  };
}

/** Bucht die Belohnung und steigt bei einem Sieg eine Etage auf (Etage 50 beendet den Durchgang). */
export function applyTowerReward(progress: Progress, floor: TowerFloorDef, won: boolean, reward: TowerReward, now: Date): Progress {
  const synced = syncTowerMonth(progress, now);
  const base: Progress = { ...addDogTags(synced, reward.dogTags), xp: synced.xp + reward.xp, bones: synced.bones + reward.bones };
  const current = !synced.towerFinished && floor.floor === synced.towerCurrentFloor;
  if (!won || !current) return base;
  const monthId = synced.towerMonthId;
  const paid = reward.milestone ? [...base.towerMilestonesPaid, milestoneKey(monthId, floor.floor)] : base.towerMilestonesPaid;
  const top = floor.floor >= TOWER_FLOOR_COUNT;
  return {
    ...base,
    towerMilestonesPaid: paid,
    towerCurrentFloor: top ? TOWER_FLOOR_COUNT : floor.floor + 1,
    towerFinished: top,
    towerConquests: top && !base.towerConquests.includes(monthId) ? [...base.towerConquests, monthId].sort() : base.towerConquests,
  };
}

/** Etage, die der Spieler gerade spielen kann; null, wenn der Turm in diesem Monat schon bezwungen ist. */
export function playableTowerFloor(progress: Progress, now: Date): TowerFloorDef | null {
  const state = towerState(progress, now);
  return state.finished ? null : getTowerFloor(state.floor);
}

/** Belohnungstext eines Meilensteins, z. B. „🦴 150 + 2× Silber-Marke“. */
export function milestoneText(milestone: TowerMilestone): string {
  const tags = DOG_TAG_ORDER.filter((kind) => (milestone.tags[kind] ?? 0) > 0).map(
    (kind) => `${milestone.tags[kind]}× ${DOG_TAG_INFO[kind].name}`,
  );
  const parts = [`🦴 ${milestone.bones.toLocaleString('de-DE')}`, ...tags];
  if (milestone.badge) parts.push(`${TOWER_BADGE.icon} ${TOWER_BADGE.name}-Abzeichen`);
  return parts.join(' + ');
}
