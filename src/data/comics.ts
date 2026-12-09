import type { DogForm, DogId, EnemyId, StageId, WorldNumber } from '../game/types';

/**
 * Story-Comics: drei kurze Comic-Intros mit je drei Panels. Sie starten beim ersten Betreten ihrer Stage von selbst
 * (der dritte auch nach der ersten Alpha-Wiedergeburt) und lassen sich auf der Weltkarte jederzeit wieder ansehen.
 */

export type ComicId = 'bone-heist' | 'moon-laser' | 'alpha-portal';

export const COMIC_ORDER: ReadonlyArray<ComicId> = ['bone-heist', 'moon-laser', 'alpha-portal'];

/** Kulisse eines Panels; das Comic-Fenster zeichnet sie auf dem Canvas. */
export type ComicBackdrop = 'garden' | 'street' | 'moon' | 'earthNight' | 'temple' | 'portal';

/** Eine Figur im Panel: Position in Prozent der Panel-Breite und -Höhe (Fußpunkt), Größe als Faktor. */
export interface ComicActor {
  kind: DogId | EnemyId;
  form?: DogForm;
  x: number;
  y: number;
  size: number;
  /** Nach links schauen (Hunde schauen sonst nach rechts, Gegner nach links). */
  flip?: boolean;
  /** Hüpfen im Takt, z. B. bei aufgeregten Hunden. */
  bounce?: boolean;
}

/** Requisiten, die keine Einheit sind. */
export type ComicPropKind = 'giantBone' | 'moonLaser' | 'redDot' | 'portal' | 'rocket' | 'suctionLines';

export interface ComicProp {
  kind: ComicPropKind;
  x: number;
  y: number;
  size: number;
}

export interface ComicBubble {
  /** Name über der Sprechblase. */
  speaker: string;
  text: string;
  /** Mittelpunkt der Blase in Prozent. */
  x: number;
  y: number;
  /** Zielpunkt des Blasen-Schwänzchens in Prozent (Mund der Figur). */
  tailX: number;
  tailY: number;
  /** Gezackte Schrei-Blase statt runder Sprechblase. */
  shout?: boolean;
}

export interface ComicSoundWord {
  text: string;
  x: number;
  y: number;
  /** Drehung in Grad. */
  angle: number;
  color: string;
  size: number;
}

export interface ComicPanel {
  backdrop: ComicBackdrop;
  /** Erzähltext im gelben Kasten oben links. */
  caption: string;
  actors: ReadonlyArray<ComicActor>;
  props: ReadonlyArray<ComicProp>;
  bubbles: ReadonlyArray<ComicBubble>;
  sounds: ReadonlyArray<ComicSoundWord>;
}

export interface ComicDef {
  id: ComicId;
  title: string;
  /** Kapitel-Zeile unter dem Titel. */
  chapter: string;
  panels: readonly [ComicPanel, ComicPanel, ComicPanel];
}

export const COMICS: Record<ComicId, ComicDef> = {
  'bone-heist': {
    id: 'bone-heist',
    title: 'Der große Knochenraub',
    chapter: 'Kapitel 1 · Welten 1 bis 5',
    panels: [
      {
        backdrop: 'garden',
        caption: 'Ein sonniger Morgen im Hundegarten. Nach drei Jahren Bauzeit ist er endlich fertig ...',
        actors: [
          { kind: 'dackel', x: 22, y: 88, size: 1, bounce: true },
          { kind: 'mops', x: 40, y: 90, size: 1.05 },
          { kind: 'windhund', x: 89, y: 88, size: 1, flip: true, bounce: true },
        ],
        props: [{ kind: 'giantBone', x: 62, y: 80, size: 1.05 }],
        bubbles: [
          {
            speaker: 'Mops-Tank',
            text: 'Der Riesen-Kauknochen! Groß genug für das ganze Rudel!',
            x: 34,
            y: 32,
            tailX: 40,
            tailY: 66,
          },
        ],
        sounds: [{ text: 'WUFF!', x: 82, y: 30, angle: 12, color: '#f59e0b', size: 1 }],
      },
      {
        backdrop: 'garden',
        caption: 'Doch plötzlich rollt etwas Brummendes durch die Hecke ...',
        actors: [
          { kind: 'saugroboter', x: 78, y: 92, size: 2.1 },
          { kind: 'dackel', x: 16, y: 88, size: 0.95 },
          { kind: 'mops', x: 32, y: 90, size: 1 },
        ],
        props: [
          { kind: 'suctionLines', x: 58, y: 74, size: 1 },
          { kind: 'giantBone', x: 52, y: 70, size: 0.8 },
        ],
        bubbles: [
          {
            speaker: 'Dackel',
            text: 'HEY! Das ist UNSER Knochen, du Staubschlucker!',
            x: 28,
            y: 30,
            tailX: 17,
            tailY: 66,
            shout: true,
          },
        ],
        sounds: [
          { text: 'BRUMMM!', x: 76, y: 28, angle: -10, color: '#38bdf8', size: 1.1 },
          { text: 'SCHLÜRF!', x: 56, y: 52, angle: 8, color: '#a78bfa', size: 0.8 },
        ],
      },
      {
        backdrop: 'street',
        caption: 'Der Saugroboter verschluckt den Knochen und braust zu seinem Herrn. Der Hundekrieg beginnt!',
        actors: [
          { kind: 'oberkater', x: 68, y: 86, size: 1.2 },
          { kind: 'saugroboter', x: 88, y: 93, size: 1.5 },
          { kind: 'windhund', x: 16, y: 90, size: 1, bounce: true },
        ],
        props: [],
        bubbles: [
          {
            speaker: 'Der Ober-Kater',
            text: 'Der Knochen gehört jetzt dem Katzen-Imperium! Holt ihn euch doch!',
            x: 40,
            y: 34,
            tailX: 62,
            tailY: 54,
          },
        ],
        sounds: [{ text: 'MIAU-HAHA!', x: 74, y: 22, angle: 8, color: '#ef4444', size: 0.9 }],
      },
    ],
  },
  'moon-laser': {
    id: 'moon-laser',
    title: 'Der Laserpointer im Orbit',
    chapter: 'Kapitel 2 · Welt 6',
    panels: [
      {
        backdrop: 'moon',
        caption: 'Währenddessen auf der Rückseite des Mondes: Das Katzen-Imperium baut heimlich ...',
        actors: [
          { kind: 'imperator', x: 30, y: 90, size: 1.15 },
          { kind: 'cyberkater', x: 52, y: 92, size: 0.9, flip: true },
        ],
        props: [{ kind: 'moonLaser', x: 76, y: 88, size: 1.2 }],
        bubbles: [
          {
            speaker: 'Imperator-Kater',
            text: 'Schneller! Der größte Laserpointer des Universums muss bis Dienstag fertig sein!',
            x: 36,
            y: 26,
            tailX: 30,
            tailY: 54,
          },
        ],
        sounds: [{ text: 'KLONG!', x: 78, y: 26, angle: 14, color: '#facc15', size: 1 }],
      },
      {
        backdrop: 'earthNight',
        caption: 'Ein roter Punkt erscheint auf der Erde. Jeder Hund in der Stadt verliert sofort den Verstand.',
        actors: [
          { kind: 'windhund', x: 22, y: 90, size: 1, bounce: true },
          { kind: 'dackel', x: 40, y: 90, size: 0.95, bounce: true },
          { kind: 'pudel', x: 84, y: 90, size: 1, flip: true, bounce: true },
        ],
        props: [{ kind: 'redDot', x: 62, y: 88, size: 1 }],
        bubbles: [
          {
            speaker: 'Windhund',
            text: 'DER PUNKT! ICH MUSS DEN PUNKT HABEN! WARUM KANN ICH IHN NICHT FANGEN?!',
            x: 34,
            y: 30,
            tailX: 22,
            tailY: 64,
            shout: true,
          },
        ],
        sounds: [{ text: 'ZZZAPP!', x: 72, y: 50, angle: -12, color: '#ef4444', size: 1.1 }],
      },
      {
        backdrop: 'earthNight',
        caption: 'Shiba-Samurai hat genug. Aus Umzugskartons entsteht der erste Hunde-Raumgleiter.',
        actors: [
          { kind: 'shiba', x: 24, y: 90, size: 1.1 },
          { kind: 'mops', x: 40, y: 90, size: 1, bounce: true },
        ],
        props: [{ kind: 'rocket', x: 78, y: 92, size: 1 }],
        bubbles: [
          {
            speaker: 'Shiba-Samurai',
            text: 'Rudel, einsteigen! Wir holen uns den Mond zurück!',
            x: 32,
            y: 28,
            tailX: 24,
            tailY: 62,
          },
        ],
        sounds: [
          { text: 'WUFF! WUFF!', x: 44, y: 52, angle: -6, color: '#f59e0b', size: 0.7 },
          { text: 'WUSCHHH!', x: 66, y: 28, angle: 10, color: '#fb923c', size: 0.95 },
        ],
      },
    ],
  },
  'alpha-portal': {
    id: 'alpha-portal',
    title: 'Das Portal der Ur-Göttin',
    chapter: 'Kapitel 3 · Alpha-Dimension',
    panels: [
      {
        backdrop: 'temple',
        caption: 'Tief in einem vergessenen Tempel erwacht etwas sehr Altes und sehr Flauschiges ...',
        actors: [{ kind: 'bastetomega', x: 60, y: 92, size: 1.05 }],
        props: [],
        bubbles: [
          {
            speaker: 'Bastet-Omega',
            text: 'Dieses Universum ist mir als Kratzbaum zu klein geworden. Zeit für ein größeres.',
            x: 32,
            y: 26,
            tailX: 52,
            tailY: 44,
          },
        ],
        sounds: [{ text: 'MIAU-HAHA!', x: 80, y: 42, angle: 10, color: '#c084fc', size: 0.85 }],
      },
      {
        backdrop: 'portal',
        caption: 'Mit einem einzigen Krallenhieb reißt sie ein Loch in die Wirklichkeit.',
        actors: [{ kind: 'cerberus', x: 20, y: 92, size: 1.4 }],
        props: [{ kind: 'portal', x: 64, y: 54, size: 1.2 }],
        bubbles: [
          {
            speaker: 'Cerberus-Welpe',
            text: 'Kopf eins sagt: Gefährlich. Kopf zwei sagt: Spannend. Kopf drei hat Hunger.',
            x: 30,
            y: 24,
            tailX: 20,
            tailY: 62,
          },
        ],
        sounds: [{ text: 'WOOOSCH!', x: 70, y: 88, angle: -8, color: '#a78bfa', size: 1.1 }],
      },
      {
        backdrop: 'portal',
        caption: 'Das Rudel zögert keine Sekunde. Auf in die Alpha-Dimension!',
        actors: [
          { kind: 'anubis', x: 22, y: 92, size: 1.05 },
          { kind: 'dackel', form: 'true', x: 40, y: 90, size: 0.95, bounce: true },
          { kind: 'mops', form: 'evolved', x: 54, y: 92, size: 1, bounce: true },
        ],
        props: [{ kind: 'portal', x: 82, y: 54, size: 1 }],
        bubbles: [
          {
            speaker: 'Kosmischer Anubis-Wächter',
            text: 'Alpha-Rudel, mir nach! Und niemand schnüffelt am Portal!',
            x: 34,
            y: 24,
            tailX: 22,
            tailY: 58,
          },
        ],
        sounds: [{ text: 'WUFF!', x: 66, y: 46, angle: 14, color: '#f59e0b', size: 1.2 }],
      },
    ],
  },
};

/** Stages, deren erstes Betreten den Comic von selbst startet. */
export const COMIC_TRIGGER_STAGE: Record<ComicId, StageId> = {
  'bone-heist': 'w1-1',
  'moon-laser': 'w6-1',
  'alpha-portal': 'w7-1',
};

/** Comic, der beim ersten Betreten dieser Stage startet; null für alle anderen Stages. */
export function comicForStage(stage: StageId): ComicId | null {
  return COMIC_ORDER.find((id) => COMIC_TRIGGER_STAGE[id] === stage) ?? null;
}

/** Story-Comic eines Weltkarten-Kapitels: Welten 1 bis 5, Welt 6, Alpha-Dimension. */
export function comicForWorld(world: WorldNumber): ComicId {
  if (world <= 5) return 'bone-heist';
  if (world === 6) return 'moon-laser';
  return 'alpha-portal';
}

export function isComicId(value: unknown): value is ComicId {
  return typeof value === 'string' && (COMIC_ORDER as ReadonlyArray<string>).includes(value);
}
