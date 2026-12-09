/**
 * Komfort-Einstellungen des Kampf-HUDs: Kampfgeschwindigkeit, Auto-Rudel-CPU und Schadenszahlen-Filter.
 * Sie gehören nicht zum Spielstand, sondern zum Gerät, und liegen deshalb unter einem eigenen
 * localStorage-Schlüssel. Fehlende oder kaputte Werte fallen auf die Standardwerte zurück.
 */

export type BattleSpeed = 1 | 2 | 3;

export const BATTLE_SPEEDS: ReadonlyArray<BattleSpeed> = [1, 2, 3];

/** Welche Schadenszahlen über den Einheiten erscheinen. */
export type DamageNumberMode = 'all' | 'crit' | 'off';

export const DAMAGE_NUMBER_MODES: ReadonlyArray<DamageNumberMode> = ['all', 'crit', 'off'];

export const DAMAGE_NUMBER_LABEL: Record<DamageNumberMode, string> = {
  all: 'Alle',
  crit: 'Nur Crit',
  off: 'Aus',
};

/** Art einer Schadenszahl: 'crit' für kritische Treffer, 'hit' für alle anderen. */
export type DamageTag = 'crit' | 'hit';

export interface BattleSettings {
  speed: BattleSpeed;
  /** Auto-Rudel-CPU beim Kampfstart eingeschaltet (nur wirksam, wenn sie freigeschaltet ist). */
  autoPilot: boolean;
  damageNumbers: DamageNumberMode;
}

export const BATTLE_SETTINGS_KEY = 'battle-dogs-battle-settings-v1';

export const DEFAULT_BATTLE_SETTINGS: BattleSettings = { speed: 1, autoPilot: false, damageNumbers: 'all' };

/** Nächste Stufe im Umschalter 1x → 2x → 3x → 1x. */
export function nextBattleSpeed(speed: BattleSpeed): BattleSpeed {
  return BATTLE_SPEEDS[(BATTLE_SPEEDS.indexOf(speed) + 1) % BATTLE_SPEEDS.length];
}

/** Nächste Stufe im Umschalter Alle → Nur Crit → Aus → Alle. */
export function nextDamageNumberMode(mode: DamageNumberMode): DamageNumberMode {
  return DAMAGE_NUMBER_MODES[(DAMAGE_NUMBER_MODES.indexOf(mode) + 1) % DAMAGE_NUMBER_MODES.length];
}

/** Ob eine Schadenszahl mit dieser Einstellung gezeichnet wird. */
export function showsDamageNumber(mode: DamageNumberMode, tag: DamageTag): boolean {
  if (mode === 'off') return false;
  return mode === 'all' || tag === 'crit';
}

function isBattleSpeed(value: unknown): value is BattleSpeed {
  return typeof value === 'number' && (BATTLE_SPEEDS as ReadonlyArray<number>).includes(value);
}

function isDamageNumberMode(value: unknown): value is DamageNumberMode {
  return typeof value === 'string' && (DAMAGE_NUMBER_MODES as ReadonlyArray<string>).includes(value);
}

/** Liest gespeicherte Einstellungen; alles Unbekannte wird durch den Standardwert ersetzt. */
export function parseBattleSettings(raw: string | null): BattleSettings {
  if (!raw) return { ...DEFAULT_BATTLE_SETTINGS };
  try {
    const data = JSON.parse(raw) as Partial<Record<keyof BattleSettings, unknown>> | null;
    if (typeof data !== 'object' || data === null) return { ...DEFAULT_BATTLE_SETTINGS };
    return {
      speed: isBattleSpeed(data.speed) ? data.speed : DEFAULT_BATTLE_SETTINGS.speed,
      autoPilot: typeof data.autoPilot === 'boolean' ? data.autoPilot : DEFAULT_BATTLE_SETTINGS.autoPilot,
      damageNumbers: isDamageNumberMode(data.damageNumbers) ? data.damageNumbers : DEFAULT_BATTLE_SETTINGS.damageNumbers,
    };
  } catch {
    return { ...DEFAULT_BATTLE_SETTINGS };
  }
}

export function loadBattleSettings(): BattleSettings {
  try {
    return parseBattleSettings(localStorage.getItem(BATTLE_SETTINGS_KEY));
  } catch {
    return { ...DEFAULT_BATTLE_SETTINGS };
  }
}

export function saveBattleSettings(settings: BattleSettings): void {
  try {
    localStorage.setItem(BATTLE_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Privater Modus oder voller Speicher: Die Einstellung gilt dann nur für diese Sitzung.
  }
}
