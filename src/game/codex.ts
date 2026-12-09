/**
 * Hunde- und Gegner-Lexikon sowie Story-Comics: Welche Einträge frei sind, welche Belohnungen noch warten
 * und welche Comics schon gezeigt wurden. Reine Datenlogik auf dem Spielstand.
 */
import { DOG_ORDER, ENEMIES, getDogDef } from './config';
import { isFormAvailable, type Progress } from './progress';
import type { DogForm, DogId, EnemyId } from './types';
import { DOG_LORE, ENEMY_LORE, LORE_FORMS, LORE_REWARD_BONES, dogLoreId, enemyLoreId, type LoreId } from '../data/lore';
import type { ComicId } from '../data/comics';

export interface DogLoreEntry {
  id: LoreId;
  dog: DogId;
  form: DogForm;
  name: string;
  text: string;
}

export interface EnemyLoreEntry {
  id: LoreId;
  enemy: EnemyId;
  name: string;
  text: string;
}

/** Reihenfolge der Gegner-Akte: wie im Spielverlauf, die Wochenend-Bosse und der Sensenmann am Ende. */
export const ENEMY_LORE_ORDER: ReadonlyArray<EnemyId> = [
  'wollmaus',
  'strassenkater',
  'saugroboter',
  'brieftraeger',
  'taube',
  'oberkater',
  'drspritze',
  'blechtonne',
  'ninjakater',
  'laserdrohne',
  'imperator',
  'cyberkater',
  'alchemist',
  'samurailuchs',
  'zeppelin',
  'sphinxgott',
  'mumienkater',
  'krakenkatze',
  'seraphkater',
  'omegaloewe',
  'daemonenluchs',
  'bastetomega',
  'crazed_dackel_boss',
  'crazed_mops_boss',
  'crazed_windhund_boss',
  'sensenkater',
];

export const DOG_LORE_ENTRIES: ReadonlyArray<DogLoreEntry> = DOG_ORDER.flatMap((dog) =>
  LORE_FORMS.map((form) => ({
    id: dogLoreId(dog, form),
    dog,
    form,
    name: getDogDef(dog, form).name,
    text: DOG_LORE[dog][form],
  })),
);

export const ENEMY_LORE_ENTRIES: ReadonlyArray<EnemyLoreEntry> = ENEMY_LORE_ORDER.map((enemy) => ({
  id: enemyLoreId(enemy),
  enemy,
  name: ENEMIES[enemy].name,
  text: ENEMY_LORE[enemy],
}));

/**
 * Hunde-Formen sind frei, sobald der Hund im Besitz und die Form wählbar ist; Gegner nach ihrer ersten Begegnung.
 * Einmal abgeholte Einträge bleiben lesbar, auch wenn eine Wiedergeburt die Form wieder sperrt.
 */
export function isDogLoreUnlocked(progress: Progress, entry: DogLoreEntry): boolean {
  if (progress.claimedLoreIds.includes(entry.id)) return true;
  return progress.owned.includes(entry.dog) && isFormAvailable(progress, entry.dog, entry.form);
}

export function isEnemyLoreUnlocked(progress: Progress, entry: EnemyLoreEntry): boolean {
  return progress.claimedLoreIds.includes(entry.id) || progress.encounteredEnemies.includes(entry.enemy);
}

/** Freie Einträge, deren +10 Knochen noch nicht abgeholt sind, in Lexikon-Reihenfolge. */
export function unclaimedLoreIds(progress: Progress): LoreId[] {
  const dogs = DOG_LORE_ENTRIES.filter((entry) => isDogLoreUnlocked(progress, entry));
  const enemies = ENEMY_LORE_ENTRIES.filter((entry) => isEnemyLoreUnlocked(progress, entry));
  return [...dogs, ...enemies].map((entry) => entry.id).filter((id) => !progress.claimedLoreIds.includes(id));
}

/** Holt die Belohnung eines Eintrags ab; null, wenn er gesperrt oder schon abgeholt ist. */
export function claimLore(progress: Progress, id: LoreId): Progress | null {
  if (!unclaimedLoreIds(progress).includes(id)) return null;
  return { ...progress, bones: progress.bones + LORE_REWARD_BONES, claimedLoreIds: [...progress.claimedLoreIds, id] };
}

/** Holt alle wartenden Belohnungen auf einmal ab. */
export function claimAllLore(progress: Progress): { progress: Progress; count: number } {
  const ids = unclaimedLoreIds(progress);
  if (ids.length === 0) return { progress, count: 0 };
  return {
    progress: {
      ...progress,
      bones: progress.bones + ids.length * LORE_REWARD_BONES,
      claimedLoreIds: [...progress.claimedLoreIds, ...ids],
    },
    count: ids.length,
  };
}

/** Merkt sich neu begegnete Gegner; liefert denselben Stand zurück, wenn nichts Neues dabei ist. */
export function recordEncounters(progress: Progress, enemies: ReadonlyArray<EnemyId>): Progress {
  const fresh = enemies.filter((id, index) => id in ENEMIES && !progress.encounteredEnemies.includes(id) && enemies.indexOf(id) === index);
  if (fresh.length === 0) return progress;
  const known = new Set([...progress.encounteredEnemies, ...fresh]);
  return { ...progress, encounteredEnemies: (Object.keys(ENEMIES) as EnemyId[]).filter((id) => known.has(id)) };
}

// ---------------------------------------------------------------- Story-Comics

export function hasSeenComic(progress: Progress, id: ComicId): boolean {
  return progress.seenComics.includes(id);
}

export function markComicSeen(progress: Progress, id: ComicId): Progress {
  if (progress.seenComics.includes(id)) return progress;
  return { ...progress, seenComics: [...progress.seenComics, id] };
}

/** Comic, der ohne Stage-Betreten fällig ist: das Portal der Ur-Göttin nach der ersten Alpha-Wiedergeburt. */
export function comicDueOnHub(progress: Progress): ComicId | null {
  return progress.prestigeLevel >= 1 && !hasSeenComic(progress, 'alpha-portal') ? 'alpha-portal' : null;
}
