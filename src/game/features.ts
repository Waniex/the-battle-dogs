/**
 * Schrittweise Menü-Freischaltung für Einsteiger: Jeder Bereich öffnet sich nach einer bestimmten Kampagnen-Stage.
 * Gesperrte Bereiche bleiben sichtbar (mit Schloss und Hinweis). Nach einer Alpha-Wiedergeburt bleibt alles offen,
 * obwohl die Kampagne von vorn beginnt. Der Test-Modus „Alle Menüs sofort entsperren“ gilt nur für dieses Gerät.
 */
import type { StageId } from './types';
import type { Progress } from './progress';

export type FeatureId =
  | 'gacha'
  | 'autoPilot'
  | 'lab'
  | 'attachments'
  | 'dojo'
  | 'leaderboard'
  | 'tower'
  | 'events'
  | 'arena'
  | 'clans'
  | 'shrine'
  | 'prestige';

export interface FeatureDef {
  name: string;
  icon: string;
  /** Stage, nach deren erstem Sieg (1★) der Bereich frei ist. */
  stage: StageId;
  /** Kurzer Satz für das Jubel-Banner. */
  description: string;
}

/** Reihenfolge der Freischaltung entlang der Kampagne. */
export const FEATURE_ORDER: ReadonlyArray<FeatureId> = [
  'gacha',
  'autoPilot',
  'lab',
  'attachments',
  'dojo',
  'leaderboard',
  'tower',
  'events',
  'arena',
  'clans',
  'shrine',
  'prestige',
];

export const FEATURES: Record<FeatureId, FeatureDef> = {
  gacha: { name: 'Hundehütten-Gacha', icon: '🎁', stage: 'w1-2', description: 'Öffne Kapseln und finde neue Hunde.' },
  autoPilot: {
    name: 'Auto-Rudel-CPU',
    icon: '🤖',
    stage: 'w1-3',
    description: 'Im Kampf übernimmt auf Wunsch die KI: Knopf AUTO oder Taste A.',
  },
  lab: { name: 'Technologie-Labor', icon: '🔬', stage: 'w1-4', description: 'Bessere Hütte, mehr Leckerlis, mehr XP.' },
  attachments: {
    name: 'Hundehütten-Aufsätze',
    icon: '🏠',
    stage: 'w1-4',
    description: 'Rüste die Hütte mit Bell-Kanone, Hydrant, Katzenminze oder Mörser aus.',
  },
  dojo: {
    name: 'Hundeschul-Dojo',
    icon: '🥋',
    stage: 'w1-5',
    description: '3 Minuten Endlosmodus mit Rängen, Wochen-Saisons und Prämien.',
  },
  leaderboard: { name: 'Globale Bestenliste', icon: '📊', stage: 'w1-5', description: 'Miss dich mit allen Zwingern.' },
  tower: {
    name: 'Kratzbaum-Turm',
    icon: '🗼',
    stage: 'w2-1',
    description: '50 Etagen mit verrückten Sonderregeln. Jeden Monat ein neuer Aufstieg mit Meilenstein-Prämien.',
  },
  events: {
    name: 'Event-Kalender',
    icon: '📅',
    stage: 'w2-3',
    description: 'Jeden Tag eine neue Prüfung mit eigenen Regeln und Belohnungen.',
  },
  arena: { name: 'Zwinger-Arena', icon: '⚔️', stage: 'w2-5', description: 'Stelle ein Verteidigungs-Team auf und greife andere an.' },
  clans: { name: 'Rudel-Clans', icon: '🐾', stage: 'w2-5', description: 'Tritt einem Rudel bei und sammle Wochen-Punkte.' },
  shrine: { name: 'XP-Opferschrein', icon: '🕯️', stage: 'w3-5', description: 'Spende XP für bessere Kapseln und mehr Hundemarken.' },
  prestige: {
    name: 'Alpha-Prestige',
    icon: '🐺',
    stage: 'w6-5',
    description: 'Wiedergeburt mit Alpha-Kristallen und der Alpha-Dimension.',
  },
};

/** „1-2“ aus „w1-2“. */
export function stageLabel(stage: StageId): string {
  return stage.replace(/^w/, '');
}

/** Hinweis an gesperrten Knöpfen, z. B. „Freigeschaltet nach Stage 1-2“. */
export function unlockHint(id: FeatureId): string {
  return `Freigeschaltet nach Stage ${stageLabel(FEATURES[id].stage)}`;
}

/** Durch Spielfortschritt frei (ohne Test-Modus). */
export function isFeatureEarned(progress: Pick<Progress, 'clearedStages' | 'prestigeLevel'>, id: FeatureId): boolean {
  return progress.prestigeLevel > 0 || progress.clearedStages.includes(FEATURES[id].stage);
}

/** Frei durch Fortschritt oder durch den Test-Modus „Alle Menüs sofort entsperren“. */
export function isFeatureUnlocked(
  progress: Pick<Progress, 'clearedStages' | 'prestigeLevel'>,
  id: FeatureId,
  unlockAll = false,
): boolean {
  return unlockAll || isFeatureEarned(progress, id);
}

/** Alle durch Fortschritt freien Bereiche in Freischalt-Reihenfolge. */
export function earnedFeatures(progress: Pick<Progress, 'clearedStages' | 'prestigeLevel'>): FeatureId[] {
  return FEATURE_ORDER.filter((id) => isFeatureEarned(progress, id));
}

/** Frisch freigeschaltete Bereiche, für die noch kein Jubel-Banner lief. */
export function pendingAnnouncements(progress: Progress): FeatureId[] {
  return earnedFeatures(progress).filter((id) => !progress.featuresAnnounced.includes(id));
}

/** Merkt sich, dass das Jubel-Banner für diese Bereiche gezeigt wurde. */
export function markAnnounced(progress: Progress, ids: ReadonlyArray<FeatureId>): Progress {
  const announced = FEATURE_ORDER.filter((id) => progress.featuresAnnounced.includes(id) || ids.includes(id));
  return { ...progress, featuresAnnounced: announced };
}

export function isFeatureId(value: unknown): value is FeatureId {
  return typeof value === 'string' && (FEATURE_ORDER as ReadonlyArray<string>).includes(value);
}

// ---------------------------------------------------------------- Test-Modus (Geräte-Einstellung)

export const UNLOCK_ALL_KEY = 'battle-dogs-unlock-all-v1';

export function loadUnlockAll(): boolean {
  try {
    return localStorage.getItem(UNLOCK_ALL_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveUnlockAll(on: boolean): void {
  try {
    if (on) localStorage.setItem(UNLOCK_ALL_KEY, '1');
    else localStorage.removeItem(UNLOCK_ALL_KEY);
  } catch {
    // Privater Modus: Der Schalter gilt dann nur bis zum Neuladen.
  }
}
