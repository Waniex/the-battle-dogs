import { dogVisual, type DogAccessory, type DogBodyShape, type DogVisualProfile } from '../data/dogVisuals';
import { CRAZED_BASE } from './config';
import type { CrazedDogId, DogId, UnitKind } from './types';

/**
 * Prozedurale Sprites. Jede Figur wird mit Blick nach rechts gezeichnet,
 * der Ursprung liegt mittig zwischen den Pfoten auf Bodenhöhe (y nach oben negativ).
 */

const OUTLINE = '#2b2118';

export interface SpritePose {
  /** Fortlaufende Zeit in Sekunden, treibt Wackeln und Details an. */
  time: number;
  /** true, solange die Figur läuft (Beine schwingen). */
  moving: boolean;
  /** Aussehen eines Hundes (Farben, Augen, Zubehör-Ebenen) aus seinem Profil; Gegner brauchen keins. */
  look?: DogLook;
}

/** Zeichenfertige Form eines DogVisualProfile: Zubehör als Set für schnelle Abfragen in jedem Frame. */
export interface DogLook {
  primaryColor: string;
  secondaryColor: string;
  eyeColor: string;
  layers: ReadonlySet<DogAccessory>;
}

/** Alle Figuren außer den Hunden; Hunde zeichnet der DogRenderer. */
export type EnemySpriteKind = Exclude<UnitKind, DogId>;

type Ctx = CanvasRenderingContext2D;

const LOOKS = new WeakMap<DogVisualProfile, DogLook>();

/** Profil als DogLook, pro Profil nur einmal aufgebaut. */
export function lookOf(profile: DogVisualProfile): DogLook {
  let look = LOOKS.get(profile);
  if (!look) {
    look = {
      primaryColor: profile.primaryColor,
      secondaryColor: profile.secondaryColor,
      eyeColor: profile.eyeColor,
      layers: new Set(profile.accessories),
    };
    LOOKS.set(profile, look);
  }
  return look;
}

/** Neutrales Aussehen, falls ein Rassen-Körper ohne Profil gezeichnet wird: graues Fell, kein Zubehör. */
const NO_LOOK: DogLook = {
  primaryColor: '#c3c7d1',
  secondaryColor: '#8f95a3',
  eyeColor: '#2b2118',
  layers: new Set(),
};

function dogLook(pose: SpritePose): DogLook {
  return pose.look ?? NO_LOOK;
}

/** Ist diese Zubehör-Ebene im Profil des Hundes eingetragen? */
function has(pose: SpritePose, layer: DogAccessory): boolean {
  return dogLook(pose).layers.has(layer);
}

function ellipse(ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string, rotation = 0): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
}

function dot(ctx: Ctx, x: number, y: number, r: number, fill: string): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

/** Bein als dicke Linie mit Outline; swing verschiebt die Pfote nach vorn/hinten. */
function leg(ctx: Ctx, x: number, topY: number, swing: number, width: number, color: string): void {
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, topY);
  ctx.lineTo(x + swing, -width / 2);
  ctx.lineWidth = width + 4;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function curve(ctx: Ctx, points: [number, number, number, number, number, number], width: number, color: string): void {
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  ctx.quadraticCurveTo(points[2], points[3], points[4], points[5]);
  ctx.lineWidth = width + 4;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function eye(ctx: Ctx, x: number, y: number, r: number, pupil = OUTLINE): void {
  dot(ctx, x, y, r, '#ffffff');
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  dot(ctx, x + r * 0.3, y, r * 0.5, pupil);
}

/** Wackelnde Ohren: Drehwinkel-Versatz, beim Laufen im Schritttakt, im Stand nur ein leichtes Zucken. */
function earFlop(pose: SpritePose, speed = 14, amount = 0.22): number {
  return pose.moving ? Math.sin(pose.time * speed) * amount : Math.sin(pose.time * 2.5) * amount * 0.25;
}

/** Schwanzwedeln in Pixeln; beim Laufen schneller. */
function tailWag(pose: SpritePose, speed = 10, amount = 4): number {
  return Math.sin(pose.time * speed * (pose.moving ? 1.4 : 1)) * amount;
}

/** Leuchtendes Element (Augen, Klinge, Blaulicht) mit weichem Schein. */
function glowing(ctx: Ctx, color: string, blur: number, draw: () => void): void {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  draw();
  ctx.restore();
}

/** Kleiner vierzackiger Wurfstern. */
function throwingStar(ctx: Ctx, x: number, y: number, size: number, rotation: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? size : size * 0.3;
    const angle = (i / 8) * Math.PI * 2;
    ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  ctx.closePath();
  ctx.fillStyle = '#adb5bd';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  dot(ctx, 0, 0, size * 0.22, OUTLINE);
  ctx.restore();
}

/** Sechsarmige Schneeflocke als Linienzeichnung. */
function snowflake(ctx: Ctx, x: number, y: number, size: number, rotation: number, alpha: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.globalAlpha *= alpha;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const ax = Math.cos(angle);
    const ay = Math.sin(angle);
    ctx.moveTo(0, 0);
    ctx.lineTo(ax * size, ay * size);
    // Seitenzweige
    const bx = ax * size * 0.6;
    const by = ay * size * 0.6;
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(angle + 0.8) * size * 0.3, by + Math.sin(angle + 0.8) * size * 0.3);
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(angle - 0.8) * size * 0.3, by + Math.sin(angle - 0.8) * size * 0.3);
  }
  // Blauer Rand unter weißem Kern, damit die Flocke auf jedem Hintergrund sichtbar bleibt
  ctx.strokeStyle = '#339af0';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = '#e7f5ff';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawDackel(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 16) * 5 : 0;
  const wag = tailWag(pose, 12, 4);
  const fur = dogLook(pose).primaryColor;
  const dark = dogLook(pose).secondaryColor;

  leg(ctx, -15, -12, -swing, 5, dark);
  leg(ctx, 15, -12, swing, 5, dark);
  curve(ctx, [-22, -18, -30, -24, -33 + wag * 0.3, -32 + wag], 3, fur);
  // Hotdog-Dackel: obere Brötchenhälfte hinter dem Körper
  if (has(pose, 'hotdog_bun')) ellipse(ctx, 0, -24, 24, 8, '#e8b04a');
  ellipse(ctx, 0, -17, 25, 9, fur);
  if (has(pose, 'hotdog_bun')) {
    // Senf-Zickzack und untere Brötchenhälfte
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) ctx.lineTo(-18 + i * 4.5, -21 + (i % 2 === 0 ? -2.5 : 2.5));
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#ffd43b';
    ctx.stroke();
    ellipse(ctx, -2, -10, 22, 5.5, '#f0c36a');
  }
  leg(ctx, -19, -12, swing, 5, fur);
  leg(ctx, 11, -12, -swing, 5, fur);
  ellipse(ctx, 33, -22, 8, 4.5, fur);
  ellipse(ctx, 24, -25, 9.5, 9, fur);
  ellipse(ctx, 20, -21, 4.5, 9.5, dark, 0.25 + earFlop(pose, 16));
  dot(ctx, 40, -23, 2.6, OUTLINE);
  eye(ctx, 28, -28, 2.8, dogLook(pose).eyeColor);
}

function drawMops(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 9) * 4 : 0;
  const fur = dogLook(pose).primaryColor;
  const mask = dogLook(pose).secondaryColor;

  leg(ctx, -10, -10, -swing, 7, '#c9a96c');
  leg(ctx, 12, -10, swing, 7, '#c9a96c');
  // Ringelschwanz, wippt beim Laufen
  const curl = tailWag(pose, 9, 0.25);
  ctx.beginPath();
  ctx.arc(-21, -32, 6, 0.4 + curl, Math.PI * 1.9 + curl);
  ctx.lineWidth = 7;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = fur;
  ctx.stroke();
  ellipse(ctx, 0, -22, 21, 17, fur);
  leg(ctx, -14, -10, swing, 7, fur);
  leg(ctx, 8, -10, -swing, 7, fur);
  // Kopf mit Maske
  ellipse(ctx, 15, -37, 14, 13, fur);
  ellipse(ctx, 23, -33, 8, 7, mask);
  ellipse(ctx, 5, -46, 5, 6.5, mask, -0.5 + earFlop(pose, 9));
  eye(ctx, 16, -40, 4, dogLook(pose).eyeColor);
  dot(ctx, 29, -35, 2.4, '#000000');
  if (has(pose, 'knight_helm')) {
    // Ritter-Mops: Blecheimer-Helm mit Sehschlitz, Henkel und Federbusch
    curve(ctx, [10, -64, 4, -76, -6, -70], 4, '#e03131');
    polygon(
      ctx,
      [
        [0, -42],
        [27, -44],
        [25, -63],
        [3, -62],
      ],
      '#adb5bd',
    );
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(12, -52, 14, 3.5);
    ctx.beginPath();
    ctx.arc(14, -62, 9, Math.PI, 0);
    ctx.lineWidth = 2;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    // Silberner Glanz auf dem Topfhelm
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(6, -58);
    ctx.lineTo(7, -46);
    ctx.stroke();
    // Wappenschild an der Flanke mit goldenem Pfoten-Wappen
    polygon(
      ctx,
      [
        [-15, -35],
        [1, -35],
        [1, -22],
        [-7, -13],
        [-15, -22],
      ],
      '#1c7ed6',
    );
    ctx.fillStyle = '#ffd43b';
    ctx.fillRect(-15, -30, 16, 3);
    dot(ctx, -7, -21, 3, '#ffd43b');
    for (const [px, py] of [
      [-10.5, -25.5],
      [-7, -26.5],
      [-3.5, -25.5],
    ]) {
      dot(ctx, px, py, 1.3, '#ffd43b');
    }
    return;
  }
  if (!has(pose, 'pot_helm')) return;
  // Kochtopf-Helm
  ctx.beginPath();
  ctx.arc(13, -45, 13, Math.PI * 1.05, Math.PI * 1.95);
  ctx.closePath();
  ctx.fillStyle = '#9aa5b1';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  dot(ctx, 13, -59, 3, '#6b7785');
}

function drawWindhund(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 22) * 11 : 0;
  const fur = dogLook(pose).primaryColor;
  const dark = dogLook(pose).secondaryColor;
  const wag = tailWag(pose, 12, 3);

  if (has(pose, 'speed_trails')) {
    // Cyber-Windhund: blaue Geschwindigkeits-Schlieren hinter dem Körper
    const baseAlpha = ctx.globalAlpha;
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const phase = (pose.time * (pose.moving ? 3 : 1) + i * 0.27) % 1;
      const length = (pose.moving ? 34 : 14) * (1 - phase * 0.5);
      const startX = -26 - phase * 18;
      ctx.globalAlpha = baseAlpha * (pose.moving ? 0.85 : 0.4) * (1 - phase);
      ctx.strokeStyle = i % 2 === 0 ? '#22d3ee' : '#4dabf7';
      ctx.lineWidth = 3 - i * 0.4;
      ctx.beginPath();
      ctx.moveTo(startX, -46 + i * 7);
      ctx.lineTo(startX - length, -46 + i * 7);
      ctx.stroke();
    }
    ctx.restore();
  }

  leg(ctx, -16, -26, -swing, 4, dark);
  leg(ctx, 14, -26, swing, 4, dark);
  curve(ctx, [-21, -31, -34, -30 + wag * 0.4, -36 + wag * 0.3, -14 + wag], 2.5, fur);
  ellipse(ctx, -4, -31, 20, 6.5, fur);
  ellipse(ctx, 11, -30, 10, 10, fur);
  leg(ctx, -19, -26, swing, 4, fur);
  leg(ctx, 10, -26, -swing, 4, fur);
  // Hals und Kopf
  curve(ctx, [15, -36, 20, -44, 23, -50], 7, fur);
  ellipse(ctx, 31, -52, 12, 5, fur, 0.12);
  ellipse(ctx, 23, -55, 6.5, 6, fur);
  ellipse(ctx, 19, -52, 3, 7, dark, 0.7 + earFlop(pose, 22, 0.25));
  dot(ctx, 42, -51, 2.2, OUTLINE);
  eye(ctx, 26, -56, 2.4, dogLook(pose).eyeColor);
  // Roter Schal
  const flutter = Math.sin(pose.time * 14) * 3;
  const scarf = has(pose, 'neon_visor') ? '#22d3ee' : '#e03131';
  curve(ctx, [16, -41, 6, -44, -4, -40 + flutter], 4, scarf);
  curve(ctx, [14, -38, 20, -40, 23, -44], 4, scarf);
  if (has(pose, 'neon_visor')) {
    // Cyber-Windhund: Neon-Visier und Leuchtstreifen
    glowing(ctx, '#22d3ee', 10, () => {
      polygon(
        ctx,
        [
          [20, -60],
          [39, -56],
          [39, -51],
          [20, -54],
        ],
        '#22d3ee',
      );
    });
    // Lauflicht im Visier
    const scan = 22 + ((pose.time * 30) % 15);
    dot(ctx, scan, -56 + (scan - 20) * 0.2, 1.6, '#ecfeff');
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#a5f3fc';
    ctx.beginPath();
    ctx.moveTo(-18, -32);
    ctx.lineTo(8, -32);
    ctx.moveTo(-12, -28);
    ctx.lineTo(2, -28);
    ctx.stroke();
  }
}

/** Wollmaus: ein Staubknäuel auf zwei dünnen Beinchen. */
function drawWollmaus(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 20) * 3 : 0;
  const puff = Math.sin(pose.time * 8) * 0.8;
  const fur = '#a5a5b1';
  const dark = '#6c6c78';

  leg(ctx, -6, -6, swing, 3, dark);
  leg(ctx, 7, -6, -swing, 3, dark);
  // Flusen rundherum, dann der Körper darüber
  ellipse(ctx, -12, -19, 6.5, 6.5, fur);
  ellipse(ctx, -2, -25, 7, 6, fur);
  ellipse(ctx, 10, -22, 6, 6, fur);
  ellipse(ctx, -15, -10, 5.5, 5.5, fur);
  ellipse(ctx, 0, -14, 15 + puff, 11 + puff, fur);
  // Lose Staubfäden
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = dark;
  ctx.beginPath();
  ctx.moveTo(-8, -14);
  ctx.quadraticCurveTo(-4, -18, -1, -13);
  ctx.moveTo(-9, -8);
  ctx.quadraticCurveTo(-5, -11, -2, -7);
  ctx.stroke();
  // Grimmiger Blick
  eye(ctx, 8, -16, 3.4);
  ctx.lineWidth = 2;
  ctx.strokeStyle = OUTLINE;
  ctx.beginPath();
  ctx.moveTo(3, -22);
  ctx.lineTo(13, -19);
  ctx.stroke();
}

/** Straßenkater: drahtig, dunkel, eingerissenes Ohr. */
function drawStrassenkater(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 24) * 8 : 0;
  const tail = Math.sin(pose.time * 6) * 3;
  const fur = '#495057';
  const dark = '#343a40';

  leg(ctx, -12, -20, -swing, 4, dark);
  leg(ctx, 12, -20, swing, 4, dark);
  curve(ctx, [-18, -26, -33, -30, -28 + tail, -50], 4, fur);
  ellipse(ctx, 0, -25, 20, 9, fur);
  leg(ctx, -15, -20, swing, 4, fur);
  leg(ctx, 9, -20, -swing, 4, fur);
  // Ohren: das hintere hat eine Kerbe
  polygon(
    ctx,
    [
      [13, -41],
      [13, -54],
      [17, -48],
      [19, -53],
      [22, -44],
    ],
    fur,
  );
  polygon(
    ctx,
    [
      [24, -44],
      [32, -53],
      [31, -40],
    ],
    fur,
  );
  ellipse(ctx, 22, -36, 11, 10, fur);
  // Gelbes Schlitzauge, Narbe, Nase, Schnurrhaare
  ellipse(ctx, 26, -38, 3.2, 3.6, '#ffe066');
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(25.4, -41, 1.4, 6);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#f1f3f5';
  ctx.beginPath();
  ctx.moveTo(17, -43);
  ctx.lineTo(21, -33);
  ctx.stroke();
  dot(ctx, 32, -34, 1.8, '#f783ac');
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#dee2e6';
  ctx.beginPath();
  ctx.moveTo(30, -32);
  ctx.lineTo(40, -34);
  ctx.moveTo(30, -31);
  ctx.lineTo(40, -29);
  ctx.stroke();
}

/** Chihuahua-Ninja: winzig, große Ohren, Stirnband und Katana auf dem Rücken. */
function drawChihuahua(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 24) * 5 : 0;
  const flutter = Math.sin(pose.time * 14) * 3;
  // Schatten-Chihuahua: dunkles Fell, schwarze Ninja-Maske, roter Schal, doppelte Wurfsterne
  const fur = dogLook(pose).primaryColor;
  const dark = dogLook(pose).secondaryColor;
  const cloth = has(pose, 'ninja_mask') ? '#141217' : '#212529';
  const flop = earFlop(pose, 24, 0.2) * 14;
  const wag = tailWag(pose, 14, 3);
  if (has(pose, 'ninja_mask')) curve(ctx, [-20, -30, -8, -24, 4, -20], 2, '#dee2e6');

  leg(ctx, -7, -12, -swing, 3.5, dark);
  leg(ctx, 8, -12, swing, 3.5, dark);
  // Katana quer über dem Rücken
  curve(ctx, [-17, -36, -6, -26, 5, -15], 2, '#dee2e6');
  curve(ctx, [-17, -36, -19, -38, -21, -40], 3, '#c92a2a');
  curve(ctx, [-11, -18, -18 + wag * 0.4, -22, -17 + wag, -30], 2.5, fur);
  ellipse(ctx, 0, -17, 12, 7.5, fur);
  leg(ctx, -9, -12, swing, 3.5, fur);
  leg(ctx, 6, -12, -swing, 3.5, fur);
  if (has(pose, 'throwing_stars')) {
    // Zwei Wurfsterne am Gürtel
    throwingStar(ctx, -4, -14, 4.5, pose.time * 2);
    throwingStar(ctx, 5, -13, 4.5, -pose.time * 2 + 0.4);
  }
  // Große Ohren
  polygon(
    ctx,
    [
      [8, -33],
      [3 - flop * 0.4, -50 + Math.abs(flop) * 0.3],
      [15, -39],
    ],
    fur,
  );
  polygon(
    ctx,
    [
      [16, -39],
      [25 + flop * 0.4, -50 + Math.abs(flop) * 0.3],
      [23, -32],
    ],
    fur,
  );
  ellipse(ctx, 15, -28, 10, 9, fur);
  ellipse(ctx, 24, -24, 4.5, 3.5, fur);
  dot(ctx, 28, -25, 1.7, OUTLINE);
  if (has(pose, 'ninja_mask')) {
    // Ninja-Maske über Schnauze und Wangen
    polygon(
      ctx,
      [
        [7, -27],
        [29, -27],
        [29, -21],
        [22, -19],
        [9, -20],
      ],
      cloth,
    );
    // Roter Schal mit flatternden Enden
    curve(ctx, [6, -21, 14, -17, 22, -20], 3.5, '#e03131');
    curve(ctx, [6, -20, -2, -19, -10, -22 + flutter * 1.5], 3, '#e03131');
    curve(ctx, [6, -19, -1, -15, -8, -14 - flutter], 3, '#c92a2a');
  }
  // Stirnband mit flatternden Enden
  curve(ctx, [6, -31, -1, -33, -6, -29 + flutter], 2.5, cloth);
  curve(ctx, [6, -29, 0, -28, -4, -24 - flutter], 2.5, cloth);
  polygon(
    ctx,
    [
      [5, -34],
      [25, -33],
      [25, -27],
      [5, -28],
    ],
    cloth,
  );
  if (has(pose, 'ninja_mask')) {
    glowing(ctx, '#ff6b6b', 6, () => dot(ctx, 19, -30, 2.2, '#ff6b6b'));
  } else {
    dot(ctx, 19, -30, 2.2, '#ffffff');
  }
  dot(ctx, 19.6, -30, 1, OUTLINE);
}

/** Freche Taube: wird schwebend gezeichnet, die Flügel schlagen. */
function drawTaube(ctx: Ctx, pose: SpritePose): void {
  const flap = Math.sin(pose.time * 18);
  const body = '#adb5bd';
  const dark = '#868e96';

  // Schwanzfedern
  polygon(
    ctx,
    [
      [-12, -18],
      [-26, -22],
      [-25, -12],
    ],
    dark,
  );
  // Hinterer Flügel
  ellipse(ctx, -4, -24 - flap * 7, 11, 5, dark, -0.5 - flap * 0.5);
  ellipse(ctx, 0, -16, 14, 10, body);
  // Schillernder Hals
  ellipse(ctx, 9, -21, 6, 6, '#63e6be');
  ellipse(ctx, 13, -27, 7, 7, body);
  polygon(
    ctx,
    [
      [19, -28],
      [27, -25],
      [19, -23],
    ],
    '#ff922b',
  );
  dot(ctx, 15, -29, 2.6, '#ff922b');
  dot(ctx, 15.5, -29, 1.2, OUTLINE);
  ctx.lineWidth = 2;
  ctx.strokeStyle = OUTLINE;
  ctx.beginPath();
  ctx.moveTo(10, -34);
  ctx.lineTo(18, -32);
  ctx.stroke();
  // Vorderer Flügel
  ellipse(ctx, -2, -17 + flap * 6, 12, 5.5, '#ced4da', 0.3 + flap * 0.6);
  // Angezogene Füße
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ff922b';
  ctx.beginPath();
  ctx.moveTo(-2, -6);
  ctx.lineTo(-3, -1);
  ctx.moveTo(4, -6);
  ctx.lineTo(4, -1);
  ctx.stroke();
}

/** Tierarzt Dr. Spritze: weißer Kittel, Stirnspiegel, Riesenspritze. */
function drawDrSpritze(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 7) * 6 : 0;
  const jab = Math.sin(pose.time * 5) * 2;

  leg(ctx, -5, -30, -swing, 7, '#343a40');
  leg(ctx, 6, -30, swing, 7, '#495057');
  // Kittel
  ctx.beginPath();
  ctx.roundRect(-15, -66, 30, 40, 7);
  ctx.fillStyle = '#f8f9fa';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(2, -66);
  ctx.lineTo(2, -27);
  ctx.stroke();
  dot(ctx, 6, -52, 1.6, OUTLINE);
  dot(ctx, 6, -42, 1.6, OUTLINE);
  // Rotes Kreuz
  ctx.fillStyle = '#e03131';
  ctx.fillRect(-11, -58, 8, 2.6);
  ctx.fillRect(-8.3, -60.7, 2.6, 8);
  // Arm mit Riesenspritze
  curve(ctx, [8, -58, 16, -52, 20, -48 + jab], 6, '#f8f9fa');
  ctx.save();
  ctx.translate(18 + jab, -48 + jab);
  ctx.fillStyle = '#d0ebff';
  ctx.fillRect(0, -6, 34, 12);
  ctx.fillStyle = '#69db7c';
  ctx.fillRect(12, -6, 22, 12);
  ctx.lineWidth = 2;
  ctx.strokeStyle = OUTLINE;
  ctx.strokeRect(0, -6, 34, 12);
  ctx.beginPath();
  ctx.moveTo(34, 0);
  ctx.lineTo(52, 0);
  ctx.moveTo(-8, 0);
  ctx.lineTo(0, 0);
  ctx.moveTo(-8, -7);
  ctx.lineTo(-8, 7);
  ctx.stroke();
  dot(ctx, 54, 1 + Math.abs(Math.sin(pose.time * 3)) * 5, 1.8, '#69db7c');
  ctx.restore();
  // Kopf mit Stirnspiegel, Brille und Grinsen
  ellipse(ctx, 2, -77, 11, 11, '#f1c9a5');
  ctx.beginPath();
  ctx.arc(2, -80, 11.5, Math.PI * 1.05, Math.PI * 1.95);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#495057';
  ctx.stroke();
  ellipse(ctx, 4, -90, 5, 5, '#e9ecef');
  ellipse(ctx, 6, -78, 3.6, 3.6, '#d0ebff');
  ctx.lineWidth = 2;
  ctx.strokeStyle = OUTLINE;
  ctx.beginPath();
  ctx.moveTo(-1, -84);
  ctx.lineTo(10, -82);
  ctx.moveTo(3, -71);
  ctx.quadraticCurveTo(8, -68, 12, -72);
  ctx.stroke();
}

function drawSaugroboter(ctx: Ctx, pose: SpritePose): void {
  const hover = Math.sin(pose.time * 10) * 0.8;
  const body = '#3b4252';

  // Rotierende Bürste vorn
  ctx.save();
  ctx.translate(30, -4);
  ctx.rotate(pose.time * 10);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#f08c00';
  for (let i = 0; i < 3; i++) {
    ctx.rotate((Math.PI * 2) / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(9, 0);
    ctx.stroke();
  }
  ctx.restore();

  dot(ctx, -16, -5, 5, OUTLINE);
  dot(ctx, 14, -5, 5, OUTLINE);

  ctx.save();
  ctx.translate(0, hover);
  // Gehäuse
  ctx.beginPath();
  ctx.moveTo(-30, -6);
  ctx.lineTo(-30, -16);
  ctx.quadraticCurveTo(-30, -26, -18, -26);
  ctx.lineTo(18, -26);
  ctx.quadraticCurveTo(32, -26, 32, -14);
  ctx.lineTo(32, -6);
  ctx.closePath();
  ctx.fillStyle = body;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  // Stoßstange
  ctx.fillStyle = '#868e96';
  ctx.fillRect(-29, -11, 60, 4);
  // Kuppel mit Sensor
  ellipse(ctx, -2, -27, 10, 5, '#5c677d');
  // Böses LED-Auge
  ctx.beginPath();
  ctx.moveTo(12, -22);
  ctx.lineTo(27, -18);
  ctx.lineTo(27, -14);
  ctx.lineTo(12, -14);
  ctx.closePath();
  ctx.fillStyle = Math.sin(pose.time * 6) > -0.8 ? '#ff3b3b' : '#7a1c1c';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  // Antenne
  ctx.beginPath();
  ctx.moveTo(-18, -26);
  ctx.lineTo(-22, -38);
  ctx.lineWidth = 2;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  dot(ctx, -22, -39, 2.5, '#ff3b3b');
  ctx.restore();
}

function polygon(ctx: Ctx, points: Array<[number, number]>, fill: string): void {
  ctx.beginPath();
  points.forEach(([x, y], index) => (index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
}

function drawPudel(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 12) * 5 : 0;
  const bounce = Math.sin(pose.time * 6) * 1.2;
  const fur = dogLook(pose).primaryColor;
  const shade = dogLook(pose).secondaryColor;

  leg(ctx, -9, -22, -swing, 3.5, shade);
  leg(ctx, 13, -22, swing, 3.5, shade);
  ellipse(ctx, -9 - swing, -4, 4.5, 4.5, shade);
  ellipse(ctx, 13 + swing, -4, 4.5, 4.5, shade);
  // Schwanz mit Bommel
  curve(ctx, [-15, -30, -23, -36, -24, -44], 2.5, fur);
  ellipse(ctx, -24, -48 + bounce, 6, 6, fur);
  ellipse(ctx, 0, -28, 17, 10, fur);
  leg(ctx, -13, -22, swing, 3.5, fur);
  leg(ctx, 9, -22, -swing, 3.5, fur);
  ellipse(ctx, -13 + swing, -4, 4.5, 4.5, fur);
  ellipse(ctx, 9 - swing, -4, 4.5, 4.5, fur);
  // Brustfell, Hals, Kopf
  ellipse(ctx, 12, -33, 11, 11, fur);
  curve(ctx, [15, -40, 17, -45, 19, -49], 5, fur);
  ellipse(ctx, 31, -51, 7, 3.8, fur);
  ellipse(ctx, 22, -53, 9, 8, fur);
  ellipse(ctx, 14, -50, 5.5, 9, shade, 0.2 + earFlop(pose, 12));
  dot(ctx, 37, -52, 2.2, OUTLINE);
  eye(ctx, 25, -55, 2.4, dogLook(pose).eyeColor);
  if (has(pose, 'pompom_bow')) {
    // Haarbommel mit Schleife
    ellipse(ctx, 20, -65 + bounce, 8.5, 7.5, fur);
    polygon(
      ctx,
      [
        [27, -62],
        [33, -67],
        [33, -57],
      ],
      '#e64980',
    );
    polygon(
      ctx,
      [
        [27, -62],
        [21, -67],
        [21, -57],
      ],
      '#e64980',
    );
  }
  if (!has(pose, 'mohawk_guitar')) return;
  // Rockstar-Pudel: pinker Irokesenschnitt, Sonnenbrille und E-Gitarre
  const spikes: Array<[number, number]> = [[12, -58]];
  for (let i = 0; i < 5; i++) {
    const x = 13 + i * 4.5;
    const height = 15 - Math.abs(i - 1.5) * 2.5 + Math.sin(pose.time * 8 + i) * 1.2;
    spikes.push([x - 1, -60 - height + bounce], [x + 2.5, -60 + bounce]);
  }
  spikes.push([35, -57]);
  polygon(ctx, spikes, '#f06595');
  ctx.strokeStyle = '#faa2c1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(14, -61 + bounce);
  ctx.lineTo(32, -61 + bounce);
  ctx.stroke();
  // Sonnenbrille mit Glanz
  polygon(
    ctx,
    [
      [19, -58],
      [32, -57],
      [31, -51],
      [20, -52],
    ],
    '#212529',
  );
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(22, -56);
  ctx.lineTo(25, -54);
  ctx.stroke();
  // E-Gitarre: Hals mit Kopfplatte, Doppelkorpus, Tonabnehmer und Saiten
  curve(ctx, [4, -24, 16, -31, 30, -40], 3, '#7a3e12');
  polygon(
    ctx,
    [
      [29, -39],
      [35, -45],
      [38, -42],
      [32, -37],
    ],
    '#212529',
  );
  ellipse(ctx, 2, -22, 9, 6.5, '#e03131', -0.5);
  ellipse(ctx, -5, -18, 6, 5, '#e03131', -0.5);
  ctx.fillStyle = '#f8f9fa';
  ctx.fillRect(-2, -24, 6, 2.5);
  dot(ctx, -6, -16, 1.4, '#ffd43b');
  dot(ctx, -3, -14, 1.4, '#ffd43b');
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#f1f3f5';
  ctx.beginPath();
  ctx.moveTo(-2, -20);
  ctx.lineTo(31, -41);
  ctx.moveTo(-1, -18.5);
  ctx.lineTo(32, -39.5);
  ctx.stroke();
}

function drawBernhardiner(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 7) * 5 : 0;
  const wag = tailWag(pose, 5, 5);
  const white = dogLook(pose).primaryColor;
  const cream = '#e8dccb';
  const brown = dogLook(pose).secondaryColor;
  const dark = '#7a3e12';

  leg(ctx, -20, -26, -swing, 10, cream);
  leg(ctx, 22, -26, swing, 10, cream);
  curve(ctx, [-32, -46, -48, -50, -52, -32 + wag], 6, brown);
  // Alpen-Kaiser: roter Umhang hinter dem Körper
  if (has(pose, 'royal_cape')) {
    const billow = Math.sin(pose.time * (pose.moving ? 9 : 3)) * 3;
    polygon(
      ctx,
      [
        [22, -62],
        [-46, -58],
        [-50 + billow, -14],
        [-20, -22],
      ],
      '#c92a2a',
    );
    // Goldsaum am Umhang
    ctx.strokeStyle = '#ffd43b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-46, -56);
    ctx.lineTo(-49 + billow, -16);
    ctx.lineTo(-21, -23);
    ctx.stroke();
  }
  ellipse(ctx, 0, -43, 36, 22, white);
  ellipse(ctx, -10, -52, 20, 11, brown);
  leg(ctx, -26, -26, swing, 10, white);
  leg(ctx, 16, -26, -swing, 10, white);
  // Kopf
  ellipse(ctx, 34, -66, 20, 18, white);
  ellipse(ctx, 34, -76, 12, 8, brown);
  ellipse(ctx, 19, -62, 7, 13, dark, 0.2 + earFlop(pose, 7, 0.18));
  ellipse(ctx, 49, -59, 11, 9, white);
  ellipse(ctx, 50, -50, 4, 5, '#f783ac');
  dot(ctx, 58, -62, 3.6, OUTLINE);
  eye(ctx, 38, -71, 3.2, dogLook(pose).eyeColor);
  if (has(pose, 'emperor_barrel')) {
    // Großes Kaiser-Fass mit Goldbeschlägen
    ellipse(ctx, 36, -38, 13, 10, '#a0522d');
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffd43b';
    ctx.beginPath();
    ctx.moveTo(29, -47);
    ctx.lineTo(29, -29);
    ctx.moveTo(43, -47);
    ctx.lineTo(43, -29);
    ctx.stroke();
    ellipse(ctx, 49, -38, 3, 4.5, '#ffd43b');
    dot(ctx, 36, -38, 2, '#ffd43b');
  } else {
    // Rettungsfässchen
    ellipse(ctx, 36, -40, 9, 7.5, '#c98538');
    ctx.lineWidth = 2;
    ctx.strokeStyle = OUTLINE;
    ctx.beginPath();
    ctx.moveTo(32, -47);
    ctx.lineTo(32, -33);
    ctx.moveTo(40, -47);
    ctx.lineTo(40, -33);
    ctx.stroke();
  }
  if (has(pose, 'gold_crown')) {
    // Goldkrone
    polygon(
      ctx,
      [
        [23, -82],
        [22, -98],
        [29, -90],
        [35, -101],
        [41, -90],
        [48, -97],
        [46, -81],
      ],
      '#ffd43b',
    );
    dot(ctx, 35, -88, 2.4, '#e03131');
  }
}

function drawBrieftraeger(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 10) * 6 : 0;
  const armLift = Math.sin(pose.time * 5) * 2;
  const uniform = '#1c7ed6';
  const darkUniform = '#1864ab';

  leg(ctx, -3, -26, -swing, 6, '#1c3d6e');
  leg(ctx, 4, -26, swing, 6, darkUniform);
  // Rumpf
  ctx.beginPath();
  ctx.roundRect(-11, -55, 22, 31, 6);
  ctx.fillStyle = uniform;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  // Posttasche mit Riemen
  ctx.beginPath();
  ctx.moveTo(9, -53);
  ctx.lineTo(-10, -38);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#7a3e12';
  ctx.stroke();
  ellipse(ctx, -11, -33, 8, 9, '#c98538');
  // Wurfarm mit Brief
  curve(ctx, [6, -49, 15, -46, 19, -54 + armLift], 5, uniform);
  ctx.save();
  ctx.translate(21, -59 + armLift);
  ctx.rotate(-0.3);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-6, -4, 12, 8);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = OUTLINE;
  ctx.strokeRect(-6, -4, 12, 8);
  ctx.beginPath();
  ctx.moveTo(-6, -4);
  ctx.lineTo(0, 1);
  ctx.lineTo(6, -4);
  ctx.stroke();
  ctx.restore();
  // Kopf und Mütze
  ellipse(ctx, 2, -63, 9, 9, '#f1c9a5');
  ctx.beginPath();
  ctx.arc(2, -66, 9.5, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = darkUniform;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(3, -68, 13, 3);
  dot(ctx, 6, -62, 1.6, OUTLINE);
  // Schnurrbart
  ctx.beginPath();
  ctx.moveTo(4, -58);
  ctx.lineTo(11, -57);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#5c3d1e';
  ctx.stroke();
}

function drawOberkater(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 6) * 5 : 0;
  const tail = Math.sin(pose.time * 4) * 6;
  const fur = '#f08c00';
  const dark = '#c76a00';
  const belly = '#ffe8cc';

  leg(ctx, -18, -24, -swing, 11, dark);
  leg(ctx, 20, -24, swing, 11, dark);
  curve(ctx, [-30, -40, -58, -48, -50 + tail, -80], 8, fur);
  // Umhang
  polygon(
    ctx,
    [
      [-4, -84],
      [-44, -22],
      [-8, -30],
    ],
    '#c92a2a',
  );
  ellipse(ctx, 0, -47, 38, 30, fur);
  ellipse(ctx, 8, -40, 22, 20, belly);
  leg(ctx, -24, -24, swing, 11, fur);
  leg(ctx, 14, -24, -swing, 11, fur);
  // Ohren und Kopf
  polygon(
    ctx,
    [
      [4, -92],
      [2, -114],
      [18, -100],
    ],
    fur,
  );
  polygon(
    ctx,
    [
      [34, -100],
      [48, -114],
      [46, -92],
    ],
    fur,
  );
  ellipse(ctx, 24, -82, 24, 20, fur);
  // Tigerstreifen
  ctx.lineWidth = 3;
  ctx.strokeStyle = dark;
  ctx.beginPath();
  for (const x of [4, 10, -34, -26]) {
    ctx.moveTo(x, x > 0 ? -84 : -62);
    ctx.lineTo(x + 3, x > 0 ? -74 : -50);
  }
  ctx.stroke();
  // Krone
  polygon(
    ctx,
    [
      [13, -99],
      [12, -113],
      [19, -106],
      [25, -116],
      [31, -106],
      [38, -113],
      [37, -99],
    ],
    '#ffd43b',
  );
  dot(ctx, 25, -104, 2.2, '#e03131');
  // Schlitzaugen und böse Brauen
  for (const x of [20, 38]) {
    ellipse(ctx, x, -84, 5, 6, '#d8f5a2');
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x - 0.4, -89, 1.8, 10);
  }
  ctx.lineWidth = 3;
  ctx.strokeStyle = OUTLINE;
  ctx.beginPath();
  ctx.moveTo(12, -94);
  ctx.lineTo(25, -89);
  ctx.moveTo(33, -89);
  ctx.lineTo(45, -94);
  ctx.stroke();
  // Schnauze, Nase, Schnurrhaare
  ellipse(ctx, 31, -73, 9, 6, belly);
  dot(ctx, 31, -77, 2.6, '#e64980');
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(38, -74);
  ctx.lineTo(54, -78);
  ctx.moveTo(38, -72);
  ctx.lineTo(54, -70);
  ctx.moveTo(24, -74);
  ctx.lineTo(8, -78);
  ctx.moveTo(24, -72);
  ctx.lineTo(8, -70);
  ctx.stroke();
}

/** Blech-Mülltonne: verbeulte Tonne auf Rollen, der Deckel klappert, darunter glühen Augen. */
function drawBlechtonne(ctx: Ctx, pose: SpritePose): void {
  const roll = pose.moving ? pose.time * 6 : 0;
  const lid = pose.moving ? Math.abs(Math.sin(pose.time * 7)) * 5 : Math.abs(Math.sin(pose.time * 2)) * 2;
  const metal = '#868e96';
  const dark = '#495057';

  // Rollen
  for (const x of [-14, 14]) {
    dot(ctx, x, -6, 6, OUTLINE);
    ctx.save();
    ctx.translate(x, -6);
    ctx.rotate(roll);
    ctx.fillStyle = '#adb5bd';
    ctx.fillRect(-1, -4, 2, 8);
    ctx.restore();
  }
  // Tonnenkörper, unten etwas schmaler
  ctx.beginPath();
  ctx.moveTo(-20, -10);
  ctx.lineTo(-24, -50);
  ctx.lineTo(24, -50);
  ctx.lineTo(20, -10);
  ctx.closePath();
  const body = ctx.createLinearGradient(-24, 0, 24, 0);
  body.addColorStop(0, dark);
  body.addColorStop(0.35, '#ced4da');
  body.addColorStop(0.6, metal);
  body.addColorStop(1, dark);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  // Rillen und Nieten
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const y of [-22, -36]) {
    ctx.moveTo(-22 + (y + 50) * 0.1, y);
    ctx.lineTo(22 - (y + 50) * 0.1, y);
  }
  ctx.stroke();
  for (const x of [-15, -5, 5, 15]) dot(ctx, x, -29, 1.4, '#343a40');
  // Delle
  ctx.beginPath();
  ctx.ellipse(8, -16, 5, 3, -0.4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(52,58,64,0.35)';
  ctx.fill();
  // Dunkler Spalt mit glühenden Augen unter dem Deckel
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(-23, -54 - lid, 46, 4 + lid);
  glowing(ctx, '#ff6b6b', 8, () => {
    dot(ctx, 6, -52 - lid * 0.5, 2.4, '#ff6b6b');
    dot(ctx, 16, -52 - lid * 0.5, 2.4, '#ff6b6b');
  });
  // Deckel mit Griff
  ctx.save();
  ctx.translate(0, -54 - lid);
  ctx.rotate(-lid * 0.02);
  ctx.beginPath();
  ctx.roundRect(-27, -6, 54, 7, 3);
  ctx.fillStyle = '#adb5bd';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-7, -11, 14, 6, 2);
  ctx.fillStyle = dark;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // Stinkwölkchen
  ctx.strokeStyle = 'rgba(130,201,30,0.7)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 2; i++) {
    const phase = (pose.time * 0.7 + i * 0.5) % 1;
    ctx.beginPath();
    ctx.arc(-14 + i * 10 + Math.sin(phase * 6) * 3, -60 - lid - phase * 18, 3 + phase * 2, 0, Math.PI * 1.5);
    ctx.stroke();
  }
}

/** Ninja-Kater: schlank und schwarz, rote Augenbinde mit flatternden Enden, Wurfstern am Gürtel. */
function drawNinjakater(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 28) * 9 : 0;
  const tail = Math.sin(pose.time * 7) * 4;
  const flutter = Math.sin(pose.time * (pose.moving ? 22 : 6)) * 3;
  const fur = '#25262b';
  const dark = '#141517';

  // Geduckte Lauf-Haltung: Körper flach und lang
  leg(ctx, -12, -18, -swing, 4, dark);
  leg(ctx, 12, -18, swing, 4, dark);
  curve(ctx, [-18, -24, -34, -24, -32 + tail, -44], 4, fur);
  ellipse(ctx, 0, -24, 20, 8.5, fur);
  // Gürtel mit Wurfstern
  ctx.fillStyle = '#5c940d';
  ctx.fillRect(-4, -32, 6, 16);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = OUTLINE;
  ctx.strokeRect(-4, -32, 6, 16);
  throwingStar(ctx, -1, -24, 4.5, pose.time * 2);
  leg(ctx, -15, -18, swing, 4, fur);
  leg(ctx, 9, -18, -swing, 4, fur);
  // Kopf mit spitzen Ohren
  polygon(
    ctx,
    [
      [14, -40],
      [15, -53],
      [21, -44],
    ],
    fur,
  );
  polygon(
    ctx,
    [
      [24, -44],
      [31, -52],
      [30, -39],
    ],
    fur,
  );
  ellipse(ctx, 22, -35, 10, 9, fur);
  // Rote Augenbinde mit flatternden Enden
  ctx.fillStyle = '#e03131';
  ctx.fillRect(12, -40, 21, 5);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = OUTLINE;
  ctx.strokeRect(12, -40, 21, 5);
  curve(ctx, [12, -38, 2, -40 + flutter, -6, -36 - flutter], 2.5, '#e03131');
  curve(ctx, [12, -37, 4, -32 - flutter, -3, -30 + flutter], 2.5, '#c92a2a');
  // Schmale gelbe Augen in der Binde
  glowing(ctx, '#ffe066', 5, () => {
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(22, -38.5, 6, 2);
  });
  dot(ctx, 31, -32, 1.6, '#f783ac');
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#868e96';
  ctx.beginPath();
  ctx.moveTo(29, -31);
  ctx.lineTo(38, -33);
  ctx.moveTo(29, -30);
  ctx.lineTo(38, -28);
  ctx.stroke();
  // Tempo-Striche beim Sprinten
  if (pose.moving) {
    ctx.strokeStyle = 'rgba(73,80,87,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const y of [-30, -22, -14]) {
      const length = 10 + ((y * 7) % 6);
      ctx.moveTo(-26 - length, y);
      ctx.lineTo(-24, y);
    }
    ctx.stroke();
  }
}

/** Laserpointer-Drohne: Quadrocopter mit kreiselnden Rotoren und rotem Laser-Auge. */
function drawLaserdrohne(ctx: Ctx, pose: SpritePose): void {
  const tilt = pose.moving ? 0.12 : Math.sin(pose.time * 2) * 0.05;
  ctx.save();
  ctx.translate(0, -18);
  ctx.rotate(tilt);
  // Arme und Rotoren
  for (const x of [-20, 20]) {
    ctx.lineWidth = 5;
    ctx.strokeStyle = OUTLINE;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(x, -8);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#495057';
    ctx.stroke();
    dot(ctx, x, -9, 3, OUTLINE);
    const blade = Math.abs(Math.cos(pose.time * 40 + x)) * 13 + 3;
    ctx.beginPath();
    ctx.ellipse(x, -12, blade, 2.2, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(206,212,218,0.85)';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
  }
  // Rumpf
  ctx.beginPath();
  ctx.roundRect(-13, -7, 26, 14, 6);
  ctx.fillStyle = '#343a40';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.fillStyle = '#5c7cfa';
  ctx.fillRect(-8, -4, 9, 3);
  // Blinklicht oben
  dot(ctx, -6, -8, 1.8, Math.sin(pose.time * 8) > 0 ? '#51cf66' : '#2b8a3e');
  // Laser-Linse vorn
  ellipse(ctx, 13, 3, 4.5, 4.5, '#212529');
  glowing(ctx, '#ff0000', 12, () => dot(ctx, 14, 3, 2.4 + Math.sin(pose.time * 10) * 0.5, '#ff3b3b'));
  // Landekufen
  ctx.lineWidth = 2;
  ctx.strokeStyle = OUTLINE;
  ctx.beginPath();
  ctx.moveTo(-8, 7);
  ctx.lineTo(-10, 13);
  ctx.lineTo(-2, 13);
  ctx.moveTo(8, 7);
  ctx.lineTo(10, 13);
  ctx.lineTo(2, 13);
  ctx.stroke();
  ctx.restore();
}

/** Imperator-Kater: riesiger Perserkater im Purpurmantel mit Hermelinkragen, Kaiserkrone und Zepter. */
function drawImperator(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 5) * 5 : 0;
  const tail = Math.sin(pose.time * 3) * 7;
  const sway = Math.sin(pose.time * 2.5) * 2;
  const fur = '#f1f3f5';
  const shade = '#ced4da';

  leg(ctx, -20, -26, -swing, 12, shade);
  leg(ctx, 22, -26, swing, 12, shade);
  curve(ctx, [-32, -44, -64, -52, -56 + tail, -88], 11, fur);
  // Purpurmantel mit goldenem Saum
  polygon(
    ctx,
    [
      [-2, -96],
      [-54, -18],
      [-20, -12],
      [16, -24],
    ],
    '#862e9c',
  );
  ctx.strokeStyle = '#fcc419';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-54, -18);
  ctx.lineTo(-20, -12);
  ctx.lineTo(16, -24);
  ctx.stroke();
  // Flauschiger Körper
  ellipse(ctx, 0, -52, 40, 32, fur);
  for (const [x, y] of [
    [-30, -66],
    [-36, -44],
    [-24, -30],
  ]) {
    ellipse(ctx, x, y, 9, 8, fur);
  }
  leg(ctx, -26, -26, swing, 12, fur);
  leg(ctx, 16, -26, -swing, 12, fur);
  // Hermelinkragen
  ellipse(ctx, 14, -70, 26, 10, '#ffffff');
  for (const x of [0, 10, 20, 30]) dot(ctx, x, -70 + (x % 20 === 0 ? 2 : -2), 1.8, OUTLINE);
  // Zepter in der Vorderpfote
  ctx.save();
  ctx.translate(40, -40 + sway);
  ctx.rotate(0.25);
  ctx.fillStyle = '#fcc419';
  ctx.fillRect(-2.5, -58, 5, 62);
  ctx.lineWidth = 2;
  ctx.strokeStyle = OUTLINE;
  ctx.strokeRect(-2.5, -58, 5, 62);
  glowing(ctx, '#e599f7', 14, () => ellipse(ctx, 0, -64, 7, 7, '#cc5de8'));
  ctx.restore();
  ellipse(ctx, 38, -40 + sway, 8, 7, fur);
  // Kopf: breit und flach wie bei Perserkatzen
  polygon(
    ctx,
    [
      [6, -98],
      [6, -118],
      [20, -104],
    ],
    fur,
  );
  polygon(
    ctx,
    [
      [38, -104],
      [52, -118],
      [50, -96],
    ],
    fur,
  );
  ellipse(ctx, 28, -88, 27, 21, fur);
  // Kaiserkrone mit Edelsteinen
  polygon(
    ctx,
    [
      [12, -104],
      [10, -124],
      [18, -114],
      [22, -130],
      [28, -116],
      [34, -130],
      [38, -114],
      [46, -124],
      [44, -104],
    ],
    '#fcc419',
  );
  dot(ctx, 22, -112, 2.4, '#e03131');
  dot(ctx, 28, -110, 2.8, '#1c7ed6');
  dot(ctx, 34, -112, 2.4, '#2f9e44');
  // Grimmige, halb geschlossene Augen
  for (const x of [20, 40]) {
    ellipse(ctx, x, -90, 5.5, 4.5, '#ffd43b');
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x - 0.8, -94, 1.8, 8);
    ctx.fillStyle = fur;
    ctx.fillRect(x - 6, -96, 12, 4);
  }
  ctx.lineWidth = 3;
  ctx.strokeStyle = OUTLINE;
  ctx.beginPath();
  ctx.moveTo(13, -97);
  ctx.lineTo(26, -93);
  ctx.moveTo(34, -93);
  ctx.lineTo(47, -97);
  ctx.stroke();
  // Platte Schnauze und Schnurrbart
  ellipse(ctx, 31, -79, 8, 5, '#ffffff');
  dot(ctx, 31, -82, 2.6, '#e64980');
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(38, -80);
  ctx.lineTo(58, -84);
  ctx.moveTo(38, -78);
  ctx.lineTo(58, -75);
  ctx.moveTo(24, -80);
  ctx.lineTo(4, -84);
  ctx.moveTo(24, -78);
  ctx.lineTo(4, -75);
  ctx.stroke();
}

/** Kleine Flamme, z. B. an Schwanzspitzen der Evolutionsformen. */
function flame(ctx: Ctx, x: number, y: number, size: number, time: number): void {
  const flicker = Math.sin(time * 16) * size * 0.15;
  polygon(
    ctx,
    [
      [x - size * 0.5, y],
      [x - size * 0.2, y - size * 0.6],
      [x + flicker, y - size * 1.3],
      [x + size * 0.25, y - size * 0.6],
      [x + size * 0.5, y],
    ],
    '#fd7e14',
  );
  dot(ctx, x, y - size * 0.3, size * 0.22, '#ffd43b');
}

/** Shiba-Samurai: Ringelschwanz, Helm und Katana. Evolution: goldener Helmschmuck und Banner. */
function drawShiba(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 12) * 5 : 0;
  const fur = dogLook(pose).primaryColor;
  const cream = dogLook(pose).secondaryColor;
  const dark = '#b96a1e';

  leg(ctx, -10, -18, -swing, 5, dark);
  leg(ctx, 12, -18, swing, 5, dark);
  if (has(pose, 'shogun_banner')) {
    // Rückenbanner des Shoguns
    curve(ctx, [-12, -30, -12, -50, -12, -68], 2, '#495057');
    polygon(
      ctx,
      [
        [-12, -68],
        [-32, -63],
        [-12, -54],
      ],
      '#e03131',
    );
  }
  // Ringelschwanz, wippt beim Laufen
  const curl = tailWag(pose, 12, 0.3);
  ctx.beginPath();
  ctx.arc(-18, -34, 7, 0.4 + curl, Math.PI * 1.9 + curl);
  ctx.lineWidth = 8;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.strokeStyle = cream;
  ctx.stroke();
  ellipse(ctx, 0, -24, 18, 11, fur);
  ellipse(ctx, 4, -20, 11, 6, cream);
  leg(ctx, -13, -18, swing, 5, fur);
  leg(ctx, 9, -18, -swing, 5, fur);
  // Kopf
  const flop = earFlop(pose, 12, 0.2) * 10;
  polygon(
    ctx,
    [
      [8, -46],
      [9 - flop, -59],
      [16, -49],
    ],
    fur,
  );
  polygon(
    ctx,
    [
      [18, -49],
      [26 + flop, -59],
      [26, -45],
    ],
    fur,
  );
  ellipse(ctx, 17, -40, 12, 11, fur);
  ellipse(ctx, 22, -36, 7, 6, cream);
  dot(ctx, 28, -38, 2, OUTLINE);
  eye(ctx, 18, -43, 2.6, dogLook(pose).eyeColor);
  if (has(pose, 'samurai_helm')) {
    // Kabuto-Nackenschutz in Lamellen
    polygon(
      ctx,
      [
        [4, -50],
        [-2, -40],
        [8, -38],
        [10, -47],
      ],
      '#7a1f1f',
    );
    ctx.strokeStyle = '#ffd43b';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(1, -45);
    ctx.lineTo(9, -43);
    ctx.stroke();
  }
  // Helm mit Schmuck
  ctx.beginPath();
  ctx.arc(16, -46, 12.5, Math.PI * 1.05, Math.PI * 1.95);
  ctx.closePath();
  ctx.fillStyle = has(pose, 'samurai_helm') ? '#7a1f1f' : '#343a40';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  if (has(pose, 'samurai_helm')) {
    // Kabuto: zwei geschwungene goldene Hörner und Wappen-Mondsichel
    curve(ctx, [10, -55, 2, -64, 4, -80], 3, '#ffd43b');
    curve(ctx, [22, -55, 30, -64, 28, -80], 3, '#ffd43b');
    ctx.beginPath();
    ctx.arc(16, -60, 5, Math.PI * 0.15, Math.PI * 0.85, true);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffd43b';
    ctx.stroke();
    dot(ctx, 16, -57, 2.2, '#e03131');
  } else {
    polygon(
      ctx,
      [
        [16, -58],
        [9, -72],
        [16, -65],
        [23, -72],
      ],
      '#adb5bd',
    );
  }
  // Katana; als Shogun mit leuchtender Klinge
  curve(ctx, [20, -28, 22, -29, 24, -30], 3, '#c92a2a');
  if (has(pose, 'glowing_katana')) {
    const shine = 10 + Math.sin(pose.time * 7) * 4;
    glowing(ctx, '#66d9e8', shine, () => curve(ctx, [24, -30, 37, -35, 51, -49], 2.5, '#e3fafc'));
    dot(ctx, 24, -30, 2.6, '#ffd43b');
  } else {
    curve(ctx, [24, -30, 35, -34, 47, -45], 2, '#dee2e6');
  }
}

/** Dalmatiner-Feuerwehr: Punkte, Helm und Strahlrohr. Evolution: Flammenhelm und brennender Schwanz. */
function drawDalmatiner(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 10) * 6 : 0;
  const white = dogLook(pose).primaryColor;
  const shade = '#e9ecef';
  const spot = dogLook(pose).secondaryColor;
  const helmet = '#e03131';
  const wag = tailWag(pose, 10, 3);

  leg(ctx, -12, -22, -swing, 5, shade);
  leg(ctx, 14, -22, swing, 5, shade);
  curve(ctx, [-18, -30, -28 + wag * 0.4, -34, -30 + wag, -44], 3, white);
  if (has(pose, 'flame_tail')) flame(ctx, -30 + wag, -44, 12, pose.time);
  ellipse(ctx, 0, -28, 19, 11, white);
  dot(ctx, -8, -30, 3, spot);
  dot(ctx, 4, -24, 2.5, spot);
  dot(ctx, -2, -34, 2, spot);
  dot(ctx, 10, -31, 2.2, spot);
  leg(ctx, -15, -22, swing, 5, white);
  leg(ctx, 11, -22, -swing, 5, white);
  curve(ctx, [14, -34, 18, -42, 20, -46], 7, white);
  ellipse(ctx, 24, -50, 10, 9, white);
  ellipse(ctx, 33, -47, 6, 4.5, white);
  dot(ctx, 38, -48, 2, OUTLINE);
  ellipse(ctx, 17, -47, 4, 8, spot, 0.3 + earFlop(pose, 10));
  eye(ctx, 27, -52, 2.5, dogLook(pose).eyeColor);
  // Feuerwehrhelm
  ctx.beginPath();
  ctx.arc(23, -56, 10.5, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = helmet;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  polygon(
    ctx,
    [
      [9, -57],
      [37, -57],
      [41, -53],
      [9, -53],
    ],
    helmet,
  );
  if (has(pose, 'hose_nozzle')) {
    dot(ctx, 24, -61, 2.6, '#ffd43b');
    // Strahlrohr
    curve(ctx, [8, -30, 20, -28, 31, -33], 4, '#495057');
    dot(ctx, 33, -34, 3, '#ffd43b');
  }
  if (!has(pose, 'fire_helm')) return;
  // Inferno-Dalmatiner: blinkendes Blaulicht auf dem roten Helm
  ctx.fillStyle = '#495057';
  ctx.fillRect(20, -70, 8, 4);
  const flash = Math.sin(pose.time * 14) > 0;
  ctx.beginPath();
  ctx.roundRect(20.5, -77, 7, 7, 2.5);
  ctx.fillStyle = flash ? '#4dabf7' : '#1864ab';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  if (flash) {
    glowing(ctx, '#74c0fc', 16, () => dot(ctx, 24, -73.5, 2.5, '#e7f5ff'));
    ctx.save();
    ctx.globalAlpha *= 0.35;
    ctx.fillStyle = '#74c0fc';
    ctx.beginPath();
    ctx.moveTo(24, -74);
    ctx.lineTo(44, -84);
    ctx.lineTo(44, -66);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Hochdruck-Wasserkanone: dicker Schlauch, Messingrohr mit Ringen und Düse
  curve(ctx, [-6, -20, 6, -16, 14, -30], 5, '#c92a2a');
  polygon(
    ctx,
    [
      [12, -36],
      [38, -42],
      [39, -32],
      [13, -27],
    ],
    '#fab005',
  );
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, -37.5);
  ctx.lineTo(21, -28.5);
  ctx.moveTo(29, -39.5);
  ctx.lineTo(30, -30.5);
  ctx.stroke();
  polygon(
    ctx,
    [
      [38, -43],
      [46, -45],
      [47, -30],
      [39, -31],
    ],
    '#495057',
  );
  // Druckanzeige
  ellipse(ctx, 17, -41, 3.5, 3.5, '#f8f9fa');
  ctx.beginPath();
  ctx.moveTo(17, -41);
  ctx.lineTo(17 + Math.cos(pose.time * 3) * 2.5, -41 - Math.abs(Math.sin(pose.time * 3)) * 2.5);
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#e03131';
  ctx.stroke();
}

/** Husky-Eismagier: Zauberhut und Kristallstab. Evolution: Eiskrone und größerer Kristall. */
function drawHusky(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 11) * 5 : 0;
  const grey = dogLook(pose).primaryColor;
  const white = dogLook(pose).secondaryColor;
  const dark = '#495057';
  const glow = 1 + Math.sin(pose.time * 6) * 0.08;
  const wag = tailWag(pose, 9, 3);

  if (has(pose, 'snowflake_aura')) {
    // Arktis-Husky: kreisende Schneeflocken-Aura
    for (let i = 0; i < 6; i++) {
      const angle = pose.time * 0.9 + (i / 6) * Math.PI * 2;
      const x = Math.cos(angle) * 34;
      const y = -42 + Math.sin(angle) * 30;
      snowflake(ctx, x, y, 4 + (i % 2) * 1.5, pose.time * 1.5 + i, 0.55 + Math.sin(angle) * 0.35);
    }
  }

  leg(ctx, -10, -20, -swing, 5, dark);
  leg(ctx, 12, -20, swing, 5, dark);
  curve(ctx, [-17, -28, -29 + wag * 0.4, -36, -23 + wag, -47], 5, grey);
  ellipse(ctx, 0, -27, 18, 11, grey);
  ellipse(ctx, 3, -23, 11, 6, white);
  leg(ctx, -13, -20, swing, 5, white);
  leg(ctx, 9, -20, -swing, 5, white);
  ellipse(ctx, 17, -43, 12, 11, grey);
  ellipse(ctx, 20, -39, 8, 7, white);
  dot(ctx, 27, -41, 2, OUTLINE);
  dot(ctx, 19, -46, 2.8, '#ffffff');
  dot(ctx, 19.6, -46, 1.6, '#339af0');
  // Zauberhut
  polygon(
    ctx,
    [
      [5, -52],
      [29, -52],
      [15, -80],
    ],
    '#3b5bdb',
  );
  ellipse(ctx, 17, -52, 15, 3.6, '#3b5bdb');
  dot(ctx, 16, -62, 2.4, '#ffd43b');
  if (has(pose, 'ice_crown')) {
    // Eiskristall-Krone am Hutrand, die mittleren Zacken höher
    glowing(ctx, '#a5d8ff', 8, () => {
      [5, 11, 17, 23, 29].forEach((x, index) => {
        const height = index === 2 ? 15 : index % 2 === 1 ? 12 : 9;
        polygon(
          ctx,
          [
            [x - 3.5, -53],
            [x, -53 - height],
            [x + 3.5, -53],
          ],
          '#d0ebff',
        );
      });
    });
    dot(ctx, 17, -60, 1.8, '#ffffff');
  }
  // Stab mit Eiskristall
  curve(ctx, [27, -6, 29, -34, 31, -58], 2.5, '#7a3e12');
  const size = (has(pose, 'ice_crown') ? 12 : 8) * glow;
  polygon(
    ctx,
    [
      [31, -66 - size],
      [31 + size * 0.7, -66],
      [31, -66 + size],
      [31 - size * 0.7, -66],
    ],
    '#a5d8ff',
  );
}

/** Cerberus-Welpe: drei Köpfe, Stachelhalsband. Evolution: Flammenkrone und brennender Schwanz. */
function drawCerberus(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 8) * 5 : 0;
  const wag = tailWag(pose, 5, 5);
  const fur = dogLook(pose).primaryColor;
  const dark = '#431d1d';
  const muzzle = dogLook(pose).secondaryColor;

  const head = (cx: number, cy: number, phase: number) => {
    const flop = earFlop(pose, 8, 0.2) * 8 * (phase % 2 === 0 ? 1 : -1);
    polygon(
      ctx,
      [
        [cx - 8, cy - 7],
        [cx - 7 - flop * 0.4, cy - 19],
        [cx - 1, cy - 10],
      ],
      dark,
    );
    polygon(
      ctx,
      [
        [cx + 1, cy - 10],
        [cx + 8 + flop * 0.4, cy - 19],
        [cx + 8, cy - 6],
      ],
      dark,
    );
    ellipse(ctx, cx, cy, 12, 11, fur);
    if (has(pose, 'fire_mane')) {
      // Fletschende Schnauze: geöffnetes Maul mit Reißzähnen
      const snarl = 1.5 + Math.abs(Math.sin(pose.time * 6 + phase)) * 2;
      ellipse(ctx, cx + 9, cy + 1, 7, 4, muzzle);
      ellipse(ctx, cx + 9, cy + 6 + snarl, 6, 2.5, muzzle);
      ctx.fillStyle = '#5c0f0f';
      ctx.fillRect(cx + 4, cy + 4, 10, snarl + 1.5);
      ctx.fillStyle = '#ffffff';
      for (const tx of [cx + 5, cx + 9, cx + 13]) {
        ctx.beginPath();
        ctx.moveTo(tx - 1.5, cy + 4);
        ctx.lineTo(tx, cy + 6.5);
        ctx.lineTo(tx + 1.5, cy + 4);
        ctx.closePath();
        ctx.fill();
      }
      dot(ctx, cx + 15, cy, 2.2, OUTLINE);
      // Glühende Augen mit böser Braue
      glowing(ctx, '#ff6b6b', 10, () => dot(ctx, cx + 3, cy - 3, 3, dogLook(pose).eyeColor));
      dot(ctx, cx + 3.6, cy - 3, 1.2, '#fff5f5');
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 2, cy - 8);
      ctx.lineTo(cx + 7, cy - 5);
      ctx.stroke();
      return;
    }
    ellipse(ctx, cx + 9, cy + 3, 7, 5, muzzle);
    dot(ctx, cx + 15, cy + 1, 2.2, OUTLINE);
    dot(ctx, cx + 3, cy - 3, 2.8, dogLook(pose).eyeColor);
    dot(ctx, cx + 3.6, cy - 3, 1.2, OUTLINE);
  };

  leg(ctx, -18, -24, -swing, 9, dark);
  leg(ctx, 18, -24, swing, 9, dark);
  curve(ctx, [-28, -40, -44, -44, -47, -60 + wag], 5, fur);
  if (has(pose, 'flame_tail')) {
    flame(ctx, -47, -60 + wag, 14, pose.time);
    // Brennende Feuermähne entlang Nacken und Rücken
    const mane: ReadonlyArray<[number, number, number]> = [
      [-16, -56, 12],
      [-4, -60, 15],
      [8, -66, 16],
      [2, -80, 13],
      [20, -78, 14],
      [16, -88, 11],
    ];
    mane.forEach(([x, y, size], index) => flame(ctx, x, y, size, pose.time + index * 0.7));
  }
  ellipse(ctx, 0, -40, 30, 20, fur);
  leg(ctx, -24, -24, swing, 9, fur);
  leg(ctx, 12, -24, -swing, 9, fur);
  // Drei Köpfe: hinten oben, vorn unten, Mitte zuletzt
  head(12, -72, 0);
  head(36, -42, 1);
  // Stachelhalsband
  curve(ctx, [14, -56, 22, -50, 26, -38], 4, '#adb5bd');
  head(30, -60, 2);
  if (has(pose, 'fire_mane')) {
    polygon(
      ctx,
      [
        [21, -71],
        [20, -86],
        [26, -78],
        [30, -89],
        [34, -78],
        [40, -86],
        [39, -71],
      ],
      '#fd7e14',
    );
    dot(ctx, 30, -76, 2.2, '#ffd43b');
  }
}

/**
 * Goldener Wachhund: schlanker Wächter mit Stehohren, Wachmütze und Sternmarke am Halsband.
 * Evolution (Platin-Wachhund): Platin-Brustpanzer, Federbusch und Lanze.
 */
function drawGoldWachhund(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 13) * 6 : 0;
  const wag = tailWag(pose, 11, 4);
  const flop = earFlop(pose, 13, 0.12) * 8;
  const gold = dogLook(pose).primaryColor;
  const dark = dogLook(pose).secondaryColor;
  const shine = '#fff3bf';

  leg(ctx, -14, -24, -swing, 5, dark);
  leg(ctx, 15, -24, swing, 5, dark);
  curve(ctx, [-21, -32, -31, -40 + wag * 0.4, -33 + wag, -52], 3, gold);
  ellipse(ctx, 0, -31, 22, 11, gold);
  // Glanzlicht auf dem Rücken
  curve(ctx, [-12, -38, -2, -41, 8, -38], 1.5, shine);
  leg(ctx, -17, -24, swing, 5, gold);
  leg(ctx, 12, -24, -swing, 5, gold);
  // Hals und Kopf
  curve(ctx, [14, -36, 18, -44, 21, -50], 8, gold);
  polygon(
    ctx,
    [
      [16, -58],
      [14 - flop, -76],
      [23, -62],
    ],
    dark,
  );
  ellipse(ctx, 24, -55, 10, 9, gold);
  ellipse(ctx, 35, -52, 8, 4.5, gold, 0.1);
  dot(ctx, 42, -53, 2.3, OUTLINE);
  eye(ctx, 27, -58, 2.6, dogLook(pose).eyeColor);

  if (has(pose, 'platinum_armor')) {
    // Platin-Brustpanzer mit Nieten
    polygon(
      ctx,
      [
        [-10, -40],
        [20, -42],
        [22, -24],
        [-8, -22],
      ],
      '#e9ecef',
    );
    for (const [nx, ny] of [
      [-5, -37],
      [16, -38],
      [-4, -26],
      [17, -27],
    ]) {
      dot(ctx, nx, ny, 1.5, '#868e96');
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-4, -38);
    ctx.lineTo(10, -39);
    ctx.stroke();
    // Platinhelm mit blauem Federbusch
    ctx.beginPath();
    ctx.arc(24, -60, 10.5, Math.PI * 1.05, Math.PI * 1.95);
    ctx.closePath();
    ctx.fillStyle = '#dee2e6';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    curve(ctx, [22, -70, 14, -82 + Math.sin(pose.time * 6) * 2, 4, -78], 4, '#4dabf7');
    // Lanze mit goldener Spitze
    curve(ctx, [6, -18, 26, -40, 48, -66], 2.5, '#868e96');
    polygon(
      ctx,
      [
        [46, -63],
        [54, -74],
        [50, -61],
      ],
      '#ffd43b',
    );
  } else {
    // Wachmütze mit goldenem Schirm
    polygon(
      ctx,
      [
        [15, -62],
        [32, -63],
        [30, -70],
        [17, -70],
      ],
      '#1c3d7a',
    );
    polygon(
      ctx,
      [
        [26, -63],
        [38, -61],
        [32, -65],
      ],
      '#ffd43b',
    );
  }
  // Halsband mit Sternmarke
  curve(ctx, [15, -45, 20, -42, 25, -46], 3, '#c92a2a');
  ctx.save();
  ctx.translate(21, -40);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 4.5 : 2;
    const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
    ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  ctx.closePath();
  ctx.fillStyle = '#ffd43b';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.restore();
}

/** Gegner-Figur. Hunde zeichnet der DogRenderer aus ihrem Aussehens-Profil. */
export function drawSprite(ctx: Ctx, kind: EnemySpriteKind, pose: SpritePose): void {
  ctx.lineJoin = 'round';
  drawBody(ctx, kind, pose);
}

/** Körper eines Hundes je Körperbau; die Zubehör-Ebenen kommen aus pose.look. */
const DOG_BODIES: Record<DogBodyShape, (ctx: Ctx, pose: SpritePose) => void> = {
  dachshund: drawDackel,
  pug: drawMops,
  greyhound: drawWindhund,
  poodle: drawPudel,
  st_bernard: drawBernhardiner,
  chihuahua: drawChihuahua,
  shiba: drawShiba,
  dalmatian: drawDalmatiner,
  husky: drawHusky,
  cerberus: drawCerberus,
  anubis: drawAnubis,
  fenrir: drawFenrir,
  golden_guard: drawGoldWachhund,
  terrier: drawDonnerterrier,
  mastiff: drawFelsdogge,
  spitz: drawSturmspitz,
  sabertooth: drawSaebelzahn,
  mammoth: drawMammut,
  raptor: drawRaptor,
  trex: drawTrex,
  pinscher: drawCyberpinscher,
  standard: drawWindhund,
};

/** Zeichnet den Körper eines Hundes (Beine, Ohren, Schwanz, Zubehör) mit Blick nach rechts. */
export function drawDogBody(ctx: Ctx, shape: DogBodyShape, pose: SpritePose): void {
  ctx.lineJoin = 'round';
  DOG_BODIES[shape](ctx, pose);
}

/** Evolutionsform: pulsierende Leuchtaura in der Profilfarbe hinter dem Körper. */
export function drawEvolvedAura(ctx: Ctx, height: number, time: number, color: string): void {
  const pulse = 0.5 + Math.sin(time * 5) * 0.5;
  const glow = ctx.createRadialGradient(0, -height * 0.45, 2, 0, -height * 0.45, height * 0.75);
  glow.addColorStop(0, rgba(color, 0.55 + pulse * 0.2));
  glow.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, -height * 0.45, height * 0.75, 0, Math.PI * 2);
  ctx.fill();
}

/** Mindestgröße für Aura und Flügel der True Form, damit sie auch bei flachen Hunden wirken. */
const TRUE_FORM_MIN_SIZE = 60;

/** '#rrggbb' als rgba()-Text mit Deckkraft. */
function rgba(hex: string, alpha: number): string {
  const value = parseInt(hex.slice(1), 16);
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
}

/** Fünfzackiger Stern um (x, y). */
function star(ctx: Ctx, x: number, y: number, outer: number, rotation: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : outer * 0.45;
    const angle = (i / 10) * Math.PI * 2 + rotation - Math.PI / 2;
    ctx.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
  }
  ctx.closePath();
}

/** True Form: tiefviolette Galaxie-Aura mit Leuchtrand in der Farbe des Hundes und funkelnden Sternen. */
export function drawCosmicAura(ctx: Ctx, height: number, time: number, color: string): void {
  const cy = -height * 0.5;
  const radius = Math.max(height, TRUE_FORM_MIN_SIZE) * 0.95;
  const pulse = 0.5 + Math.sin(time * 4) * 0.5;
  ctx.save();
  const glow = ctx.createRadialGradient(0, cy, 2, 0, cy, radius);
  glow.addColorStop(0, `rgba(255, 255, 255, ${0.55 + pulse * 0.2})`);
  glow.addColorStop(0.35, rgba(color, 0.5 + pulse * 0.15));
  glow.addColorStop(0.7, 'rgba(95, 61, 196, 0.35)');
  glow.addColorStop(1, 'rgba(59, 29, 110, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  // Funkelnde Sterne in der Aura
  for (let i = 0; i < 7; i++) {
    const angle = i * 2.39 + time * 0.3;
    const distance = radius * (0.45 + ((i * 37) % 40) / 100);
    const twinkle = 0.5 + Math.sin(time * 6 + i * 1.7) * 0.5;
    ctx.globalAlpha = 0.4 + twinkle * 0.6;
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#fff3bf';
    star(ctx, Math.cos(angle) * distance, cy + Math.sin(angle) * distance * 0.8, 1.6 + twinkle * 1.6, time);
    ctx.fill();
  }
  ctx.restore();
}

/** True Form: zwei leuchtende Federflügel am Rücken, die im Takt schlagen (beim Laufen schneller). */
export function drawWings(ctx: Ctx, height: number, pose: SpritePose, color: string): void {
  const flap = Math.sin(pose.time * (pose.moving ? 9 : 3.5)) * 0.18;
  const rootX = -height * 0.12;
  const rootY = -height * 0.62;
  // Flache Hunde (Dackel) bekommen trotzdem gut sichtbare Flügel.
  const span = Math.max(height, TRUE_FORM_MIN_SIZE) * 0.62;
  // Hinterer Flügel blasser, vorderer kräftig
  for (const [offset, alpha] of [
    [-0.35, 0.55],
    [0, 1],
  ] as const) {
    ctx.save();
    ctx.translate(rootX, rootY);
    ctx.rotate(-0.55 + offset * 0.4 + flap);
    ctx.globalAlpha *= alpha;
    const gradient = ctx.createLinearGradient(0, 0, -span, -span * 0.4);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(0.5, rgba(color, 0.95));
    gradient.addColorStop(1, rgba(color, 0.55));
    ctx.fillStyle = gradient;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    // Drei gestaffelte Federreihen
    for (let row = 0; row < 3; row++) {
      const length = span * (1 - row * 0.22);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-length * 0.5, -length * 0.55 + row * 6, -length, -length * 0.25 + row * 8);
      for (let feather = 0; feather < 4; feather++) {
        const t = 1 - (feather + 1) / 4;
        ctx.quadraticCurveTo(
          -length * (t + 0.12),
          -length * 0.05 + row * 8 + 10,
          -length * t,
          -length * 0.02 + row * 8 * t,
        );
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** True Form: schwebender, leuchtender Heiligenschein über dem Kopf. */
export function drawHalo(ctx: Ctx, height: number, time: number): void {
  const y = -height * 1.04 + Math.sin(time * 3) * 2;
  ctx.save();
  ctx.shadowColor = '#ffe066';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.ellipse(height * 0.12, y, height * 0.2, height * 0.06, -0.1, 0, Math.PI * 2);
  ctx.lineWidth = 5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#ffd43b';
  ctx.stroke();
  ctx.restore();
}

/** True Form: kleine Sterne kreisen auf einer Ellipse um den Körper. */
export function drawOrbitStars(ctx: Ctx, height: number, time: number, color: string): void {
  const count = 5;
  ctx.save();
  for (let i = 0; i < count; i++) {
    const angle = time * 1.8 + (i / count) * Math.PI * 2;
    const x = Math.cos(angle) * height * 0.62;
    const y = -height * 0.45 + Math.sin(angle) * height * 0.16;
    // Sterne „hinter" dem Körper werden kleiner und blasser
    const depth = 0.55 + (Math.sin(angle) + 1) * 0.225;
    ctx.globalAlpha = depth;
    ctx.fillStyle = i % 2 === 0 ? color : '#ffffff';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.2;
    star(ctx, x, y, 3.5 * depth + 1.5, time * 3 + i);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** Goldene Funken, die um die Evolutionsform aufsteigen und dabei verglühen. */
export function drawGoldParticles(ctx: Ctx, height: number, time: number): void {
  const count = 8;
  const baseAlpha = ctx.globalAlpha;
  ctx.save();
  for (let i = 0; i < count; i++) {
    const phase = (time * 0.55 + i / count) % 1;
    const x = Math.sin(i * 2.4 + time * 1.3) * height * 0.42;
    const y = -height * 0.05 - phase * height * 1.05;
    const size = 3.2 * (1 - phase) + 0.8;
    ctx.globalAlpha = baseAlpha * Math.min(1, (1 - phase) * 1.6) * 0.95;
    ctx.fillStyle = i % 3 === 0 ? '#fff3bf' : '#ffd43b';
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const r = k % 2 === 0 ? size : size * 0.35;
      const angle = (k / 8) * Math.PI * 2 + time * 2;
      ctx.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Cyber-Kater: geduckte Roboter-Katze aus gebürstetem Stahl mit Visier-Auge, Antennen-Ohren und LED-Kabelschwanz. */
function drawCyberkater(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 30) * 9 : 0;
  const tail = Math.sin(pose.time * 8) * 4;
  const steel = '#ced4da';
  const dark = '#868e96';
  const neon = '#3bc9db';

  // Cyan-Tempo-Streifen beim Sprinten
  if (pose.moving) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(59, 201, 219, 0.6)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const offset = (pose.time * 300 + i * 13) % 18;
      ctx.beginPath();
      ctx.moveTo(-30 - offset, -14 - i * 8);
      ctx.lineTo(-46 - offset, -14 - i * 8);
      ctx.stroke();
    }
  }
  leg(ctx, -13, -17, -swing, 4, dark);
  leg(ctx, 11, -17, swing, 4, dark);
  // Kabelschwanz mit leuchtender Spitze
  curve(ctx, [-18, -24, -32, -26, -34 + tail, -42], 3, '#495057');
  glowing(ctx, neon, 10, () => dot(ctx, -34 + tail, -43, 3, neon));
  // Rumpf mit Panzerplatten und Lüftungsschlitzen
  ctx.beginPath();
  ctx.roundRect(-20, -32, 38, 16, 7);
  ctx.fillStyle = steel;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = dark;
  ctx.beginPath();
  ctx.moveTo(-6, -32);
  ctx.lineTo(-6, -16);
  ctx.moveTo(6, -32);
  ctx.lineTo(6, -16);
  for (const y of [-27, -24, -21]) {
    ctx.moveTo(-16, y);
    ctx.lineTo(-10, y);
  }
  ctx.stroke();
  // Leuchtstreifen an der Flanke
  glowing(ctx, neon, 6, () => {
    ctx.fillStyle = neon;
    ctx.fillRect(-2, -28, 6, 2.5);
  });
  leg(ctx, -16, -17, swing, 4, steel);
  leg(ctx, 8, -17, -swing, 4, steel);
  // Kopf mit Antennen-Ohren
  polygon(
    ctx,
    [
      [14, -40],
      [15, -54],
      [21, -44],
    ],
    steel,
  );
  polygon(
    ctx,
    [
      [25, -44],
      [32, -53],
      [31, -39],
    ],
    steel,
  );
  glowing(ctx, '#ff6b6b', 6, () => {
    dot(ctx, 15, -55, 1.8, '#ff6b6b');
    dot(ctx, 32, -54, 1.8, '#ff6b6b');
  });
  ellipse(ctx, 23, -36, 11, 9, steel);
  // Durchgehendes Visier-Auge mit Scan-Punkt
  ctx.beginPath();
  ctx.roundRect(15, -41, 19, 6, 3);
  ctx.fillStyle = '#212529';
  ctx.fill();
  const scan = 17 + ((Math.sin(pose.time * 6) + 1) / 2) * 14;
  glowing(ctx, neon, 10, () => dot(ctx, scan, -38, 2.2, neon));
  // Schnauzen-Gitter und Metall-Schnurrhaare
  ctx.fillStyle = dark;
  ctx.fillRect(28, -33, 6, 4);
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#495057';
  ctx.beginPath();
  ctx.moveTo(33, -31);
  ctx.lineTo(42, -33);
  ctx.moveTo(33, -30);
  ctx.lineTo(42, -28);
  ctx.stroke();
}

/**
 * Alchemisten-Perser: plüschiger Perserkater im grünen Laborkittel mit Schutzbrille auf der Stirn,
 * Fläschchen-Gürtel und einem brodelnden Kolben in der Pfote (abwechselnd Gift und Eis).
 */
function drawAlchemist(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 5) * 5 : 0;
  const tail = Math.sin(pose.time * 3) * 6;
  const sway = Math.sin(pose.time * 2.5) * 2;
  const fur = '#ffe8cc';
  const shade = '#f8d9b0';
  const icy = pose.time % 2 < 1;
  const brew = icy ? '#74c0fc' : '#69db7c';

  leg(ctx, -16, -22, -swing, 10, shade);
  leg(ctx, 18, -22, swing, 10, shade);
  curve(ctx, [-26, -36, -54, -44, -46 + tail, -74], 10, fur);
  // Laborkittel
  polygon(
    ctx,
    [
      [-4, -84],
      [-40, -14],
      [-12, -10],
      [22, -16],
      [18, -70],
    ],
    '#2f9e44',
  );
  ctx.strokeStyle = '#ffd43b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-40, -14);
  ctx.lineTo(-12, -10);
  ctx.lineTo(22, -16);
  ctx.stroke();
  ellipse(ctx, 0, -46, 32, 27, fur);
  for (const [x, y] of [
    [-24, -58],
    [-28, -38],
  ]) {
    ellipse(ctx, x, y, 8, 7, fur);
  }
  // Gürtel mit kleinen Fläschchen
  ctx.fillStyle = '#5c3d2e';
  ctx.fillRect(-26, -34, 52, 6);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = OUTLINE;
  ctx.strokeRect(-26, -34, 52, 6);
  for (const [x, color] of [
    [-16, '#da77f2'],
    [-6, '#69db7c'],
    [4, '#74c0fc'],
  ] as Array<[number, string]>) {
    ctx.beginPath();
    ctx.roundRect(x, -30, 7, 10, 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.stroke();
  }
  leg(ctx, -20, -22, swing, 10, fur);
  leg(ctx, 12, -22, -swing, 10, fur);
  // Brodelnder Kolben in der Vorderpfote
  ctx.save();
  ctx.translate(38, -46 + sway);
  ctx.beginPath();
  ctx.moveTo(-3, -18);
  ctx.lineTo(-3, -10);
  ctx.lineTo(-10, 2);
  ctx.quadraticCurveTo(0, 8, 10, 2);
  ctx.lineTo(3, -10);
  ctx.lineTo(3, -18);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  glowing(ctx, brew, 12, () => {
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.quadraticCurveTo(0, 6, 8, 0);
    ctx.lineTo(5, -5);
    ctx.lineTo(-5, -5);
    ctx.closePath();
    ctx.fillStyle = brew;
    ctx.fill();
  });
  for (let i = 0; i < 3; i++) {
    const rise = (pose.time * 1.6 + i / 3) % 1;
    ctx.globalAlpha = 1 - rise;
    dot(ctx, Math.sin(i * 2 + pose.time * 4) * 3, -20 - rise * 18, 2.2 + i * 0.6, brew);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  ellipse(ctx, 34, -42 + sway, 7, 6, fur);
  // Breiter, flacher Perserkopf
  polygon(
    ctx,
    [
      [4, -80],
      [4, -98],
      [16, -86],
    ],
    fur,
  );
  polygon(
    ctx,
    [
      [32, -86],
      [44, -98],
      [42, -78],
    ],
    fur,
  );
  ellipse(ctx, 24, -70, 24, 19, fur);
  // Schutzbrille auf der Stirn
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#495057';
  ctx.beginPath();
  ctx.moveTo(2, -82);
  ctx.lineTo(46, -82);
  ctx.stroke();
  for (const x of [16, 32]) {
    ellipse(ctx, x, -83, 6.5, 5.5, '#99e9f2');
    dot(ctx, x - 2, -85, 1.6, '#ffffff');
  }
  // Mürrische Augen, platte Nase, Schnurrbart
  for (const x of [17, 33]) {
    ellipse(ctx, x, -71, 4.5, 3.6, '#fab005');
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x - 0.7, -74, 1.5, 6);
    ctx.fillStyle = fur;
    ctx.fillRect(x - 5, -76, 10, 3);
  }
  ellipse(ctx, 26, -61, 6.5, 4, '#ffffff');
  dot(ctx, 26, -63, 2.2, '#e64980');
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = '#868e96';
  ctx.beginPath();
  ctx.moveTo(32, -62);
  ctx.lineTo(48, -65);
  ctx.moveTo(32, -60);
  ctx.lineTo(48, -59);
  ctx.stroke();
}

/** Samurai-Luchs: Luchs mit Pinselohren in roter Samurai-Rüstung, Kabuto-Helm und erhobenem Katana. */
function drawSamurailuchs(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 9) * 6 : 0;
  const tail = Math.sin(pose.time * 5) * 2;
  const breath = Math.sin(pose.time * 3) * 1.2;
  const fur = '#d9a066';
  const shade = '#b9844f';
  const armor = '#c92a2a';

  leg(ctx, -12, -26, -swing, 8, shade);
  leg(ctx, 12, -26, swing, 8, shade);
  // Kurzer Stummelschwanz mit schwarzer Spitze
  curve(ctx, [-18, -40, -26, -42, -28, -50 + tail], 6, fur);
  dot(ctx, -28, -51 + tail, 3.4, OUTLINE);
  // Körper mit geschuppter Rüstung
  ellipse(ctx, 0, -44 + breath, 22, 22, fur);
  polygon(
    ctx,
    [
      [-20, -56],
      [18, -60],
      [20, -30],
      [-18, -26],
    ],
    armor,
  );
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#ffd43b';
  ctx.beginPath();
  for (const y of [-50, -42, -34]) {
    ctx.moveTo(-18, y + 2);
    ctx.lineTo(19, y - 2);
  }
  ctx.stroke();
  // Schulterplatten
  polygon(
    ctx,
    [
      [-26, -60],
      [-8, -64],
      [-10, -50],
      [-28, -48],
    ],
    '#a61e4d',
  );
  leg(ctx, -16, -26, swing, 8, fur);
  leg(ctx, 8, -26, -swing, 8, fur);
  // Katana hoch erhoben, Klinge glänzt
  ctx.save();
  ctx.translate(26, -50 + breath);
  ctx.rotate(-0.9 + Math.sin(pose.time * 2) * 0.05);
  ctx.fillStyle = '#212529';
  ctx.fillRect(-2.5, -2, 5, 14);
  ctx.fillStyle = '#fcc419';
  ctx.fillRect(-6, -4, 12, 3);
  glowing(ctx, '#e7f5ff', 8, () => {
    ctx.beginPath();
    ctx.moveTo(-2, -4);
    ctx.lineTo(-2, -50);
    ctx.quadraticCurveTo(2, -56, 4, -50);
    ctx.lineTo(2, -4);
    ctx.closePath();
    ctx.fillStyle = '#f1f3f5';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
  });
  ctx.restore();
  ellipse(ctx, 26, -50 + breath, 6, 5.5, fur);
  // Kopf mit Backenbart und Pinselohren
  polygon(
    ctx,
    [
      [8, -70],
      [10, -88],
      [18, -74],
    ],
    fur,
  );
  polygon(
    ctx,
    [
      [26, -74],
      [34, -88],
      [34, -68],
    ],
    fur,
  );
  curve(ctx, [10, -88, 10, -94, 8, -98], 2, OUTLINE);
  curve(ctx, [34, -88, 35, -94, 37, -98], 2, OUTLINE);
  polygon(
    ctx,
    [
      [6, -62],
      [0, -52],
      [12, -56],
    ],
    '#f1f3f5',
  );
  ellipse(ctx, 22, -64, 16, 13, fur);
  // Kabuto-Helm mit goldenem Halbmond
  ctx.beginPath();
  ctx.arc(21, -70, 15, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = '#343a40';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(21, -88, 9, 0.2, Math.PI - 0.2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#fcc419';
  ctx.stroke();
  // Entschlossene Augen
  for (const x of [17, 29]) {
    ellipse(ctx, x, -64, 3.6, 3, '#94d82d');
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x - 0.6, -66.5, 1.3, 5);
  }
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = OUTLINE;
  ctx.beginPath();
  ctx.moveTo(12, -69);
  ctx.lineTo(20, -67);
  ctx.moveTo(25, -67);
  ctx.lineTo(33, -69);
  ctx.stroke();
  dot(ctx, 32, -58, 2, '#e64980');
}

/**
 * Katzen-Zeppelin: violettes Luftschiff mit Katzengesicht am Bug, Ohren auf dem Rumpf,
 * kreisendem Heckpropeller und einer Gondel mit Kater-Pilot und Bombenschacht.
 */
function drawZeppelin(ctx: Ctx, pose: SpritePose): void {
  const bob = Math.sin(pose.time * 1.6) * 2;
  const hull = '#7048e8';
  const light = '#9775fa';
  ctx.save();
  ctx.translate(0, bob);
  // Gondel mit Seilen
  ctx.lineWidth = 2;
  ctx.strokeStyle = OUTLINE;
  ctx.beginPath();
  ctx.moveTo(-18, -44);
  ctx.lineTo(-14, -20);
  ctx.moveTo(18, -44);
  ctx.lineTo(14, -20);
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-26, -22, 52, 20, 6);
  ctx.fillStyle = '#5c3d2e';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Bombenschacht und Pilot im Fenster
  ctx.fillStyle = '#212529';
  ctx.fillRect(-20, -4, 14, 4);
  ctx.beginPath();
  ctx.roundRect(2, -19, 18, 12, 3);
  ctx.fillStyle = '#c5f6fa';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ellipse(ctx, 11, -12, 5, 4.5, '#ffa94d');
  polygon(
    ctx,
    [
      [7, -15],
      [8, -20],
      [10, -16],
    ],
    '#ffa94d',
  );
  polygon(
    ctx,
    [
      [12, -16],
      [14, -20],
      [15, -15],
    ],
    '#ffa94d',
  );
  ctx.fillStyle = '#495057';
  ctx.fillRect(7, -14, 9, 2);
  // Heckflossen
  polygon(
    ctx,
    [
      [-58, -70],
      [-82, -96],
      [-70, -70],
    ],
    light,
  );
  polygon(
    ctx,
    [
      [-58, -58],
      [-82, -36],
      [-70, -60],
    ],
    light,
  );
  // Propeller am Heck
  ellipse(ctx, -72, -64, 4, 4, '#495057');
  const blade = Math.abs(Math.sin(pose.time * 30)) * 14 + 2;
  ctx.beginPath();
  ctx.ellipse(-76, -64, 2.5, blade, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(206,212,218,0.85)';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  // Rumpf mit Nähten
  ellipse(ctx, 0, -64, 66, 26, hull);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#5f3dc4';
  for (const x of [-36, -12, 12]) {
    ctx.beginPath();
    ctx.ellipse(x, -64, 6, 25, 0, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.ellipse(-6, -76, 40, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Katzenohren oben auf dem Bug
  polygon(
    ctx,
    [
      [26, -84],
      [30, -100],
      [40, -86],
    ],
    hull,
  );
  polygon(
    ctx,
    [
      [44, -82],
      [56, -94],
      [55, -76],
    ],
    hull,
  );
  // Katzengesicht am Bug
  for (const x of [40, 54]) {
    ellipse(ctx, x, -68, 5, 6, '#ffe066');
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x - 0.8, -72, 1.6, 8);
  }
  dot(ctx, 60, -58, 2.6, '#f783ac');
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = OUTLINE;
  ctx.beginPath();
  ctx.moveTo(56, -55);
  ctx.quadraticCurveTo(52, -50, 48, -54);
  ctx.moveTo(62, -58);
  ctx.lineTo(76, -62);
  ctx.moveTo(62, -56);
  ctx.lineTo(76, -54);
  ctx.stroke();
  // Pfoten-Wappen auf der Flanke
  dot(ctx, -24, -62, 6, '#ffd43b');
  for (const [x, y] of [
    [-31, -71],
    [-25, -74],
    [-18, -71],
  ]) {
    dot(ctx, x, y, 2.6, '#ffd43b');
  }
  ctx.restore();
}

/**
 * Galaktischer Sphinx-Gott: schwebende Nacktkatze in Sphinx-Haltung mit gestreiftem Nemes-Kopftuch,
 * leuchtendem drittem Auge, Sternen-Aura und kreisenden Planeten.
 */
function drawSphinxgott(ctx: Ctx, pose: SpritePose): void {
  const float = Math.sin(pose.time * 1.8) * 3;
  const skin = '#f3d9c9';
  const shade = '#e3bfaa';
  const gold = '#fcc419';
  const lapis = '#3b5bdb';

  // Kosmische Aura mit Sternen
  ctx.save();
  const aura = ctx.createRadialGradient(10, -80, 10, 10, -80, 95);
  aura.addColorStop(0, 'rgba(116, 143, 252, 0.45)');
  aura.addColorStop(1, 'rgba(116, 143, 252, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(10, -80, 95, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  for (let i = 0; i < 6; i++) {
    const angle = pose.time * 0.8 + (i / 6) * Math.PI * 2;
    const twinkle = 1.4 + Math.abs(Math.sin(pose.time * 4 + i)) * 1.6;
    dot(ctx, 10 + Math.cos(angle) * 80, -80 + Math.sin(angle) * 34, twinkle, i % 2 === 0 ? '#ffffff' : '#bac8ff');
  }
  ctx.save();
  ctx.translate(0, float);
  // Schwebende Sternen-Plattform
  ctx.beginPath();
  ctx.ellipse(0, -6, 60, 9, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#364fc7';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  for (const x of [-40, -16, 8, 32]) dot(ctx, x, -6, 1.6, '#e7f5ff');
  // Liegender Körper mit ausgestreckten Vorderpfoten
  curve(ctx, [-44, -22, -66, -26, -60, -50 + Math.sin(pose.time * 2) * 5], 7, skin);
  ellipse(ctx, -14, -32, 40, 20, skin);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = shade;
  for (const x of [-30, -20, -10]) {
    ctx.beginPath();
    ctx.moveTo(x, -46);
    ctx.quadraticCurveTo(x + 3, -34, x, -22);
    ctx.stroke();
  }
  ellipse(ctx, 26, -18, 24, 6, skin);
  ellipse(ctx, 22, -12, 22, 5.5, shade);
  // Brustkragen aus Gold und Lapislazuli
  ellipse(ctx, 22, -52, 20, 16, skin);
  ctx.beginPath();
  ctx.arc(24, -60, 20, 0.3, Math.PI - 0.3);
  ctx.lineWidth = 7;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.strokeStyle = gold;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(24, -60, 20, 0.6, Math.PI - 0.6);
  ctx.lineWidth = 2;
  ctx.strokeStyle = lapis;
  ctx.stroke();
  // Nemes-Kopftuch mit Streifen
  polygon(
    ctx,
    [
      [4, -104],
      [44, -104],
      [52, -60],
      [36, -70],
      [12, -70],
      [-4, -60],
    ],
    gold,
  );
  ctx.lineWidth = 3;
  ctx.strokeStyle = lapis;
  for (const offset of [6, 14, 22]) {
    ctx.beginPath();
    ctx.moveTo(4 - offset * 0.2, -96 + offset * 1.5);
    ctx.lineTo(-4 + offset * 0.1, -60 - offset * 0.2);
    ctx.moveTo(44 + offset * 0.2, -96 + offset * 1.5);
    ctx.lineTo(52 - offset * 0.1, -60 - offset * 0.2);
    ctx.stroke();
  }
  // Große Ohren durch das Kopftuch
  polygon(
    ctx,
    [
      [6, -104],
      [-6, -132],
      [18, -110],
    ],
    skin,
  );
  polygon(
    ctx,
    [
      [30, -110],
      [54, -132],
      [42, -104],
    ],
    skin,
  );
  ellipse(ctx, 24, -88, 18, 17, skin);
  // Goldenes Stirnband mit Uräus-Schlange
  ctx.fillStyle = gold;
  ctx.fillRect(7, -104, 34, 6);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = OUTLINE;
  ctx.strokeRect(7, -104, 34, 6);
  curve(ctx, [24, -104, 20, -112, 26, -116], 3, '#2f9e44');
  // Drittes Auge auf der Stirn
  glowing(ctx, '#748ffc', 16, () => {
    ellipse(ctx, 24, -96, 4, 3, '#dbe4ff');
    dot(ctx, 24, -96, 1.6, lapis);
  });
  // Mandelaugen mit Kajal und schmalen Pupillen
  for (const x of [17, 31]) {
    glowing(ctx, '#91a7ff', 8, () => ellipse(ctx, x, -88, 5, 3.4, '#bac8ff'));
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x - 0.6, -91, 1.3, 6);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 4, -88);
    ctx.lineTo(x + 8, -90);
    ctx.stroke();
  }
  dot(ctx, 24, -80, 2.2, '#e599f7');
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = shade;
  ctx.beginPath();
  ctx.moveTo(24, -78);
  ctx.lineTo(24, -76);
  ctx.moveTo(20, -75);
  ctx.quadraticCurveTo(24, -72, 28, -75);
  ctx.stroke();
  ctx.restore();
  // Kreisender Planet vor dem Körper
  const orbit = pose.time * 1.3;
  const px = 10 + Math.cos(orbit) * 70;
  const py = -70 + Math.sin(orbit) * 22;
  ellipse(ctx, px, py, 7, 7, '#ff8787');
  ctx.beginPath();
  ctx.ellipse(px, py, 12, 3, -0.3, 0, Math.PI * 2);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#ffd8a8';
  ctx.stroke();
}

// ---------------------------------------------------------------- Banner-Hunde (v8)

/** Zackiger Blitz von (x1, y1) nach (x2, y2), leuchtend gelb mit weißem Kern. */
function lightning(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, seed: number): void {
  const steps = 4;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = '#ffe066';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const jitter = Math.sin(seed * 13.7 + i * 4.1) * 5;
    ctx.lineTo(x1 + (x2 - x1) * t + jitter, y1 + (y2 - y1) * t);
  }
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = '#ffd43b';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = '#fff9db';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

/** Wolke aus drei Kreisen mit Outline. */
function cloud(ctx: Ctx, x: number, y: number, size: number, fill: string): void {
  ellipse(ctx, x - size * 0.7, y + size * 0.15, size * 0.6, size * 0.45, fill);
  ellipse(ctx, x + size * 0.7, y + size * 0.15, size * 0.6, size * 0.45, fill);
  ellipse(ctx, x, y - size * 0.1, size * 0.8, size * 0.6, fill);
}

/** Donner-Terrier: drahtiger Terrier mit Blitz-Abzeichen und eigener Gewitterwolke über dem Kopf. */
function drawDonnerterrier(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 14) * 5 : 0;
  const wag = tailWag(pose, 14, 4);
  const fur = dogLook(pose).primaryColor;
  const dark = dogLook(pose).secondaryColor;
  const flop = earFlop(pose);

  leg(ctx, -12, -16, -swing, 5, dark);
  leg(ctx, 12, -16, swing, 5, dark);
  curve(ctx, [-17, -24, -22, -34, -20 + wag, -42], 3.5, fur);
  ellipse(ctx, 0, -24, 19, 10, fur);
  // Blitz-Abzeichen auf der Flanke
  polygon(
    ctx,
    [
      [-4, -32],
      [2, -32],
      [-1, -25],
      [4, -25],
      [-5, -15],
      [-2, -22],
      [-6, -22],
    ],
    '#ffd43b',
  );
  leg(ctx, -15, -16, swing, 5, fur);
  leg(ctx, 9, -16, -swing, 5, fur);
  // Kopf mit Bart und Kippohr
  ellipse(ctx, 18, -36, 11, 10, fur);
  ellipse(ctx, 26, -31, 7, 5, '#ffffff');
  dot(ctx, 32, -33, 2.2, OUTLINE);
  ctx.save();
  ctx.translate(12, -44);
  ctx.rotate(-0.5 + flop);
  polygon(
    ctx,
    [
      [0, 0],
      [6, -9],
      [9, 1],
    ],
    dark,
  );
  ctx.restore();
  eye(ctx, 21, -39, 2.6);
  // Gewitterwolke, die über dem Terrier mitschwebt
  const bob = Math.sin(pose.time * 2.4) * 2;
  const cloudY = -62 + bob;
  const cloudFill = has(pose, 'double_lightning') ? '#495057' : '#ced4da';
  cloud(ctx, 14, cloudY, has(pose, 'double_lightning') ? 15 : 11, cloudFill);
  const flash = (pose.time * 1.7) % 1;
  if (flash < 0.25) lightning(ctx, 14, cloudY + 6, 22, -42, Math.floor(pose.time * 1.7));
  if (has(pose, 'double_lightning')) {
    // Gewitter-Terrier: zweiter Blitz, leuchtende Augen und knisternde Funken am Fell
    if (flash > 0.5 && flash < 0.7) lightning(ctx, 4, cloudY + 6, -8, -30, Math.floor(pose.time * 1.7) + 7);
    glowing(ctx, dogLook(pose).eyeColor, 10, () => dot(ctx, 21.6, -39, 1.6, dogLook(pose).eyeColor));
    for (let i = 0; i < 4; i++) {
      const angle = pose.time * 5 + (i * Math.PI) / 2;
      dot(ctx, Math.cos(angle) * 22, -26 + Math.sin(angle) * 10, 1.6, '#fff3bf');
    }
  }
}

/** Fels-Dogge: wuchtige Dogge mit Felsplatten auf dem Rücken. Evolution: Granitpanzer mit Kristallen. */
function drawFelsdogge(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 8) * 5 : 0;
  const fur = dogLook(pose).primaryColor;
  const dark = dogLook(pose).secondaryColor;
  const rock = has(pose, 'granite_armor') ? '#6c5f53' : '#a39e93';

  leg(ctx, -18, -26, -swing, 9, dark);
  leg(ctx, 18, -26, swing, 9, dark);
  curve(ctx, [-30, -42, -40, -46, -42, -58], 4, fur);
  ellipse(ctx, 0, -42, 31, 19, fur);
  // Felsplatten auf dem Rücken
  const plates: ReadonlyArray<Array<[number, number]>> = [
    [
      [-24, -54],
      [-16, -66],
      [-6, -58],
    ],
    [
      [-8, -58],
      [2, -72],
      [12, -60],
    ],
    [
      [10, -58],
      [18, -68],
      [24, -54],
    ],
  ];
  for (const plate of plates) polygon(ctx, plate, rock);
  // Risse im Fell
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-14, -40);
  ctx.lineTo(-8, -34);
  ctx.lineTo(-10, -28);
  ctx.moveTo(6, -46);
  ctx.lineTo(10, -40);
  ctx.stroke();
  leg(ctx, -24, -26, swing, 9, fur);
  leg(ctx, 12, -26, -swing, 9, fur);
  // Breiter Kopf mit Hängelefzen
  ellipse(ctx, 30, -60, 16, 15, fur);
  ellipse(ctx, 40, -52, 10, 8, '#b5b9c0');
  dot(ctx, 48, -56, 2.6, OUTLINE);
  polygon(
    ctx,
    [
      [18, -70],
      [14, -82],
      [24, -74],
    ],
    dark,
  );
  dot(ctx, 31, -64, 2.6, '#ffd43b');
  dot(ctx, 31.8, -64, 1.2, OUTLINE);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(26, -70);
  ctx.lineTo(36, -67);
  ctx.stroke();
  if (has(pose, 'granite_armor')) {
    // Granit-Dogge: Brustpanzer aus Granit und leuchtende Kristalle
    polygon(
      ctx,
      [
        [18, -54],
        [30, -48],
        [32, -30],
        [20, -24],
        [12, -36],
      ],
      '#495057',
    );
    const shine = 0.6 + Math.sin(pose.time * 4) * 0.4;
    glowing(ctx, '#66d9e8', 10 * shine, () => {
      polygon(
        ctx,
        [
          [2, -72],
          [6, -84],
          [10, -72],
        ],
        '#99e9f2',
      );
      polygon(
        ctx,
        [
          [18, -68],
          [21, -77],
          [24, -66],
        ],
        '#99e9f2',
      );
      polygon(
        ctx,
        [
          [21, -42],
          [24, -48],
          [27, -40],
        ],
        '#c5f6fa',
      );
    });
  }
}

/** Sturm-Spitz: flauschiger Spitz mit Ringelschwanz, umweht von Windböen. Evolution: Orkanmähne. */
function drawSturmspitz(ctx: Ctx, pose: SpritePose): void {
  const hover = Math.sin(pose.time * 3) * 3 - 6;
  const swing = pose.moving ? Math.sin(pose.time * 10) * 4 : 0;
  const fur = dogLook(pose).primaryColor;
  const shade = dogLook(pose).secondaryColor;

  // Windböen unter den Pfoten: Der Spitz schwebt
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const phase = (pose.time * 1.4 + i / 3) % 1;
    ctx.strokeStyle = `rgba(116, 192, 252, ${0.8 * (1 - phase)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(-6 + i * 8, -4, 8 + phase * 10, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(0, hover);
  leg(ctx, -12, -22, -swing, 6, shade);
  leg(ctx, 12, -22, swing, 6, shade);
  // Ringelschwanz
  ctx.beginPath();
  ctx.arc(-18, -46, 10, 0, Math.PI * 2);
  ctx.fillStyle = fur;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-18, -46, 5, 0, Math.PI * 1.5);
  ctx.strokeStyle = shade;
  ctx.stroke();
  ellipse(ctx, 0, -32, 20, 13, fur);
  // Dicke Halskrause aus Fellzacken
  const ruffPoints: Array<[number, number]> = [];
  for (let i = 0; i <= 10; i++) {
    const angle = Math.PI * 0.55 + (i / 10) * Math.PI * 1.3;
    const r = i % 2 === 0 ? 17 : 12;
    ruffPoints.push([14 + Math.cos(angle) * r, -44 + Math.sin(angle) * r]);
  }
  polygon(ctx, ruffPoints, has(pose, 'tornado') ? '#d0ebff' : fur);
  leg(ctx, -15, -22, swing, 6, fur);
  leg(ctx, 9, -22, -swing, 6, fur);
  // Fuchskopf mit spitzen Ohren
  ellipse(ctx, 18, -50, 11, 10, fur);
  polygon(
    ctx,
    [
      [24, -50],
      [36, -46],
      [24, -43],
    ],
    fur,
  );
  dot(ctx, 36, -46, 2, OUTLINE);
  for (const x of [11, 20]) {
    polygon(
      ctx,
      [
        [x - 4, -57],
        [x, -68],
        [x + 4, -57],
      ],
      fur,
    );
  }
  eye(ctx, 21, -53, 2.6, dogLook(pose).eyeColor);
  ctx.restore();
  // Windspiralen, die um den Körper kreisen
  const gusts = has(pose, 'tornado') ? 5 : 3;
  for (let i = 0; i < gusts; i++) {
    const angle = pose.time * (has(pose, 'tornado') ? 3 : 2) + (i / gusts) * Math.PI * 2;
    const x = Math.cos(angle) * 30;
    const y = -40 + hover + Math.sin(angle) * 18;
    ctx.strokeStyle = has(pose, 'tornado') ? '#22d3ee' : '#74c0fc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 5, angle, angle + Math.PI * 1.3);
    ctx.stroke();
  }
  if (has(pose, 'tornado')) {
    // Orkan-Spitz: Mini-Tornado hinter dem Kopf
    glowing(ctx, '#22d3ee', 10, () => {
      for (let i = 0; i < 4; i++) {
        const width = 14 - i * 3;
        const y = -60 + hover - i * 7;
        const offset = Math.sin(pose.time * 8 + i) * 3;
        ctx.strokeStyle = '#99e9f2';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(-2 + offset, y, width, 3, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    });
  }
}

/** Säbelzahn-Boxer: gestreifter Boxer mit zwei langen Säbelzähnen. Evolution: Eispanzer und Frostzähne. */
function drawSaebelzahn(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 12) * 5 : 0;
  const wag = tailWag(pose, 12, 3);
  const fur = dogLook(pose).primaryColor;
  const dark = dogLook(pose).secondaryColor;
  const fang = has(pose, 'ice_crust') ? '#d0ebff' : '#fff9db';

  leg(ctx, -14, -20, -swing, 7, dark);
  leg(ctx, 14, -20, swing, 7, dark);
  curve(ctx, [-21, -32, -27, -36, -28 + wag, -42], 3, fur);
  ellipse(ctx, 0, -32, 22, 14, fur);
  // Tigerstreifen
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.5;
  for (const x of [-12, -4, 4]) {
    ctx.beginPath();
    ctx.moveTo(x, -45);
    ctx.quadraticCurveTo(x + 3, -38, x, -31);
    ctx.stroke();
  }
  leg(ctx, -17, -20, swing, 7, fur);
  leg(ctx, 11, -20, -swing, 7, fur);
  // Kantiger Boxer-Kopf mit dunkler Maske
  ellipse(ctx, 20, -48, 13, 12, fur);
  ellipse(ctx, 30, -44, 8, 7, '#5c3a1e');
  dot(ctx, 36, -46, 2.2, OUTLINE);
  polygon(
    ctx,
    [
      [12, -58],
      [10, -66],
      [18, -60],
    ],
    dark,
  );
  eye(ctx, 22, -52, 2.6, dogLook(pose).eyeColor);
  // Säbelzähne
  const bite = pose.moving ? 0 : Math.abs(Math.sin(pose.time * 3)) * 2;
  for (const x of [27, 33]) {
    polygon(
      ctx,
      [
        [x - 2, -40],
        [x + 0.5, -26 - bite],
        [x + 2.5, -40],
      ],
      fang,
    );
  }
  if (has(pose, 'ice_crust')) {
    // Eiszeit-Säbelzahn: Eiskruste auf dem Rücken und kalter Atem
    glowing(ctx, '#a5d8ff', 8, () => {
      for (const [x, height] of [
        [-14, 8],
        [-6, 11],
        [2, 9],
        [10, 7],
      ] as const) {
        polygon(
          ctx,
          [
            [x - 4, -44],
            [x, -44 - height],
            [x + 4, -44],
          ],
          '#e7f5ff',
        );
      }
    });
    const breath = (pose.time * 1.5) % 1;
    ctx.globalAlpha = 0.6 * (1 - breath);
    ellipse(ctx, 40 + breath * 16, -42 - breath * 4, 3 + breath * 5, 2 + breath * 3, '#e7f5ff');
    ctx.globalAlpha = 1;
  }
}

/** Mammut-Neufundländer: riesiger zotteliger Hund mit Stoßzähnen. Evolution: Gletscher-Stoßzähne und Schnee. */
function drawMammut(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 6) * 5 : 0;
  const fur = dogLook(pose).primaryColor;
  const dark = dogLook(pose).secondaryColor;
  const tusk = has(pose, 'snow_cover') ? '#c5f6fa' : '#fff3bf';

  leg(ctx, -22, -30, -swing, 12, dark);
  leg(ctx, 22, -30, swing, 12, dark);
  ellipse(ctx, 0, -52, 38, 26, fur);
  // Zotteliges Fell als Fransen am Bauch
  for (let x = -32; x <= 26; x += 8) {
    polygon(
      ctx,
      [
        [x - 4, -32],
        [x, -22 + Math.sin(pose.time * 4 + x) * 1.5],
        [x + 4, -32],
      ],
      fur,
    );
  }
  leg(ctx, -28, -30, swing, 12, fur);
  leg(ctx, 14, -30, -swing, 12, fur);
  // Massiger Kopf mit Fellhaube
  ellipse(ctx, 34, -70, 20, 18, fur);
  ellipse(ctx, 30, -86, 13, 7, dark);
  ellipse(ctx, 48, -62, 10, 8, '#7a5240');
  dot(ctx, 56, -65, 3, OUTLINE);
  eye(ctx, 38, -74, 3, dogLook(pose).eyeColor);
  // Geschwungene Stoßzähne
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(44, -56);
  ctx.quadraticCurveTo(66, -50, 62, -72);
  ctx.lineWidth = 9;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.strokeStyle = tusk;
  ctx.stroke();
  if (has(pose, 'snow_cover')) {
    // Gletscher-Mammut: Schneedecke auf dem Rücken und glitzernde Eiszapfen
    ellipse(ctx, -4, -76, 28, 7, '#f8f9fa');
    for (const x of [-20, -8, 4, 16]) {
      polygon(
        ctx,
        [
          [x - 3, -72],
          [x, -62],
          [x + 3, -72],
        ],
        '#d0ebff',
      );
    }
    const twinkle = 0.5 + Math.sin(pose.time * 7) * 0.5;
    glowing(ctx, '#99e9f2', 8 * twinkle, () => dot(ctx, 62, -72, 3, '#ffffff'));
  }
}

/** Raptor-Terrier: drahtiger Jagd-Terrier mit Schuppen und Sichelkralle. Evolution: Federkamm. */
function drawRaptor(ctx: Ctx, pose: SpritePose): void {
  const stride = pose.moving ? Math.sin(pose.time * 18) * 7 : 0;
  const fur = dogLook(pose).primaryColor;
  const dark = '#2b8a3e';
  const scale = dogLook(pose).secondaryColor;

  // Langer Balancierschwanz
  curve(ctx, [-12, -34, -32, -34, -44, -40 + Math.sin(pose.time * 6) * 3], 4, fur);
  leg(ctx, -6, -22, -stride, 6, dark);
  leg(ctx, 8, -22, stride, 6, dark);
  // Sichelkrallen an den Hinterpfoten
  for (const [x, s] of [
    [-6, -stride],
    [8, stride],
  ] as const) {
    curve(ctx, [x + s + 2, -3, x + s + 7, -6, x + s + 6, -11], 1.5, '#f8f9fa');
  }
  ellipse(ctx, 0, -34, 17, 11, fur);
  // Schuppen-Reihen
  for (let i = 0; i < 4; i++) dot(ctx, -10 + i * 6, -38 + (i % 2) * 3, 2.2, scale);
  // Vorgestreckter Hals und Kopf
  curve(ctx, [10, -40, 18, -50, 22, -52], 7, fur);
  ellipse(ctx, 26, -54, 10, 8, fur);
  polygon(
    ctx,
    [
      [30, -58],
      [44, -54],
      [30, -49],
    ],
    fur,
  );
  // Zähne an der Schnauze
  ctx.fillStyle = '#ffffff';
  for (const x of [34, 38]) {
    ctx.beginPath();
    ctx.moveTo(x, -52);
    ctx.lineTo(x + 1.2, -49);
    ctx.lineTo(x + 2.4, -52);
    ctx.closePath();
    ctx.fill();
  }
  dot(ctx, 28, -57, 2.6, '#ffd43b');
  dot(ctx, 28.8, -57, 1.2, OUTLINE);
  // Kurze Vorderpfoten
  curve(ctx, [14, -38, 20, -34, 22, -30], 2.5, dark);
  if (has(pose, 'feather_crest')) {
    // Velociraptor-Terrier: roter Federkamm und Jagdstreifen
    const ruffle = Math.sin(pose.time * 10) * 2;
    for (let i = 0; i < 4; i++) {
      polygon(
        ctx,
        [
          [16 + i * 3, -60],
          [12 + i * 4 + ruffle, -72 + i * 2],
          [20 + i * 3, -60],
        ],
        i % 2 === 0 ? '#e03131' : '#ff8787',
      );
    }
    ctx.strokeStyle = '#c92a2a';
    ctx.lineWidth = 2;
    for (const x of [-8, 0]) {
      ctx.beginPath();
      ctx.moveTo(x, -44);
      ctx.lineTo(x + 3, -30);
      ctx.stroke();
    }
  }
}

/** T-Rex-Bulldogge: Bulldogge im Dino-Kostüm mit Rückenstacheln und Mini-Ärmchen. Evolution: Lavarisse. */
function drawTrex(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 6) * 6 : 0;
  const suit = dogLook(pose).primaryColor;
  const dark = has(pose, 'lava_cracks') ? '#1f1410' : '#2b8a3e';
  const belly = dogLook(pose).secondaryColor;
  const roar = Math.max(0, Math.sin(pose.time * 2.2)) ** 6;

  leg(ctx, -16, -30, -swing, 13, dark);
  leg(ctx, 18, -30, swing, 13, dark);
  // Schwerer Schwanz
  polygon(
    ctx,
    [
      [-30, -56],
      [-62, -40 + Math.sin(pose.time * 3) * 3],
      [-28, -34],
    ],
    suit,
  );
  ellipse(ctx, 0, -52, 34, 26, suit);
  ellipse(ctx, 10, -44, 18, 16, belly);
  // Rückenstacheln
  const spikes: ReadonlyArray<[number, number, number]> = [
    [-24, -70, 10],
    [-12, -78, 13],
    [2, -80, 13],
    [16, -76, 11],
  ];
  for (const [x, y, size] of spikes) {
    polygon(
      ctx,
      [
        [x - size * 0.5, y + 6],
        [x, y - size * 0.6],
        [x + size * 0.5, y + 6],
      ],
      has(pose, 'lava_cracks') ? '#ff6b35' : '#fab005',
    );
    if (has(pose, 'lava_cracks')) flame(ctx, x, y - size * 0.6, 7, pose.time + x);
  }
  leg(ctx, -22, -30, swing, 13, suit);
  leg(ctx, 12, -30, -swing, 13, suit);
  // Winzige Dino-Ärmchen
  curve(ctx, [26, -50, 32, -46, 34, -40], 3, suit);
  // Kopf der Bulldogge mit breitem Unterkiefer
  ellipse(ctx, 36, -78, 20, 17, suit);
  ellipse(ctx, 44, -66 + roar * 4, 16, 8, '#c08552');
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 4; i++) {
    const x = 34 + i * 6;
    ctx.beginPath();
    ctx.moveTo(x - 2, -71 + roar * 4);
    ctx.lineTo(x, -76 + roar * 4);
    ctx.lineTo(x + 2, -71 + roar * 4);
    ctx.closePath();
    ctx.fill();
  }
  ellipse(ctx, 48, -80, 9, 7, '#c08552');
  dot(ctx, 55, -82, 3, OUTLINE);
  dot(ctx, 38, -86, 3.2, dogLook(pose).eyeColor);
  dot(ctx, 38.8, -86, 1.4, OUTLINE);
  if (has(pose, 'lava_cracks')) {
    // Vulkan-Rex: glühende Lavarisse im Panzer
    glowing(ctx, '#ff6b35', 10, () => {
      ctx.strokeStyle = '#ff922b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-20, -60);
      ctx.lineTo(-12, -52);
      ctx.lineTo(-16, -42);
      ctx.moveTo(-4, -66);
      ctx.lineTo(0, -58);
      ctx.moveTo(24, -88);
      ctx.lineTo(30, -82);
      ctx.stroke();
    });
  }
}

/** Cyber-Pinscher: Dobermann-Pinscher mit Neon-Visier und Schulter-Laserkanone. Evolution: Neon-Schaltkreise. */
function drawCyberpinscher(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 12) * 5 : 0;
  const fur = dogLook(pose).primaryColor;
  const tan = dogLook(pose).secondaryColor;
  const neon = dogLook(pose).eyeColor;
  const pulse = 0.6 + Math.sin(pose.time * 8) * 0.4;

  leg(ctx, -12, -26, -swing, 5, fur);
  leg(ctx, 14, -26, swing, 5, fur);
  curve(ctx, [-20, -36, -26, -42, -26, -50], 2.5, fur);
  ellipse(ctx, 0, -34, 21, 12, fur);
  ellipse(ctx, 6, -28, 10, 5, tan);
  leg(ctx, -15, -26, swing, 5, tan);
  leg(ctx, 11, -26, -swing, 5, tan);
  // Schlanker Kopf mit Stehohren
  ellipse(ctx, 20, -54, 10, 10, fur);
  polygon(
    ctx,
    [
      [24, -56],
      [38, -50],
      [24, -46],
    ],
    fur,
  );
  ellipse(ctx, 28, -48, 6, 3, tan);
  dot(ctx, 38, -50, 2, OUTLINE);
  for (const x of [14, 22]) {
    polygon(
      ctx,
      [
        [x - 3, -62],
        [x, -76],
        [x + 3, -62],
      ],
      fur,
    );
  }
  // Neon-Visier
  glowing(ctx, neon, 10 * pulse, () => {
    ctx.fillStyle = neon;
    ctx.fillRect(16, -60, 14, 4);
  });
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = OUTLINE;
  ctx.strokeRect(16, -60, 14, 4);
  // Schulter-Laserkanone
  ctx.fillStyle = '#868e96';
  ctx.fillRect(-6, -54, 22, 7);
  ctx.strokeRect(-6, -54, 22, 7);
  ctx.fillStyle = '#495057';
  ctx.fillRect(-2, -48, 8, 6);
  ctx.strokeRect(-2, -48, 8, 6);
  glowing(ctx, neon, 12 * pulse, () => dot(ctx, 17, -50.5, 2.6, neon));
  if (has(pose, 'circuit_lines')) {
    // Neon-Pinscher: leuchtende Schaltkreise auf dem Körper und doppelter Lauf
    glowing(ctx, neon, 6, () => {
      ctx.strokeStyle = neon;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-16, -34);
      ctx.lineTo(-8, -34);
      ctx.lineTo(-4, -38);
      ctx.lineTo(6, -38);
      ctx.moveTo(-12, -28);
      ctx.lineTo(0, -28);
      ctx.stroke();
      dot(ctx, 6, -38, 1.6, neon);
    });
    ctx.fillStyle = '#868e96';
    ctx.fillRect(-6, -60, 20, 5);
    ctx.strokeStyle = OUTLINE;
    ctx.strokeRect(-6, -60, 20, 5);
    glowing(ctx, neon, 10 * pulse, () => dot(ctx, 15, -57.5, 2, neon));
  }
}

/**
 * Kosmischer Anubis-Wächter: aufrecht stehender Schakal-Hund mit Goldkragen, Anch-Stab und
 * Sternen im Fell. Evolution: Sonnenscheibe hinter dem Kopf.
 */
function drawAnubis(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 7) * 4 : 0;
  const fur = dogLook(pose).primaryColor;
  const shade = '#2c3164';
  const gold = dogLook(pose).secondaryColor;
  const lapis = '#364fc7';
  const hover = Math.sin(pose.time * 2) * 2;

  if (has(pose, 'sun_disc')) {
    // Pharao-Anubis: rotierende Sonnenscheibe mit Strahlen
    ctx.save();
    ctx.translate(14, -100 + hover);
    ctx.rotate(pose.time * 0.6);
    glowing(ctx, '#ffd43b', 14, () => {
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2;
        polygon(
          ctx,
          [
            [Math.cos(angle - 0.12) * 20, Math.sin(angle - 0.12) * 20],
            [Math.cos(angle) * 32, Math.sin(angle) * 32],
            [Math.cos(angle + 0.12) * 20, Math.sin(angle + 0.12) * 20],
          ],
          '#ffe066',
        );
      }
      ellipse(ctx, 0, 0, 20, 20, '#fab005');
    });
    ctx.restore();
  }
  // Beine und Lendenschurz
  leg(ctx, -8, -36, -swing, 8, fur);
  leg(ctx, 10, -36, swing, 8, fur);
  polygon(
    ctx,
    [
      [-14, -48],
      [16, -48],
      [12, -26],
      [-10, -26],
    ],
    '#f8f9fa',
  );
  ctx.fillStyle = gold;
  ctx.fillRect(-2, -48, 6, 22);
  // Oberkörper mit Sternen im Fell
  ellipse(ctx, 2, -66, 16, 22, fur);
  for (let i = 0; i < 5; i++) {
    const twinkle = 0.5 + Math.sin(pose.time * 4 + i * 1.7) * 0.5;
    dot(ctx, -6 + ((i * 7) % 16), -78 + i * 5, 1 + twinkle, '#dbe4ff');
  }
  // Goldkragen mit Lapis-Streifen
  ellipse(ctx, 6, -82, 16, 6, gold);
  ctx.strokeStyle = lapis;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(6, -82, 11, 3.5, 0, 0, Math.PI);
  ctx.stroke();
  // Schakal-Kopf mit langen Ohren
  ellipse(ctx, 12, -96, 11, 10, fur);
  polygon(
    ctx,
    [
      [18, -100],
      [36, -92],
      [18, -88],
    ],
    fur,
  );
  dot(ctx, 36, -92, 2, OUTLINE);
  for (const x of [6, 14]) {
    polygon(
      ctx,
      [
        [x - 4, -102],
        [x, -124],
        [x + 4, -102],
      ],
      shade,
    );
  }
  glowing(ctx, '#748ffc', 10, () => dot(ctx, 17, -99, 2.6, '#bac8ff'));
  ctx.fillStyle = gold;
  ctx.fillRect(17, -97, 8, 1.6);
  // Anch-Stab, aus dem der Strahl kommt
  ctx.save();
  ctx.translate(30, hover);
  curve(ctx, [0, -10, 1, -50, 2, -84], 2.5, gold);
  ctx.beginPath();
  ctx.ellipse(2, -92, 5, 7, 0, 0, Math.PI * 2);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = gold;
  ctx.stroke();
  ctx.fillStyle = gold;
  ctx.fillRect(-6, -86, 16, 3);
  glowing(ctx, '#748ffc', 12, () => dot(ctx, 2, -92, 2.4, '#dbe4ff'));
  ctx.restore();
  // Arm, der den Stab hält
  curve(ctx, [10, -72, 22, -66, 30, -60], 4, fur);
}

/**
 * Mecha-Fenrir der Weltenfresser: stählerner Riesenwolf mit Panzerplatten, leuchtenden Nähten
 * und gesprengter Kette. Evolution: Runen-Glühen und Energie-Reißzähne.
 */
function drawFenrir(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 16) * 7 : 0;
  const steel = dogLook(pose).primaryColor;
  const plate = dogLook(pose).secondaryColor;
  const dark = '#212529';
  const glow = dogLook(pose).eyeColor;
  const pulse = 0.6 + Math.sin(pose.time * 9) * 0.4;
  const bite = pose.moving ? 0 : Math.abs(Math.sin(pose.time * 4)) * 4;

  // Tempo-Streifen beim Sprint
  if (pose.moving) {
    ctx.strokeStyle = `rgba(34, 211, 238, 0.6)`;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const y = -40 - i * 14;
      const offset = (pose.time * 300 + i * 19) % 24;
      ctx.beginPath();
      ctx.moveTo(-46 - offset, y);
      ctx.lineTo(-70 - offset, y);
      ctx.stroke();
    }
  }
  leg(ctx, -22, -30, -swing, 10, dark);
  leg(ctx, 22, -30, swing, 10, dark);
  // Gezackter Stahlschwanz
  polygon(
    ctx,
    [
      [-30, -58],
      [-54, -66 + Math.sin(pose.time * 8) * 3],
      [-44, -58],
      [-58, -54],
      [-30, -48],
    ],
    steel,
  );
  ellipse(ctx, 0, -50, 34, 20, steel);
  // Panzerplatten mit leuchtenden Nähten
  for (const [x, y] of [
    [-18, -58],
    [-2, -62],
    [14, -58],
  ] as const) {
    polygon(
      ctx,
      [
        [x - 8, y + 6],
        [x - 4, y - 6],
        [x + 6, y - 6],
        [x + 8, y + 6],
      ],
      plate,
    );
  }
  glowing(ctx, glow, 8 * pulse, () => {
    ctx.strokeStyle = glow;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-26, -44);
    ctx.lineTo(22, -44);
    ctx.stroke();
  });
  leg(ctx, -28, -30, swing, 10, steel);
  leg(ctx, 14, -30, -swing, 10, steel);
  // Gesprengte Kette am Hals
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(-4 - i * 7, -30 + i * 4 + Math.sin(pose.time * 6 + i) * 1.5, 4, 2.5, 0.4, 0, Math.PI * 2);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#adb5bd';
    ctx.stroke();
  }
  // Wolfskopf mit aufklappendem Kiefer
  ellipse(ctx, 32, -70, 17, 15, steel);
  polygon(
    ctx,
    [
      [40, -76],
      [62, -70],
      [42, -64],
    ],
    plate,
  );
  polygon(
    ctx,
    [
      [40, -62 + bite],
      [58, -60 + bite],
      [40, -56 + bite],
    ],
    plate,
  );
  ctx.fillStyle = has(pose, 'rune_glow') ? '#ffd8a8' : '#e3fafc';
  for (const x of [44, 50, 55]) {
    ctx.beginPath();
    ctx.moveTo(x - 1.5, -66);
    ctx.lineTo(x, -61 + bite * 0.5);
    ctx.lineTo(x + 1.5, -66);
    ctx.closePath();
    ctx.fill();
  }
  for (const x of [24, 34]) {
    polygon(
      ctx,
      [
        [x - 5, -82],
        [x, -98],
        [x + 5, -82],
      ],
      steel,
    );
  }
  glowing(ctx, glow, 12 * pulse, () => {
    polygon(
      ctx,
      [
        [34, -76],
        [44, -74],
        [35, -71],
      ],
      glow,
    );
  });
  if (has(pose, 'rune_glow')) {
    // Ragnarök-Fenrir: Runen auf den Platten und Energie um die Reißzähne
    glowing(ctx, '#ff922b', 10, () => {
      ctx.strokeStyle = '#ffa94d';
      ctx.lineWidth = 1.8;
      for (const [x, y] of [
        [-18, -60],
        [-2, -64],
        [14, -60],
      ] as const) {
        ctx.beginPath();
        ctx.moveTo(x, y - 4);
        ctx.lineTo(x, y + 4);
        ctx.moveTo(x, y - 2);
        ctx.lineTo(x + 3, y - 5);
        ctx.moveTo(x, y + 1);
        ctx.lineTo(x - 3, y - 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.5 + pulse * 0.3;
      ellipse(ctx, 52, -63 + bite * 0.5, 9, 4, '#ff922b');
      ctx.globalAlpha = 1;
    });
  }
}

/** Körper der Gegner-Figuren (Hunde zeichnet der DogRenderer über drawDogBody). */
function drawBody(ctx: Ctx, kind: EnemySpriteKind, pose: SpritePose): void {
  switch (kind) {
    case 'taube':
      drawTaube(ctx, pose);
      break;
    case 'drspritze':
      drawDrSpritze(ctx, pose);
      break;
    case 'brieftraeger':
      drawBrieftraeger(ctx, pose);
      break;
    case 'oberkater':
      drawOberkater(ctx, pose);
      break;
    case 'wollmaus':
      drawWollmaus(ctx, pose);
      break;
    case 'strassenkater':
      drawStrassenkater(ctx, pose);
      break;
    case 'saugroboter':
      drawSaugroboter(ctx, pose);
      break;
    case 'blechtonne':
      drawBlechtonne(ctx, pose);
      break;
    case 'ninjakater':
      drawNinjakater(ctx, pose);
      break;
    case 'laserdrohne':
      drawLaserdrohne(ctx, pose);
      break;
    case 'imperator':
      drawImperator(ctx, pose);
      break;
    case 'cyberkater':
      drawCyberkater(ctx, pose);
      break;
    case 'alchemist':
      drawAlchemist(ctx, pose);
      break;
    case 'samurailuchs':
      drawSamurailuchs(ctx, pose);
      break;
    case 'zeppelin':
      drawZeppelin(ctx, pose);
      break;
    case 'sphinxgott':
      drawSphinxgott(ctx, pose);
      break;
    case 'crazed_dackel_boss':
      drawCrazedBoss(ctx, 'crazed_dackel', pose, CRAZED_BOSS_SCALE);
      break;
    case 'crazed_mops_boss':
      drawCrazedBoss(ctx, 'crazed_mops', pose, CRAZED_BOSS_SCALE);
      break;
    case 'crazed_windhund_boss':
      drawCrazedBoss(ctx, 'crazed_windhund', pose, CRAZED_BOSS_SCALE);
      break;
    case 'sensenkater':
      drawSensenkater(ctx, pose);
      break;
    case 'mumienkater':
      drawMumienkater(ctx, pose);
      break;
    case 'krakenkatze':
      drawKrakenkatze(ctx, pose);
      break;
    case 'seraphkater':
      drawSeraphkater(ctx, pose);
      break;
    case 'omegaloewe':
      drawOmegaloewe(ctx, pose);
      break;
    case 'daemonenluchs':
      drawDaemonenluchs(ctx, pose);
      break;
    case 'bastetomega':
      drawBastetomega(ctx, pose);
      break;
  }
}

// ================================================================ Alpha-Dimension (v11)

/** Zeichnet parallele Schrägstreifen nur innerhalb einer Ellipse (Bandagen, Panzerplatten, Fellmuster). */
function stripesInEllipse(
  ctx: Ctx,
  x: number,
  y: number,
  rx: number,
  ry: number,
  gap: number,
  slant: number,
  color: string,
  width: number,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.beginPath();
  for (let offset = -rx - ry; offset <= rx + ry; offset += gap) {
    ctx.moveTo(x + offset - slant, y - ry);
    ctx.lineTo(x + offset + slant, y + ry);
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * Mumien-Kater: schlurfender Kater in vergilbten Bandagen, ein grün glimmendes Auge späht hervor,
 * eine lose Binde flattert hinterher und eine Pfote tastet nach vorn.
 */
function drawMumienkater(ctx: Ctx, pose: SpritePose): void {
  const swing = pose.moving ? Math.sin(pose.time * 14) * 6 : 0;
  const shamble = pose.moving ? Math.abs(Math.sin(pose.time * 7)) * 1.5 : 0;
  const sway = Math.sin(pose.time * 3.2) * 4;
  const wrap = '#ece0c4';
  const shade = '#c9b78d';

  ctx.save();
  ctx.translate(0, -shamble);
  // Lose Binde, die hinterherweht
  curve(ctx, [-16, -30, -32, -26 + sway, -46, -34 + sway * 1.4], 3, wrap);
  leg(ctx, -12, -20, -swing, 4.5, shade);
  leg(ctx, 12, -20, swing, 4.5, shade);
  curve(ctx, [-18, -26, -31, -32, -26 + sway * 0.5, -48], 4, wrap);
  ellipse(ctx, 0, -25, 20, 10, wrap);
  stripesInEllipse(ctx, 0, -25, 20, 10, 6, 4, shade, 1.5);
  leg(ctx, -15, -20, swing, 4.5, wrap);
  leg(ctx, 9, -20, -swing, 4.5, wrap);
  // Ohren mit ausgefransten Bindenenden
  polygon(
    ctx,
    [
      [13, -42],
      [14, -55],
      [21, -45],
    ],
    wrap,
  );
  polygon(
    ctx,
    [
      [23, -45],
      [32, -54],
      [31, -40],
    ],
    wrap,
  );
  curve(ctx, [14, -55, 10, -60, 6, -58 + sway * 0.3], 1.5, wrap);
  ellipse(ctx, 22, -37, 11, 10, wrap);
  stripesInEllipse(ctx, 22, -37, 11, 10, 5, -3, shade, 1.4);
  // Eine Binde verdeckt ein Auge, das andere glimmt grün
  ctx.lineWidth = 4;
  ctx.strokeStyle = shade;
  ctx.beginPath();
  ctx.moveTo(12, -42);
  ctx.lineTo(32, -36);
  ctx.stroke();
  glowing(ctx, '#69db7c', 10, () => dot(ctx, 27, -34, 2.6, '#8ce99a'));
  dot(ctx, 27.5, -34, 1, '#2b8a3e');
  // Tastende Vorderpfote
  curve(ctx, [12, -28, 24, -31, 34, -29 + Math.sin(pose.time * 4) * 2], 4, wrap);
  ctx.restore();
}

/**
 * Kraken-Katze: riesiger Tiefsee-Katzenkopf mit Leuchtköder, Kiemen und sechs Tentakeln,
 * die sich träge im Wasser winden. Luftblasen steigen auf.
 */
function drawKrakenkatze(ctx: Ctx, pose: SpritePose): void {
  const t = pose.time;
  const body = '#7048e8';
  const belly = '#b197fc';
  const sucker = '#fcc2d7';

  // Sechs Tentakel, hintere zuerst
  for (let i = 0; i < 6; i++) {
    const baseX = -46 + i * 18;
    const wave = Math.sin(t * 2.2 + i * 1.1);
    const tipX = baseX + (i < 3 ? -26 : 26) + wave * 10;
    const tipY = -6 + Math.cos(t * 2.2 + i) * 4;
    const ctrlX = baseX + wave * 18;
    curve(ctx, [baseX, -48, ctrlX, -20, tipX, tipY], 12 - (i % 2) * 2, i % 2 === 0 ? body : '#5f3dc4');
    // Eingerollte Spitze und Saugnäpfe
    curve(ctx, [tipX, tipY, tipX + (i < 3 ? -8 : 8), tipY - 8, tipX + (i < 3 ? -2 : 2), tipY - 12], 4, body);
    for (let k = 1; k <= 3; k++) {
      const f = k / 4;
      const sx = (1 - f) * (1 - f) * baseX + 2 * (1 - f) * f * ctrlX + f * f * tipX;
      const sy = (1 - f) * (1 - f) * -48 + 2 * (1 - f) * f * -20 + f * f * tipY;
      dot(ctx, sx + 2, sy + 2, 2.2, sucker);
    }
  }
  // Mächtiger Katzenkopf
  polygon(
    ctx,
    [
      [-34, -104],
      [-28, -140],
      [-8, -116],
    ],
    body,
  );
  polygon(
    ctx,
    [
      [16, -116],
      [36, -140],
      [40, -104],
    ],
    body,
  );
  dot(ctx, -24, -122, 4, sucker);
  dot(ctx, 30, -122, 4, sucker);
  ellipse(ctx, 2, -82, 48, 44, body);
  ellipse(ctx, 10, -62, 30, 18, belly);
  // Kiemen-Schlitze
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#432874';
  for (const y of [-90, -82, -74]) {
    ctx.beginPath();
    ctx.moveTo(-36, y);
    ctx.quadraticCurveTo(-30, y - 4 + Math.sin(t * 3) * 1.5, -24, y);
    ctx.stroke();
  }
  // Leuchtköder am Stirnfühler
  const bob = Math.sin(t * 2.6) * 5;
  curve(ctx, [2, -124, 18, -150, 40 + bob, -140], 2.5, body);
  glowing(ctx, '#ffe066', 22, () => dot(ctx, 40 + bob, -136, 6, '#fff3bf'));
  // Riesige Tiefsee-Augen mit Schlitzpupillen
  for (const x of [8, 32]) {
    glowing(ctx, '#66d9e8', 14, () => ellipse(ctx, x, -92, 9, 10, '#c5f6fa'));
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x - 1, -100, 2.4, 16);
  }
  // Maul mit Fangzähnen und Barteln
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = OUTLINE;
  ctx.beginPath();
  ctx.moveTo(4, -68);
  ctx.quadraticCurveTo(24, -58, 44, -70);
  ctx.stroke();
  for (const x of [12, 24, 36])
    polygon(
      ctx,
      [
        [x - 3, -66 + (x === 24 ? 2 : 0)],
        [x, -58],
        [x + 3, -66 + (x === 24 ? 2 : 0)],
      ],
      '#ffffff',
    );
  curve(ctx, [42, -76, 58, -80 + Math.sin(t * 2) * 3, 66, -72], 1.5, belly);
  curve(ctx, [42, -72, 56, -66 + Math.sin(t * 2 + 1) * 3, 62, -58], 1.5, belly);
  // Aufsteigende Luftblasen
  for (let i = 0; i < 5; i++) {
    const phase = (t * 0.6 + i * 0.37) % 1;
    const bx = -40 + i * 22 + Math.sin(t * 3 + i) * 4;
    ctx.beginPath();
    ctx.arc(bx, -40 - phase * 110, 2 + (i % 3), 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(197,246,250,${0.8 * (1 - phase)})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

/**
 * Seraph-Erzengel-Kater: schwebender weißer Kater im Gewand mit sechs goldenen Flügeln,
 * strahlendem Heiligenschein und einem Stab mit leuchtendem Stern.
 */
function drawSeraphkater(ctx: Ctx, pose: SpritePose): void {
  const t = pose.time;
  const fur = '#fff8e7';
  const robe = '#ffffff';
  const gold = '#fcc419';
  const flap = Math.sin(t * 3.4);

  // Lichtstrahlen hinter der Figur
  ctx.save();
  ctx.translate(0, -66);
  ctx.rotate(t * 0.3);
  for (let i = 0; i < 12; i++) {
    ctx.rotate((Math.PI * 2) / 12);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,236,153,0.28)' : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-6, -74);
    ctx.lineTo(6, -74);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Sechs Flügel in drei Paaren
  const wing = (rootX: number, rootY: number, angle: number, length: number, fill: string) => {
    ctx.save();
    ctx.translate(rootX, rootY);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-length * 0.5, -length * 0.55, -length, -length * 0.15);
    for (let k = 0; k < 4; k++) {
      ctx.quadraticCurveTo(
        -length + k * length * 0.2 + 4,
        length * 0.08,
        -length + (k + 1) * length * 0.22,
        -length * 0.02 + k * 2,
      );
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.restore();
  };
  wing(-4, -84, -0.9 + flap * 0.12, 44, '#fff3bf');
  wing(-4, -64, -0.2 + flap * 0.15, 52, '#ffffff');
  wing(-4, -46, 0.45 + flap * 0.12, 40, '#fff3bf');
  // Gewand, das in einer Lichtspitze ausläuft
  polygon(
    ctx,
    [
      [-12, -76],
      [18, -76],
      [26, -18],
      [4, -6 + Math.sin(t * 2) * 2],
      [-20, -18],
    ],
    robe,
  );
  ctx.lineWidth = 3;
  ctx.strokeStyle = gold;
  ctx.beginPath();
  ctx.moveTo(-19, -22);
  ctx.lineTo(25, -22);
  ctx.moveTo(3, -76);
  ctx.lineTo(4, -10);
  ctx.stroke();
  // Arm mit goldenem Stab und Stern
  curve(ctx, [14, -66, 26, -60, 34, -64], 5, robe);
  curve(ctx, [36, -26, 36, -60, 36, -96], 3, gold);
  glowing(ctx, '#ffe066', 18, () => {
    ctx.save();
    ctx.translate(36, -102);
    ctx.rotate(t * 1.5);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 9 : 4;
      const a = (i / 10) * Math.PI * 2;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = '#fff3bf';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.restore();
  });
  dot(ctx, 36, -64, 4.5, fur);
  // Kopf mit Ohren und friedlich geschlossenen Augen
  polygon(
    ctx,
    [
      [-4, -92],
      [-2, -108],
      [8, -96],
    ],
    fur,
  );
  polygon(
    ctx,
    [
      [12, -97],
      [24, -108],
      [22, -92],
    ],
    fur,
  );
  ellipse(ctx, 10, -86, 14, 12, fur);
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = OUTLINE;
  for (const x of [8, 18]) {
    ctx.beginPath();
    ctx.arc(x, -88, 2.8, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  }
  dot(ctx, 22, -82, 1.6, '#f783ac');
  // Heiligenschein
  glowing(ctx, '#ffd43b', 16, () => {
    ctx.beginPath();
    ctx.ellipse(10, -108 + Math.sin(t * 2.4) * 1.5, 15, 4.5, 0, 0, Math.PI * 2);
    ctx.lineWidth = 6;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = gold;
    ctx.stroke();
  });
  // Funkelnde Lichtpartikel
  for (let i = 0; i < 5; i++) {
    const a = t * 1.2 + (i / 5) * Math.PI * 2;
    dot(ctx, 6 + Math.cos(a) * 42, -60 + Math.sin(a) * 30, 1.4 + Math.abs(Math.sin(t * 5 + i)) * 1.4, '#fff3bf');
  }
}

/**
 * Omega-Mecha-Löwe: gepanzerter Löwen-Mech auf Kolbenbeinen, Mähne aus Klingen, rotes Visier
 * und eine Laserkanone auf dem Rücken, die pulsierend lädt.
 */
function drawOmegaloewe(ctx: Ctx, pose: SpritePose): void {
  const t = pose.time;
  const swing = pose.moving ? Math.sin(t * 8) * 7 : 0;
  const steel = '#868e96';
  const dark = '#495057';
  const chrome = '#ced4da';
  const charge = 0.5 + 0.5 * Math.sin(t * 4);

  // Kolbenbeine: hinteres Paar dunkler
  const mechLeg = (x: number, step: number, color: string) => {
    ctx.fillStyle = color;
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = OUTLINE;
    ctx.beginPath();
    ctx.rect(x - 6 + step * 0.3, -40, 12, 22);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.rect(x - 5 + step, -20, 10, 18);
    ctx.fill();
    ctx.stroke();
    ellipse(ctx, x + step, -2, 9, 4, dark);
    dot(ctx, x + step * 0.6, -21, 3, '#fab005');
  };
  mechLeg(-34, -swing, dark);
  mechLeg(22, swing, dark);
  // Schwanz aus Kettengliedern mit Energiekugel
  for (let i = 0; i < 5; i++) {
    const tx = -50 - i * 6;
    const ty = -60 - i * 5 + Math.sin(t * 3 + i * 0.6) * 3;
    ellipse(ctx, tx, ty, 4, 4, chrome);
  }
  glowing(ctx, '#ff6b6b', 14, () => dot(ctx, -82, -86 + Math.sin(t * 3 + 3) * 3, 6, '#ff8787'));
  // Rumpf mit Panzerplatten und Nieten
  ctx.beginPath();
  ctx.moveTo(-50, -74);
  ctx.lineTo(30, -78);
  ctx.lineTo(42, -54);
  ctx.lineTo(34, -36);
  ctx.lineTo(-46, -36);
  ctx.lineTo(-56, -56);
  ctx.closePath();
  ctx.fillStyle = steel;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const x of [-26, 0, 22]) {
    ctx.moveTo(x, -77);
    ctx.lineTo(x + 2, -37);
  }
  ctx.stroke();
  for (const x of [-38, -14, 10]) for (const y of [-68, -44]) dot(ctx, x, y, 1.8, chrome);
  // Leuchtender Reaktorkern in der Flanke
  glowing(ctx, '#ff6b6b', 12 + charge * 10, () =>
    dot(ctx, -12, -56, 7, `rgba(255,${120 + Math.round(charge * 80)},120,1)`),
  );
  // Vorderbeine vor dem Rumpf
  mechLeg(-24, swing, steel);
  mechLeg(30, -swing, steel);
  // Laserkanone auf dem Rücken
  ctx.fillStyle = dark;
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = OUTLINE;
  ctx.beginPath();
  ctx.rect(-30, -96, 44, 14);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.rect(14, -93, 22, 8);
  ctx.fillStyle = steel;
  ctx.fill();
  ctx.stroke();
  glowing(ctx, '#ff8787', 8 + charge * 16, () => dot(ctx, 38, -89, 3 + charge * 3, '#ffc9c9'));
  curve(ctx, [-8, -82, -8, -80, -8, -76], 6, dark);
  // Mähne aus Klingen
  const mane = 18;
  for (let i = 0; i < mane; i++) {
    const a = (i / mane) * Math.PI * 2;
    const r = 30 + (i % 2) * 6;
    polygon(
      ctx,
      [
        [44 + Math.cos(a - 0.17) * 16, -86 + Math.sin(a - 0.17) * 16],
        [44 + Math.cos(a) * r, -86 + Math.sin(a) * r],
        [44 + Math.cos(a + 0.17) * 16, -86 + Math.sin(a + 0.17) * 16],
      ],
      i % 2 === 0 ? '#fab005' : '#e8590c',
    );
  }
  // Kopf mit Visier und Kiefer
  ellipse(ctx, 46, -86, 20, 18, steel);
  polygon(
    ctx,
    [
      [44, -70],
      [68, -74],
      [66, -62],
      [46, -62],
    ],
    dark,
  );
  for (const x of [52, 58, 64])
    polygon(
      ctx,
      [
        [x - 2, -70],
        [x, -65],
        [x + 2, -70],
      ],
      '#f1f3f5',
    );
  glowing(ctx, '#ff2a2a', 14, () => {
    ctx.fillStyle = '#ff6b6b';
    ctx.beginPath();
    ctx.rect(42, -94, 24, 7);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
  });
  dot(ctx, 44 + ((t * 30) % 20), -90.5, 2, '#fff5f5');
  polygon(
    ctx,
    [
      [34, -100],
      [36, -116],
      [44, -103],
    ],
    steel,
  );
  polygon(
    ctx,
    [
      [50, -103],
      [58, -116],
      [58, -99],
    ],
    steel,
  );
  // Dampf aus den Auspuffrohren
  for (let i = 0; i < 3; i++) {
    const phase = (t * 0.8 + i / 3) % 1;
    ctx.beginPath();
    ctx.arc(-46 - phase * 10, -78 - phase * 30, 3 + phase * 6, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(222,226,230,${0.55 * (1 - phase)})`;
    ctx.fill();
  }
}

/**
 * Dämonen-Luchs: riesiger schwarz-roter Luchs mit glühenden Magma-Rissen, gebogenen Hörnern,
 * Flammen-Pinselohren, brennendem Schwanz und giftgrün tropfenden Fängen.
 */
function drawDaemonenluchs(ctx: Ctx, pose: SpritePose): void {
  const t = pose.time;
  const swing = pose.moving ? Math.sin(t * 12) * 8 : 0;
  const fur = '#3b0a1e';
  const dark = '#20040f';
  const magma = '#ff922b';
  const flicker = (i: number) => Math.sin(t * 12 + i * 1.7) * 3;

  const flame = (x: number, y: number, size: number, seed: number) => {
    glowing(ctx, '#ff6b00', 12, () => {
      ctx.beginPath();
      ctx.moveTo(x - size * 0.5, y);
      ctx.quadraticCurveTo(x - size * 0.6, y - size * 0.9, x + flicker(seed) * 0.6, y - size * 1.6);
      ctx.quadraticCurveTo(x + size * 0.6, y - size * 0.9, x + size * 0.5, y);
      ctx.closePath();
      ctx.fillStyle = '#ff922b';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - size * 0.25, y);
      ctx.quadraticCurveTo(x, y - size, x + size * 0.25, y);
      ctx.fillStyle = '#ffe066';
      ctx.fill();
    });
  };

  // Giftige Aura am Boden
  ctx.save();
  const aura = ctx.createRadialGradient(0, -10, 4, 0, -10, 70);
  aura.addColorStop(0, 'rgba(105,219,124,0.35)');
  aura.addColorStop(1, 'rgba(105,219,124,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.ellipse(0, -10, 70, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  leg(ctx, -26, -40, -swing, 9, dark);
  leg(ctx, 20, -40, swing, 9, dark);
  // Brennender Schwanz
  curve(ctx, [-40, -56, -60, -66, -58 + flicker(1), -84], 8, fur);
  flame(-58 + flicker(1), -84, 12, 2);
  ellipse(ctx, -4, -56, 42, 20, fur);
  // Glühende Magma-Risse im Fell
  glowing(ctx, '#ff6b00', 8, () => {
    ctx.lineWidth = 2;
    ctx.strokeStyle = magma;
    ctx.beginPath();
    ctx.moveTo(-30, -66);
    ctx.lineTo(-22, -58);
    ctx.lineTo(-26, -48);
    ctx.moveTo(-6, -72);
    ctx.lineTo(0, -62);
    ctx.lineTo(-4, -52);
    ctx.lineTo(4, -44);
    ctx.moveTo(18, -68);
    ctx.lineTo(14, -58);
    ctx.stroke();
  });
  leg(ctx, -32, -40, swing, 9, fur);
  leg(ctx, 14, -40, -swing, 9, fur);
  // Kopf mit Backenbart
  polygon(
    ctx,
    [
      [24, -64],
      [14, -78],
      [22, -88],
      [50, -94],
      [64, -78],
      [60, -60],
      [40, -54],
    ],
    fur,
  );
  // Pinselohren mit Flammenspitze und gebogene Hörner
  polygon(
    ctx,
    [
      [28, -88],
      [26, -110],
      [38, -92],
    ],
    fur,
  );
  polygon(
    ctx,
    [
      [44, -92],
      [52, -112],
      [54, -90],
    ],
    fur,
  );
  flame(26, -110, 6, 3);
  flame(52, -112, 6, 4);
  curve(ctx, [34, -92, 22, -104, 16, -98], 4, '#e9ecef');
  curve(ctx, [48, -93, 62, -104, 66, -96], 4, '#e9ecef');
  // Augen und Maul mit Giftgeifer
  glowing(ctx, '#94d82d', 12, () => {
    ellipse(ctx, 42, -78, 5, 3.5, '#d8f5a2');
    ellipse(ctx, 55, -79, 4, 3, '#d8f5a2');
  });
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(41.4, -81, 1.4, 6);
  ctx.fillRect(54.4, -82, 1.2, 5);
  ctx.lineWidth = 2;
  ctx.strokeStyle = OUTLINE;
  ctx.beginPath();
  ctx.moveTo(44, -64);
  ctx.quadraticCurveTo(54, -60, 62, -66);
  ctx.stroke();
  polygon(
    ctx,
    [
      [48, -64],
      [50, -56],
      [52, -63],
    ],
    '#ffffff',
  );
  polygon(
    ctx,
    [
      [56, -64],
      [58, -57],
      [59, -65],
    ],
    '#ffffff',
  );
  const drip = (t * 1.3) % 1;
  glowing(ctx, '#69db7c', 8, () => {
    curve(ctx, [52, -58, 52, -54, 52, -52 + drip * 8], 1.5, '#8ce99a');
    dot(ctx, 52, -50 + drip * 10, 2, '#8ce99a');
  });
}

/**
 * Ur-Katzen-Göttin Bastet-Omega: schwarze Göttin-Katze mit goldenem Halskragen und Ohrringen,
 * Sonnenscheibe hinter dem Kopf, Nebel-Flügeln, Zepter und kreisenden Sternen-Runen.
 */
function drawBastetomega(ctx: Ctx, pose: SpritePose): void {
  const t = pose.time;
  const fur = '#1b1b2f';
  const sheen = '#2e2e4f';
  const gold = '#fcc419';
  const lapis = '#3b5bdb';
  const pulse = 0.5 + 0.5 * Math.sin(t * 2);

  // Kosmische Aura
  ctx.save();
  const aura = ctx.createRadialGradient(10, -96, 10, 10, -96, 110);
  aura.addColorStop(0, `rgba(204,93,232,${0.35 + pulse * 0.15})`);
  aura.addColorStop(1, 'rgba(204,93,232,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(10, -96, 110, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Nebel-Flügel
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(0, -96);
    ctx.scale(side === -1 ? 1 : -0.7, 1);
    const wing = ctx.createLinearGradient(0, 0, -90, -40);
    wing.addColorStop(0, 'rgba(132,94,247,0.95)');
    wing.addColorStop(1, 'rgba(230,73,128,0.75)');
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.quadraticCurveTo(-60, -70 - Math.sin(t * 2) * 8, -100, -40);
    ctx.quadraticCurveTo(-74, -20, -90, 6);
    ctx.quadraticCurveTo(-60, 0, -70, 34);
    ctx.quadraticCurveTo(-36, 18, -6, 22);
    ctx.closePath();
    ctx.fillStyle = wing;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    for (let i = 0; i < 5; i++) dot(ctx, -30 - i * 13, -20 + ((i * 17) % 30), 1.4, '#ffffff');
    ctx.restore();
  }
  // Sonnenscheibe hinter dem Kopf
  glowing(ctx, '#ffd43b', 26, () => {
    ctx.beginPath();
    ctx.arc(14, -138, 26, 0, Math.PI * 2);
    ctx.fillStyle = '#ffa94d';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = gold;
    ctx.stroke();
  });
  // Körper in sitzender Haltung mit langem Schwanz
  curve(ctx, [-20, -24, -44, -20, -40, -54 + Math.sin(t * 2.2) * 6], 6, fur);
  ellipse(ctx, 0, -46, 26, 34, fur);
  ellipse(ctx, -6, -60, 8, 18, sheen);
  ellipse(ctx, 18, -12, 14, 6, fur);
  ellipse(ctx, -10, -12, 12, 6, fur);
  // Breiter Usech-Halskragen
  for (let ring = 0; ring < 3; ring++) {
    ctx.beginPath();
    ctx.arc(12, -96, 20 + ring * 6, 0.25 * Math.PI, 0.85 * Math.PI);
    ctx.lineWidth = 6;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.strokeStyle = ring % 2 === 0 ? gold : lapis;
    ctx.stroke();
  }
  // Arm mit Zepter
  curve(ctx, [22, -70, 34, -60, 42, -68], 6, fur);
  curve(ctx, [46, -20, 46, -80, 46, -128], 3.5, gold);
  glowing(ctx, '#e599f7', 14 + pulse * 10, () => {
    ctx.beginPath();
    ctx.ellipse(46, -138, 6, 9, 0, 0, Math.PI * 2);
    ctx.lineWidth = 5;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = gold;
    ctx.stroke();
    dot(ctx, 46, -138, 2.5, '#f3d9fa');
  });
  dot(ctx, 46, -68, 5, fur);
  // Kopf mit hohen Ohren, Ohrringen und Smaragd-Augen
  polygon(
    ctx,
    [
      [-2, -128],
      [-4, -158],
      [12, -134],
    ],
    fur,
  );
  polygon(
    ctx,
    [
      [18, -134],
      [32, -158],
      [30, -126],
    ],
    fur,
  );
  ellipse(ctx, 14, -116, 18, 17, fur);
  ellipse(ctx, 26, -108, 9, 6, sheen);
  for (const [x, y] of [
    [0, -122],
    [30, -124],
  ] as Array<[number, number]>) {
    ctx.beginPath();
    ctx.arc(x, y + 6, 4, 0, Math.PI * 2);
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = gold;
    ctx.stroke();
  }
  for (const x of [10, 23]) {
    glowing(ctx, '#38d9a9', 10, () => ellipse(ctx, x, -118, 4.5, 3.2, '#96f2d7'));
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x - 0.6, -121, 1.3, 6);
  }
  // Goldene Kajal-Linien und Stirnjuwel
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = gold;
  ctx.beginPath();
  ctx.moveTo(5, -118);
  ctx.lineTo(2, -114);
  ctx.moveTo(28, -118);
  ctx.lineTo(32, -114);
  ctx.stroke();
  glowing(ctx, '#e599f7', 12, () => dot(ctx, 16, -128, 3, '#f3d9fa'));
  dot(ctx, 30, -110, 1.6, '#f783ac');
  // Kreisende Sternen-Runen
  for (let i = 0; i < 6; i++) {
    const a = t * 0.9 + (i / 6) * Math.PI * 2;
    const x = 10 + Math.cos(a) * 64;
    const y = -80 + Math.sin(a) * 26;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-a);
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(a);
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const r = k % 2 === 0 ? 5 : 2;
      const ang = (k / 8) * Math.PI * 2;
      ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
    }
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#ffe066' : '#e599f7';
    ctx.fill();
    ctx.restore();
  }
}

/** Der Sensenmann-Kater ist größer gezeichnet als ein normaler Straßenkater. */
const REAPER_SCALE = 1.35;

/**
 * Schatten-Sensenmann-Kater: pechschwarze Katzen-Silhouette mit Kapuze, rot glühenden Augen,
 * violettem Rauch und einer großen Sense über der Schulter.
 */
function drawSensenkater(ctx: Ctx, pose: SpritePose): void {
  ctx.save();
  ctx.scale(REAPER_SCALE, REAPER_SCALE);
  // Violetter Rauch, der hinter ihm herzieht
  for (let i = 0; i < 6; i++) {
    const phase = (pose.time * 1.1 + i / 6) % 1;
    ctx.globalAlpha = 0.5 * (1 - phase);
    ctx.beginPath();
    ctx.arc(-18 - phase * 34, -12 - (i % 3) * 12 - phase * 14, 6 + phase * 11, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? '#2b1d4a' : '#5f3dc4';
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Sense: geschwungener Stiel über der Schulter, Klinge nach vorn gebogen
  const sway = Math.sin(pose.time * 5) * 2;
  curve(ctx, [-14, -2, -6, -40, 2 + sway, -78], 3.2, '#3b2a20');
  glowing(ctx, '#d0bfff', 8, () => {
    polygon(
      ctx,
      [
        [2 + sway, -78],
        [24 + sway, -90],
        [46 + sway, -80],
        [28 + sway, -82],
        [6 + sway, -72],
      ],
      '#e9ecef',
    );
  });
  // Körper als schwarze Silhouette des Straßenkaters; ein gesetzter Filter (Treffer-Blitz) bleibt erhalten.
  ctx.save();
  const previous = ctx.filter;
  ctx.filter = `${previous === 'none' ? '' : `${previous} `}brightness(0.12) saturate(0) contrast(1.4)`;
  drawStrassenkater(ctx, pose);
  ctx.restore();
  // Zerschlissene Kapuze über dem Kopf
  polygon(
    ctx,
    [
      [10, -30],
      [13, -50],
      [22, -57],
      [34, -49],
      [36, -31],
      [30, -35],
      [24, -30],
      [18, -35],
    ],
    '#16101f',
  );
  // Rot glühende Augen
  glowing(ctx, '#ff6b6b', 14, () => {
    ellipse(ctx, 27, -39, 3.4, 2.2, '#ff8787', -0.2);
    ellipse(ctx, 20, -39, 2.4, 1.8, '#ff8787', -0.2);
  });
  dot(ctx, 27.6, -39, 1.1, '#ffffff');
  ctx.restore();
}

/** Rudel-Bosse sind größer gezeichnet als die spielbaren Verrückten Hunde. */
const CRAZED_BOSS_SCALE = 1.4;

/** Augenposition je Körperbau, über die bei Verrückten Hunden die leuchtenden Schatten-Augen gelegt werden. */
const CRAZED_EYES: Partial<Record<DogBodyShape, { x: number; y: number; r: number }>> = {
  dachshund: { x: 28, y: -28, r: 2.8 },
  pug: { x: 16, y: -40, r: 4 },
  greyhound: { x: 26, y: -56, r: 2.4 },
};

/**
 * Verrückter Hund: der Körper als schwarze Schatten-Silhouette mit violetten Rauchschwaden,
 * leuchtenden Augen in der Profilfarbe und Tempo-Streifen hinter dem Körper.
 */
export function drawCrazedFigure(
  ctx: Ctx,
  shape: DogBodyShape,
  height: number,
  pose: SpritePose,
  eyeColor: string,
): void {
  ctx.save();
  // Violette Rauchschwaden hinter dem Körper
  ctx.save();
  for (let i = 0; i < (has(pose, 'shadow_smoke') ? 5 : 0); i++) {
    const phase = (pose.time * 0.9 + i / 5) % 1;
    ctx.globalAlpha = 0.45 * (1 - phase);
    ctx.beginPath();
    ctx.arc(-height * 0.3 - phase * 26, -height * (0.25 + (i % 3) * 0.18) - phase * 10, 7 + phase * 10, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? '#5f3dc4' : '#9775fa';
    ctx.fill();
  }
  ctx.restore();
  // Tempo-Streifen, solange er rennt
  if (pose.moving) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(151, 117, 250, 0.7)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      const y = -height * (0.3 + i * 0.2);
      const offset = (pose.time * 260 + i * 17) % 22;
      ctx.beginPath();
      ctx.moveTo(-height * 0.55 - offset, y);
      ctx.lineTo(-height * 0.95 - offset, y);
      ctx.stroke();
    }
  }
  // Körper schwarz eingefärbt; ein bereits gesetzter Filter (Treffer-Blitz) bleibt erhalten.
  ctx.save();
  const previous = ctx.filter;
  ctx.filter = `${previous === 'none' ? '' : `${previous} `}brightness(0.16) saturate(0) contrast(1.4)`;
  drawDogBody(ctx, shape, pose);
  ctx.restore();
  // Leuchtende Augen mit Schweif
  const eyePos = CRAZED_EYES[shape];
  if (eyePos) {
    glowing(ctx, '#be4bdb', 14, () => {
      ctx.beginPath();
      ctx.ellipse(eyePos.x + 1, eyePos.y, eyePos.r * 1.6, eyePos.r * 1.1, -0.2, 0, Math.PI * 2);
      ctx.fillStyle = eyeColor;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(eyePos.x - eyePos.r, eyePos.y);
      ctx.lineTo(eyePos.x - eyePos.r * 5, eyePos.y - eyePos.r * 0.8 + Math.sin(pose.time * 12) * 1.5);
      ctx.lineWidth = eyePos.r * 0.9;
      ctx.strokeStyle = 'rgba(204, 93, 232, 0.65)';
      ctx.stroke();
    });
    dot(ctx, eyePos.x + 1.5, eyePos.y, eyePos.r * 0.5, '#ffffff');
  }
  ctx.restore();
}

/** Rudel-Boss: der Verrückte Hund in Normalform, größer gezeichnet. */
function drawCrazedBoss(ctx: Ctx, kind: CrazedDogId, pose: SpritePose, scale: number): void {
  const profile = dogVisual(kind, 'normal');
  ctx.save();
  ctx.scale(scale, scale);
  drawCrazedFigure(
    ctx,
    profile.bodyShape,
    SPRITE_HEIGHT[CRAZED_BASE[kind]],
    { ...pose, look: lookOf(profile) },
    profile.eyeColor,
  );
  ctx.restore();
}

/** Ungefähre Sprite-Höhe, z. B. für die Position von HP-Balken. */
export const SPRITE_HEIGHT: Record<UnitKind, number> = {
  dackel: 38,
  mops: 64,
  windhund: 64,
  pudel: 74,
  bernhardiner: 86,
  chihuahua: 52,
  shiba: 74,
  dalmatiner: 70,
  husky: 82,
  cerberus: 92,
  goldwachhund: 76,
  donnerterrier: 72,
  felsdogge: 84,
  sturmspitz: 78,
  saebelzahn: 66,
  mammut: 96,
  raptor: 66,
  trex: 100,
  cyberpinscher: 76,
  anubis: 124,
  fenrir: 98,
  wollmaus: 32,
  strassenkater: 56,
  saugroboter: 44,
  brieftraeger: 76,
  taube: 42,
  drspritze: 98,
  oberkater: 118,
  blechtonne: 64,
  ninjakater: 54,
  laserdrohne: 36,
  imperator: 132,
  cyberkater: 56,
  alchemist: 100,
  samurailuchs: 98,
  zeppelin: 104,
  sphinxgott: 134,
  crazed_dackel: 38,
  crazed_mops: 64,
  crazed_windhund: 64,
  crazed_dackel_boss: 53,
  crazed_mops_boss: 90,
  crazed_windhund_boss: 90,
  sensenkater: 76,
  mumienkater: 56,
  krakenkatze: 140,
  seraphkater: 112,
  omegaloewe: 136,
  daemonenluchs: 112,
  bastetomega: 150,
};
