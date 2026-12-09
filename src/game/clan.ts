import { seededRandom } from './arena';
import { previousSeasonId, seasonId } from './season';
import type { DogTagKind } from './types';

/**
 * Rudel-Clans: Punkte-Regeln, die 5-stufige Sonntags-Truhe, Wochenwechsel und die Demo-Rudel
 * für den Offline-Modus. Reine Logik ohne DOM und ohne Netzwerk.
 * Dieselben Regeln prüft die Datenbank (supabase/social_v6.sql) noch einmal.
 */

export const CLAN = {
  maxMembers: 20,
  /** Kosten für das Gründen eines Rudels in Goldenen Knochen. */
  foundingCost: 500,
  /** So viele eigene Wochenpunkte braucht ein Mitglied, um die Truhe zu öffnen. */
  minOwnPoints: 100,
  campaignWin: 50,
  arenaWin: 100,
  revengeWin: 200,
  /** Dojo-Lauf: Punktestand geteilt durch diesen Wert. */
  dojoDivisor: 200,
  /** Höchstens so viele Rudel-Punkte bringt ein einzelner Dojo-Lauf (wie auf dem Server). */
  dojoMax: 1500,
  nameMin: 3,
  nameMax: 20,
  maxMinRating: 3000,
} as const;

/** Rudel-Punkte eines Dojo-Laufs. */
export function dojoClanPoints(score: number): number {
  return Math.max(0, Math.min(CLAN.dojoMax, Math.floor(Math.max(0, score) / CLAN.dojoDivisor)));
}

// ---------------------------------------------------------------- Sonntags-Truhe

export type ChestTier = 1 | 2 | 3 | 4 | 5;

export interface ChestReward {
  tier: ChestTier;
  /** Benötigte Rudel-Punkte der Woche. */
  points: number;
  bones: number;
  xp: number;
  tags: Partial<Record<DogTagKind, number>>;
  note: string;
}

export const CHEST_TIERS: ReadonlyArray<ChestReward> = [
  { tier: 1, points: 2500, bones: 45, xp: 300, tags: {}, note: '45 🦴 + 300 XP' },
  { tier: 2, points: 7500, bones: 90, xp: 0, tags: { bronze: 2 }, note: '90 🦴 + 2× Bronze-Marke' },
  { tier: 3, points: 15000, bones: 150, xp: 0, tags: { silver: 2 }, note: '150 🦴 + 2× Silber-Marke' },
  { tier: 4, points: 30000, bones: 270, xp: 0, tags: { gold: 1 }, note: '270 🦴 + 1× Gold-Marke' },
  { tier: 5, points: 50000, bones: 450, xp: 0, tags: { rainbow: 1 }, note: '450 🦴 + 1× Regenbogen-Marke' },
];

/** Erreichte Truhenstufe für die Rudel-Punkte einer Woche, 0 = noch keine. */
export function chestTierFor(points: number): 0 | ChestTier {
  let tier: 0 | ChestTier = 0;
  for (const reward of CHEST_TIERS) if (points >= reward.points) tier = reward.tier;
  return tier;
}

export function chestReward(tier: ChestTier): ChestReward {
  return CHEST_TIERS[tier - 1];
}

/**
 * Für welche Woche sich heute eine Truhe öffnen lässt: sonntags (oder mit dem Test-Schalter) die laufende,
 * montags nachträglich die Vorwoche, an anderen Tagen keine.
 */
export function chestWeek(now: Date, simulateSunday: boolean): string | null {
  const day = now.getDay();
  if (simulateSunday || day === 0) return seasonId(now);
  if (day === 1) return previousSeasonId(now);
  return null;
}

// ---------------------------------------------------------------- Wochenpunkte mit Wochenwechsel

/** Punkte der laufenden Woche und der Vorwoche, genau wie in den Tabellen clans und clan_members. */
export interface WeeklyPoints {
  week: string;
  points: number;
  prevWeek: string | null;
  prevPoints: number;
}

/** Punkte für eine bestimmte Woche, 0 wenn sie nicht (mehr) gespeichert ist. */
export function pointsForWeek(record: WeeklyPoints, week: string): number {
  if (record.week === week) return record.points;
  if (record.prevWeek === week) return record.prevPoints;
  return 0;
}

/** Schreibt Punkte gut; beginnt eine neue Woche, rutscht die alte in die Vorwoche (wie clan_award()). */
export function addWeeklyPoints(record: WeeklyPoints, points: number, now: Date): WeeklyPoints {
  const week = seasonId(now);
  const previous = previousSeasonId(now);
  const gained = Math.max(0, Math.floor(points));
  if (record.week === week) return { ...record, points: record.points + gained };
  const keep = record.week === previous;
  return {
    week,
    points: gained,
    prevWeek: keep ? record.week : null,
    prevPoints: keep ? record.points : 0,
  };
}

// ---------------------------------------------------------------- Name, Kürzel, Wappen

export const CLAN_COLORS: ReadonlyArray<{ id: string; name: string }> = [
  { id: '#f59f00', name: 'Bernstein' },
  { id: '#e03131', name: 'Feuerrot' },
  { id: '#1971c2', name: 'Königsblau' },
  { id: '#2f9e44', name: 'Waldgrün' },
  { id: '#9c36b5', name: 'Violett' },
  { id: '#0c8599', name: 'Petrol' },
  { id: '#e64980', name: 'Pink' },
  { id: '#495057', name: 'Schiefer' },
];

const NAME_PATTERN = /^[A-Za-z0-9ÄÖÜäöüß _-]+$/;

export function normalizeClanName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

export function normalizeClanTag(raw: string): string {
  return raw.trim().toUpperCase();
}

/** Fehlermeldung für einen Rudel-Namen, null wenn er passt. Erwartet einen normalisierten Namen. */
export function clanNameError(name: string): string | null {
  if (name.length < CLAN.nameMin) return `Der Rudel-Name braucht mindestens ${CLAN.nameMin} Zeichen.`;
  if (name.length > CLAN.nameMax) return `Der Rudel-Name darf höchstens ${CLAN.nameMax} Zeichen haben.`;
  if (!NAME_PATTERN.test(name)) return 'Erlaubt sind Buchstaben (auch Umlaute), Ziffern, Leerzeichen, - und _.';
  return null;
}

/** Fehlermeldung für ein Kürzel, null wenn es passt. Erwartet ein normalisiertes Kürzel. */
export function clanTagError(tag: string): string | null {
  if (!/^[A-Z0-9]{3,4}$/.test(tag)) return 'Das Kürzel hat 3 oder 4 Zeichen: Großbuchstaben A–Z oder Ziffern.';
  return null;
}

export function isClanColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/.test(value);
}

// ---------------------------------------------------------------- Ansicht für Online- und Demo-Rudel

export interface ClanMemberView {
  id: string;
  name: string;
  /** Punkte der angezeigten Woche. */
  points: number;
  leader: boolean;
  own: boolean;
  /** Prestige-Stufe für das Abzeichen vor dem Namen, 0 = keins. */
  prestige: number;
}

export interface ClanSummary {
  id: string;
  name: string;
  tag: string;
  color: string;
  minRating: number;
  memberCount: number;
  /** Rudel-Punkte der laufenden Woche. */
  points: number;
  demo: boolean;
}

export interface ClanDetails extends ClanSummary {
  /** Rudel-Punkte je Woche (laufende und Vorwoche). */
  weekly: WeeklyPoints;
  members: ClanMemberView[];
  /** Eigene Punkte je Woche. */
  ownWeekly: WeeklyPoints;
  leader: boolean;
}

// ---------------------------------------------------------------- Demo-Rudel (Offline-Modus)

/** Lokales Rudel im Spielstand: ein gegründetes eigenes oder ein beigetretenes Demo-Rudel. */
export interface LocalClan {
  id: string;
  name: string;
  tag: string;
  color: string;
  minRating: number;
  founder: boolean;
  /** Eigene Rudel-Punkte. */
  weekly: WeeklyPoints;
}

interface DemoClanDef {
  id: string;
  name: string;
  tag: string;
  color: string;
  minRating: number;
  /** Mitglieder ohne den Spieler. */
  members: number;
  /** Durchschnittliche Wochenpunkte pro Mitglied bei voller Woche. */
  activity: number;
}

export const DEMO_CLANS: ReadonlyArray<DemoClanDef> = [
  { id: 'demo-nordwind', name: 'Rudel Nordwind', tag: 'NORD', color: '#1971c2', minRating: 1200, members: 18, activity: 2600 },
  { id: 'demo-knochenclub', name: 'Knochenclub', tag: 'KNO', color: '#f59f00', minRating: 900, members: 15, activity: 1500 },
  { id: 'demo-pfotenwacht', name: 'Pfotenwacht', tag: 'PFOT', color: '#2f9e44', minRating: 0, members: 9, activity: 900 },
  { id: 'demo-wadenbeisser', name: 'Die Wadenbeißer', tag: 'WADE', color: '#e03131', minRating: 1100, members: 20, activity: 2100 },
  { id: 'demo-mondschein', name: 'Zwinger Mondschein', tag: 'MOND', color: '#9c36b5', minRating: 1000, members: 12, activity: 1200 },
  { id: 'demo-leinenlos', name: 'Leinenlos', tag: 'LEIN', color: '#0c8599', minRating: 0, members: 4, activity: 700 },
  { id: 'demo-bellissimo', name: 'Team Bellissimo', tag: 'BELL', color: '#e64980', minRating: 1300, members: 17, activity: 3300 },
  { id: 'demo-schnueffler', name: 'Schnüffelnasen', tag: 'SNIF', color: '#495057', minRating: 800, members: 7, activity: 1000 },
];

const DEMO_MEMBER_NAMES: ReadonlyArray<string> = [
  'Bello', 'Luna-Fan', 'Kläffer99', 'Wuffi', 'Rex Royal', 'Pfotenpaul', 'Hundeflüsterer', 'Struppi',
  'Fiffi', 'Balu', 'Knochenkönig', 'Leckerli-Lisa', 'Gassi-Gerd', 'Hasso', 'Schnauze', 'Rudelchef',
  'Bärchen', 'Wedelwolf', 'Tapsi', 'Nasenbär', 'Mopsmama', 'Dackelpower',
];

function stringSeed(text: string): number {
  let hash = 2166136261;
  for (const char of text) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return hash >>> 0;
}

/** Anteil der Woche, der schon gespielt ist: Montag 1/7 bis Sonntag 7/7. */
export function weekFraction(now: Date, simulateSunday: boolean): number {
  if (simulateSunday) return 1;
  const day = (now.getDay() + 6) % 7;
  return (day + 1) / 7;
}

/** Demo-Mitglieder eines Rudels mit ihren Wochenpunkten (deterministisch je Woche). */
function demoMembers(def: DemoClanDef, week: string, fraction: number): ClanMemberView[] {
  const random = seededRandom(stringSeed(`${def.id}:${week}`));
  const offset = stringSeed(def.id) % DEMO_MEMBER_NAMES.length;
  const members: ClanMemberView[] = [];
  for (let i = 0; i < def.members; i++) {
    const activity = def.activity * (0.25 + random() * 1.5);
    members.push({
      id: `${def.id}-m${i}`,
      name: DEMO_MEMBER_NAMES[(offset + i) % DEMO_MEMBER_NAMES.length],
      points: Math.round((activity * fraction) / 10) * 10,
      leader: i === 0,
      own: false,
      prestige: demoPrestige(`${def.id}-m${i}`),
    });
  }
  return members;
}

/** Feste Prestige-Stufe eines Demo-Mitglieds: die meisten ohne, einige P1 bis P4 (eigener Seed, ändert keine Punkte). */
function demoPrestige(memberId: string): number {
  const roll = stringSeed(`${memberId}:prestige`) % 10;
  return Math.max(0, roll - 5);
}

function demoDef(id: string): DemoClanDef | null {
  return DEMO_CLANS.find((def) => def.id === id) ?? null;
}

/** Offene Demo-Rudel für die Suche, mit Wochenpunkten passend zum Wochentag. */
export function demoClanList(now: Date, simulateSunday: boolean): ClanSummary[] {
  const week = seasonId(now);
  const fraction = weekFraction(now, simulateSunday);
  return DEMO_CLANS.map((def) => ({
    id: def.id,
    name: def.name,
    tag: def.tag,
    color: def.color,
    minRating: def.minRating,
    memberCount: def.members,
    points: demoMembers(def, week, fraction).reduce((sum, member) => sum + member.points, 0),
    demo: true,
  })).sort((a, b) => b.points - a.points);
}

/** Vollständige Ansicht des lokalen Rudels: Demo-Mitglieder plus der Spieler selbst. */
export function localClanDetails(clan: LocalClan, ownName: string, now: Date, simulateSunday: boolean, ownPrestige: number): ClanDetails {
  const week = seasonId(now);
  const previous = previousSeasonId(now);
  const def = clan.founder ? null : demoDef(clan.id);
  const fraction = weekFraction(now, simulateSunday);
  const others = def ? demoMembers(def, week, fraction) : [];
  const othersPrev = def ? demoMembers(def, previous, 1) : [];
  const ownPoints = pointsForWeek(clan.weekly, week);
  const ownPrev = pointsForWeek(clan.weekly, previous);
  const me: ClanMemberView = { id: 'me', name: ownName, points: ownPoints, leader: clan.founder, own: true, prestige: ownPrestige };
  const members = [me, ...others].sort((a, b) => b.points - a.points || Number(b.own) - Number(a.own));
  const points = members.reduce((sum, member) => sum + member.points, 0);
  const prevPoints = othersPrev.reduce((sum, member) => sum + member.points, ownPrev);
  return {
    id: clan.id,
    name: clan.name,
    tag: clan.tag,
    color: clan.color,
    minRating: clan.minRating,
    memberCount: members.length,
    points,
    demo: true,
    weekly: { week, points, prevWeek: previous, prevPoints },
    members,
    ownWeekly: { week, points: ownPoints, prevWeek: previous, prevPoints: ownPrev },
    leader: clan.founder,
  };
}

/** Lokales Rudel aus einem Demo-Rudel der Liste. */
export function joinDemoClan(summary: ClanSummary, now: Date): LocalClan {
  return {
    id: summary.id,
    name: summary.name,
    tag: summary.tag,
    color: summary.color,
    minRating: summary.minRating,
    founder: false,
    weekly: { week: seasonId(now), points: 0, prevWeek: null, prevPoints: 0 },
  };
}

/** Macht aus gespeicherten Daten ein gültiges lokales Rudel oder null. */
export function sanitizeLocalClan(raw: unknown): LocalClan | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const data = raw as Record<string, unknown>;
  const name = typeof data.name === 'string' ? normalizeClanName(data.name) : '';
  const tag = typeof data.tag === 'string' ? normalizeClanTag(data.tag) : '';
  if (typeof data.id !== 'string' || data.id === '' || clanNameError(name) || clanTagError(tag)) return null;
  const weeklyRaw = typeof data.weekly === 'object' && data.weekly !== null ? (data.weekly as Record<string, unknown>) : {};
  const isWeek = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-W\d{2}$/.test(value);
  const count = (value: unknown) =>
    typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(10_000_000, Math.floor(value))) : 0;
  const founder = data.founder === true;
  if (!founder && !demoDef(data.id)) return null;
  return {
    id: data.id,
    name,
    tag,
    color: isClanColor(data.color) ? data.color : CLAN_COLORS[0].id,
    minRating: Math.max(0, Math.min(CLAN.maxMinRating, count(data.minRating))),
    founder,
    weekly: {
      week: isWeek(weeklyRaw.week) ? weeklyRaw.week : '2000-W01',
      points: count(weeklyRaw.points),
      prevWeek: isWeek(weeklyRaw.prevWeek) ? weeklyRaw.prevWeek : null,
      prevPoints: count(weeklyRaw.prevPoints),
    },
  };
}
