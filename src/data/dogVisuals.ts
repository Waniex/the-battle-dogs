import type { DogForm, DogId } from '../game/types';

/**
 * Deklarative Aussehens-Profile aller Hunde in ihren drei Entwicklungsstufen (normal, evolved, true).
 * Ein Profil beschreibt Körperbau, Farben, Ohren, Größe, Zubehör-Ebenen, Aura und Schatten-Modus;
 * der DogRenderer setzt daraus Kampf-Sprite und Menü-Avatar gleichermaßen zusammen.
 *
 * Die Werte geben das bestehende Aussehen exakt wieder: Farben aus den Sprites, Größe aus der Sprite-Höhe
 * (Standardhund = 64 px), True-Form-Aura in der Farbe aus TRUE_FORMS.
 */

/** Körperbau, auf dem Beine, Ohren, Schwanz und Zubehör sitzen. */
export type DogBodyShape =
  | 'dachshund'
  | 'pug'
  | 'greyhound'
  | 'poodle'
  | 'st_bernard'
  | 'chihuahua'
  | 'shiba'
  | 'dalmatian'
  | 'husky'
  | 'cerberus'
  | 'anubis'
  | 'fenrir'
  | 'golden_guard'
  | 'terrier'
  | 'mastiff'
  | 'spitz'
  | 'sabertooth'
  | 'mammoth'
  | 'raptor'
  | 'trex'
  | 'pinscher'
  | 'standard';

export type DogEarStyle = 'floppy' | 'pointy' | 'curly' | 'long';

/**
 * Zubehör als eigene, einzeln schaltbare Canvas-Ebene. Fehlt eine Ebene im Profil, zeichnet der Körper sie nicht;
 * die Reihenfolge im Profil folgt der Zeichenreihenfolge (hinten zuerst). Feste Rassen-Merkmale wie Schal,
 * Katana oder Stoßzähne gehören zum Körperbau.
 */
export type DogAccessory =
  // Evolutions- und True-Form-Ebenen
  | 'hotdog_bun'
  | 'knight_helm'
  | 'neon_visor'
  | 'mohawk_guitar'
  | 'gold_crown'
  | 'ninja_mask'
  | 'samurai_helm'
  | 'fire_helm'
  | 'ice_crown'
  | 'fire_mane'
  | 'angel_wings'
  | 'cosmic_halo'
  | 'royal_cape'
  // Grundausstattung und weitere Ebenen der einzelnen Rassen
  | 'pot_helm'
  | 'speed_trails'
  | 'pompom_bow'
  | 'emperor_barrel'
  | 'throwing_stars'
  | 'shogun_banner'
  | 'glowing_katana'
  | 'hose_nozzle'
  | 'flame_tail'
  | 'snowflake_aura'
  | 'platinum_armor'
  | 'double_lightning'
  | 'granite_armor'
  | 'tornado'
  | 'ice_crust'
  | 'snow_cover'
  | 'feather_crest'
  | 'lava_cracks'
  | 'circuit_lines'
  | 'sun_disc'
  | 'rune_glow'
  | 'shadow_smoke';

export interface DogVisualProfile {
  bodyShape: DogBodyShape;
  /** Hauptfarbe des Fells (bzw. Panzers, Kostüms). */
  primaryColor: string;
  /** Zweitfarbe: Abzeichen, Maske, Schattierung. */
  secondaryColor: string;
  eyeColor: string;
  earStyle: DogEarStyle;
  /** Größe relativ zum Standardhund (64 px Sprite-Höhe). */
  scale: number;
  accessories: ReadonlyArray<DogAccessory>;
  /** Leuchtaura der Evolutions- und True-Form-Stufen; null ohne Aura. */
  auraColor: string | null;
  /** Verrückter Hund: dunkler Schatten-Shader und leuchtend violette Augen. */
  isCrazed: boolean;
}

/** Augenfarbe der normalen Hunde (Pupille in Outline-Farbe). */
const EYE = '#2b2118';
/** Goldene Aura aller Evolutionsformen. */
const EVOLVED_AURA = '#ffe066';
/** Leuchtende Augen der Verrückten Hunde. */
const CRAZED_EYE = '#e599f7';
/** Die True Form legt Flügel und Heiligenschein über die Evolutionsform. */
const TRUE_FORM_LAYERS: ReadonlyArray<DogAccessory> = ['angel_wings', 'cosmic_halo'];

/** Was alle drei Stufen eines Hundes teilen. */
interface BreedBase {
  bodyShape: DogBodyShape;
  earStyle: DogEarStyle;
  scale: number;
  isCrazed?: boolean;
}

/** Was sich je Stufe unterscheidet. */
interface StageLook {
  primaryColor: string;
  secondaryColor: string;
  eyeColor: string;
  accessories: ReadonlyArray<DogAccessory>;
  auraColor: string | null;
}

/**
 * Die drei Stufen eines Hundes. Die True Form trägt Farben und Zubehör der Evolution, darüber Flügel und
 * Heiligenschein, und leuchtet in ihrer eigenen Aura-Farbe.
 */
function breed(
  base: BreedBase,
  normal: StageLook,
  evolved: StageLook,
  trueAura: string,
): Record<DogForm, DogVisualProfile> {
  const shared = {
    bodyShape: base.bodyShape,
    earStyle: base.earStyle,
    scale: base.scale,
    isCrazed: base.isCrazed ?? false,
  };
  return {
    normal: { ...shared, ...normal },
    evolved: { ...shared, ...evolved },
    true: {
      ...shared,
      ...evolved,
      accessories: [...evolved.accessories, ...TRUE_FORM_LAYERS],
      auraColor: trueAura,
    },
  };
}

/** Verrückter Hund: Körper und Zubehör seines Basis-Hundes als Schatten-Silhouette mit violettem Rauch. */
function crazed(base: Record<DogForm, DogVisualProfile>, trueAura: string): Record<DogForm, DogVisualProfile> {
  const shadow = (profile: DogVisualProfile, auraColor: string | null): DogVisualProfile => ({
    ...profile,
    eyeColor: CRAZED_EYE,
    accessories: ['shadow_smoke', ...profile.accessories],
    auraColor,
    isCrazed: true,
  });
  const trueShadow = shadow(base.evolved, trueAura);
  return {
    normal: shadow(base.normal, null),
    evolved: shadow(base.evolved, EVOLVED_AURA),
    true: {
      ...trueShadow,
      accessories: [...trueShadow.accessories, ...TRUE_FORM_LAYERS],
    },
  };
}

const DACKEL = breed(
  { bodyShape: 'dachshund', earStyle: 'long', scale: 0.59 },
  {
    primaryColor: '#a8632f',
    secondaryColor: '#6e3d1a',
    eyeColor: EYE,
    accessories: [],
    auraColor: null,
  },
  {
    primaryColor: '#a8632f',
    secondaryColor: '#6e3d1a',
    eyeColor: EYE,
    accessories: ['hotdog_bun'],
    auraColor: EVOLVED_AURA,
  },
  '#ffd43b',
);

const MOPS = breed(
  { bodyShape: 'pug', earStyle: 'floppy', scale: 1 },
  {
    primaryColor: '#e6c88f',
    secondaryColor: '#4a3728',
    eyeColor: EYE,
    accessories: ['pot_helm'],
    auraColor: null,
  },
  {
    primaryColor: '#e6c88f',
    secondaryColor: '#4a3728',
    eyeColor: EYE,
    accessories: ['knight_helm'],
    auraColor: EVOLVED_AURA,
  },
  '#74c0fc',
);

const WINDHUND = breed(
  { bodyShape: 'greyhound', earStyle: 'floppy', scale: 1 },
  {
    primaryColor: '#c3c7d1',
    secondaryColor: '#8f95a3',
    eyeColor: EYE,
    accessories: [],
    auraColor: null,
  },
  {
    primaryColor: '#c3c7d1',
    secondaryColor: '#8f95a3',
    eyeColor: EYE,
    accessories: ['speed_trails', 'neon_visor'],
    auraColor: EVOLVED_AURA,
  },
  '#22d3ee',
);

export const DOG_VISUALS: Readonly<Record<DogId, Readonly<Record<DogForm, DogVisualProfile>>>> = {
  dackel: DACKEL,
  mops: MOPS,
  windhund: WINDHUND,
  pudel: breed(
    { bodyShape: 'poodle', earStyle: 'curly', scale: 1.16 },
    {
      primaryColor: '#fff0f6',
      secondaryColor: '#fcc2d7',
      eyeColor: EYE,
      accessories: ['pompom_bow'],
      auraColor: null,
    },
    {
      primaryColor: '#fff0f6',
      secondaryColor: '#fcc2d7',
      eyeColor: EYE,
      accessories: ['mohawk_guitar'],
      auraColor: EVOLVED_AURA,
    },
    '#f783ac',
  ),
  bernhardiner: breed(
    { bodyShape: 'st_bernard', earStyle: 'floppy', scale: 1.34 },
    {
      primaryColor: '#fff8f0',
      secondaryColor: '#b5651d',
      eyeColor: EYE,
      accessories: [],
      auraColor: null,
    },
    {
      primaryColor: '#fff8f0',
      secondaryColor: '#b5651d',
      eyeColor: EYE,
      accessories: ['royal_cape', 'emperor_barrel', 'gold_crown'],
      auraColor: EVOLVED_AURA,
    },
    '#a5d8ff',
  ),
  chihuahua: breed(
    { bodyShape: 'chihuahua', earStyle: 'pointy', scale: 0.81 },
    {
      primaryColor: '#e8b878',
      secondaryColor: '#c48d4a',
      eyeColor: EYE,
      accessories: [],
      auraColor: null,
    },
    {
      primaryColor: '#4a4458',
      secondaryColor: '#2f2a3a',
      eyeColor: EYE,
      accessories: ['throwing_stars', 'ninja_mask'],
      auraColor: EVOLVED_AURA,
    },
    '#b197fc',
  ),
  shiba: breed(
    { bodyShape: 'shiba', earStyle: 'pointy', scale: 1.16 },
    {
      primaryColor: '#e8943a',
      secondaryColor: '#fff1dc',
      eyeColor: EYE,
      accessories: [],
      auraColor: null,
    },
    {
      primaryColor: '#e8943a',
      secondaryColor: '#fff1dc',
      eyeColor: EYE,
      accessories: ['shogun_banner', 'samurai_helm', 'glowing_katana'],
      auraColor: EVOLVED_AURA,
    },
    '#ff922b',
  ),
  dalmatiner: breed(
    { bodyShape: 'dalmatian', earStyle: 'floppy', scale: 1.09 },
    {
      primaryColor: '#ffffff',
      secondaryColor: '#212529',
      eyeColor: EYE,
      accessories: ['hose_nozzle'],
      auraColor: null,
    },
    {
      primaryColor: '#ffffff',
      secondaryColor: '#212529',
      eyeColor: EYE,
      accessories: ['flame_tail', 'fire_helm'],
      auraColor: EVOLVED_AURA,
    },
    '#ff6b35',
  ),
  husky: breed(
    { bodyShape: 'husky', earStyle: 'pointy', scale: 1.28 },
    {
      primaryColor: '#868e96',
      secondaryColor: '#f8f9fa',
      eyeColor: EYE,
      accessories: [],
      auraColor: null,
    },
    {
      primaryColor: '#868e96',
      secondaryColor: '#f8f9fa',
      eyeColor: EYE,
      accessories: ['snowflake_aura', 'ice_crown'],
      auraColor: EVOLVED_AURA,
    },
    '#63e6be',
  ),
  cerberus: breed(
    { bodyShape: 'cerberus', earStyle: 'pointy', scale: 1.44 },
    {
      primaryColor: '#6b2f2f',
      secondaryColor: '#9c5746',
      eyeColor: '#ffd43b',
      accessories: [],
      auraColor: null,
    },
    {
      primaryColor: '#6b2f2f',
      secondaryColor: '#9c5746',
      eyeColor: '#ff8787',
      accessories: ['flame_tail', 'fire_mane'],
      auraColor: EVOLVED_AURA,
    },
    '#e03131',
  ),
  goldwachhund: breed(
    { bodyShape: 'golden_guard', earStyle: 'pointy', scale: 1.19 },
    {
      primaryColor: '#f2c14e',
      secondaryColor: '#b8860b',
      eyeColor: EYE,
      accessories: [],
      auraColor: null,
    },
    {
      primaryColor: '#f2c14e',
      secondaryColor: '#b8860b',
      eyeColor: EYE,
      accessories: ['platinum_armor'],
      auraColor: EVOLVED_AURA,
    },
    '#fff3bf',
  ),
  donnerterrier: breed(
    { bodyShape: 'terrier', earStyle: 'floppy', scale: 1.13 },
    {
      primaryColor: '#f1e3c4',
      secondaryColor: '#8d6e46',
      eyeColor: EYE,
      accessories: [],
      auraColor: null,
    },
    {
      primaryColor: '#f1e3c4',
      secondaryColor: '#8d6e46',
      eyeColor: '#ffe066',
      accessories: ['double_lightning'],
      auraColor: EVOLVED_AURA,
    },
    '#ffe066',
  ),
  felsdogge: breed(
    { bodyShape: 'mastiff', earStyle: 'floppy', scale: 1.31 },
    {
      primaryColor: '#8a8f98',
      secondaryColor: '#5c6168',
      eyeColor: EYE,
      accessories: [],
      auraColor: null,
    },
    {
      primaryColor: '#8a8f98',
      secondaryColor: '#5c6168',
      eyeColor: EYE,
      accessories: ['granite_armor'],
      auraColor: EVOLVED_AURA,
    },
    '#ced4da',
  ),
  sturmspitz: breed(
    { bodyShape: 'spitz', earStyle: 'pointy', scale: 1.22 },
    {
      primaryColor: '#f8f9fa',
      secondaryColor: '#a5d8ff',
      eyeColor: EYE,
      accessories: [],
      auraColor: null,
    },
    {
      primaryColor: '#f8f9fa',
      secondaryColor: '#a5d8ff',
      eyeColor: EYE,
      accessories: ['tornado'],
      auraColor: EVOLVED_AURA,
    },
    '#99e9f2',
  ),
  saebelzahn: breed(
    { bodyShape: 'sabertooth', earStyle: 'floppy', scale: 1.03 },
    {
      primaryColor: '#e8913a',
      secondaryColor: '#8a4b14',
      eyeColor: EYE,
      accessories: [],
      auraColor: null,
    },
    {
      primaryColor: '#c9a27e',
      secondaryColor: '#8a4b14',
      eyeColor: EYE,
      accessories: ['ice_crust'],
      auraColor: EVOLVED_AURA,
    },
    '#ffa94d',
  ),
  mammut: breed(
    { bodyShape: 'mammoth', earStyle: 'long', scale: 1.5 },
    {
      primaryColor: '#5b3a29',
      secondaryColor: '#3b2418',
      eyeColor: EYE,
      accessories: [],
      auraColor: null,
    },
    {
      primaryColor: '#5b3a29',
      secondaryColor: '#3b2418',
      eyeColor: EYE,
      accessories: ['snow_cover'],
      auraColor: EVOLVED_AURA,
    },
    '#a5d8ff',
  ),
  raptor: breed(
    { bodyShape: 'raptor', earStyle: 'pointy', scale: 1.03 },
    {
      primaryColor: '#66a80f',
      secondaryColor: '#94d82d',
      eyeColor: EYE,
      accessories: [],
      auraColor: null,
    },
    {
      primaryColor: '#2f9e44',
      secondaryColor: '#94d82d',
      eyeColor: EYE,
      accessories: ['feather_crest'],
      auraColor: EVOLVED_AURA,
    },
    '#8ce99a',
  ),
  trex: breed(
    { bodyShape: 'trex', earStyle: 'floppy', scale: 1.56 },
    {
      primaryColor: '#37b24d',
      secondaryColor: '#ffe8cc',
      eyeColor: '#ffd43b',
      accessories: [],
      auraColor: null,
    },
    {
      primaryColor: '#3d2b24',
      secondaryColor: '#ffe8cc',
      eyeColor: '#ff922b',
      accessories: ['lava_cracks'],
      auraColor: EVOLVED_AURA,
    },
    '#ff6b6b',
  ),
  cyberpinscher: breed(
    { bodyShape: 'pinscher', earStyle: 'pointy', scale: 1.19 },
    {
      primaryColor: '#212529',
      secondaryColor: '#b5651d',
      eyeColor: '#22d3ee',
      accessories: [],
      auraColor: null,
    },
    {
      primaryColor: '#212529',
      secondaryColor: '#b5651d',
      eyeColor: '#da77f2',
      accessories: ['circuit_lines'],
      auraColor: EVOLVED_AURA,
    },
    '#4dabf7',
  ),
  anubis: breed(
    { bodyShape: 'anubis', earStyle: 'long', scale: 1.94 },
    {
      primaryColor: '#1b1f3b',
      secondaryColor: '#fcc419',
      eyeColor: '#bac8ff',
      accessories: [],
      auraColor: null,
    },
    {
      primaryColor: '#1b1f3b',
      secondaryColor: '#fcc419',
      eyeColor: '#bac8ff',
      accessories: ['sun_disc'],
      auraColor: EVOLVED_AURA,
    },
    '#748ffc',
  ),
  fenrir: breed(
    { bodyShape: 'fenrir', earStyle: 'pointy', scale: 1.53 },
    {
      primaryColor: '#495057',
      secondaryColor: '#868e96',
      eyeColor: '#22d3ee',
      accessories: [],
      auraColor: null,
    },
    {
      primaryColor: '#495057',
      secondaryColor: '#868e96',
      eyeColor: '#ff6b35',
      accessories: ['rune_glow'],
      auraColor: EVOLVED_AURA,
    },
    '#22d3ee',
  ),
  crazed_dackel: crazed(DACKEL, '#9775fa'),
  crazed_mops: crazed(MOPS, '#845ef7'),
  crazed_windhund: crazed(WINDHUND, '#b197fc'),
};

/** Aussehen eines Hundes in einer Entwicklungsstufe. */
export function dogVisual(id: DogId, form: DogForm): DogVisualProfile {
  return DOG_VISUALS[id][form];
}
