import { WORLD } from './config';
import type { StageTheme } from '../data/stages';

/**
 * Kulissen der Alpha-Dimension (Welten 7 bis 12): Himmel-Szenerie mit Parallaxe und eigener Boden.
 * Reine Zeichenfunktionen ohne Spielzustand; der Renderer übergibt Zeit, Farbwelt und seine Parallaxe-Ebenen.
 */

export type AlphaSkyline = 'pyramids' | 'atlantis' | 'heaven' | 'matrix' | 'underworld' | 'cosmos';

const ALPHA_SKYLINES: ReadonlyArray<string> = ['pyramids', 'atlantis', 'heaven', 'matrix', 'underworld', 'cosmos'];

export function isAlphaSkyline(skyline: string): skyline is AlphaSkyline {
  return ALPHA_SKYLINES.includes(skyline);
}

/** Zeichnet eine Ebene mit anteiliger Kamera-Verschiebung (0 = Himmel steht, 1 = folgt ganz). */
export type ParallaxLayer = (factor: number, draw: () => void) => void;

type Ctx = CanvasRenderingContext2D;

/** Überstand der Ebenen, damit beim Bildschirmwackeln keine Lücken entstehen (wie im Renderer). */
const BLEED = 40;

/** Reproduzierbare Pseudo-Zufallszahl in [0, 1) für Sterne, Steine und Muster. */
function hash(i: number, salt = 0): number {
  const value = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

/** Wellige Hügelkette in der Farbe der Welt. */
function ridge(ctx: Ctx, color: string, base: number, amplitude: number, frequency: number, phase = 0): void {
  const { width, groundY } = WORLD;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-BLEED, groundY);
  for (let x = -BLEED; x <= width + BLEED; x += 16) {
    ctx.lineTo(x, groundY - base - Math.sin(x * frequency + phase) * amplitude - Math.sin(x * frequency * 2.7 + phase) * amplitude * 0.3);
  }
  ctx.lineTo(width + BLEED, groundY);
  ctx.closePath();
  ctx.fill();
}

function glow(ctx: Ctx, color: string, blur: number, draw: () => void): void {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  draw();
  ctx.restore();
}

/** Hintergrund-Szenerie einer Alpha-Welt (alles hinter der Lane). */
export function drawAlphaBackdrop(ctx: Ctx, skyline: AlphaSkyline, theme: StageTheme, time: number, layer: ParallaxLayer): void {
  switch (skyline) {
    case 'pyramids':
      drawPyramids(ctx, theme, time, layer);
      break;
    case 'atlantis':
      drawAtlantis(ctx, theme, time, layer);
      break;
    case 'heaven':
      drawHeaven(ctx, theme, time, layer);
      break;
    case 'matrix':
      drawMatrix(ctx, theme, time, layer);
      break;
    case 'underworld':
      drawUnderworld(ctx, theme, time, layer);
      break;
    case 'cosmos':
      drawCosmos(ctx, theme, time, layer);
      break;
  }
}

// ---------------------------------------------------------------- Welt 7: Pyramiden

function drawPyramids(ctx: Ctx, theme: StageTheme, time: number, layer: ParallaxLayer): void {
  const { width, groundY } = WORLD;
  // Glühende Wüstensonne mit Hitzeschleier
  layer(0.05, () => {
    const sun = ctx.createRadialGradient(930, 92, 10, 930, 92, 120);
    sun.addColorStop(0, 'rgba(255,249,219,1)');
    sun.addColorStop(0.25, 'rgba(255,224,102,0.9)');
    sun.addColorStop(1, 'rgba(255,224,102,0)');
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(930, 92, 120, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      const y = 150 + i * 26;
      ctx.strokeStyle = `rgba(255,243,191,${0.18 - i * 0.03})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = -BLEED; x <= width + BLEED; x += 12) ctx.lineTo(x, y + Math.sin(x * 0.03 + time * 2 + i) * 2);
      ctx.stroke();
    }
  });
  // Ferne Dünen
  layer(0.12, () => ridge(ctx, 'rgba(255,212,140,0.75)', 70, 16, 0.004, 1));
  // Drei Pyramiden, die mittlere mit goldener Spitze, davor ein Obelisk
  layer(0.25, () => {
    const pyramid = (cx: number, size: number, capped: boolean) => {
      const base = groundY - 30;
      ctx.fillStyle = '#e8b04b';
      ctx.beginPath();
      ctx.moveTo(cx - size, base);
      ctx.lineTo(cx, base - size * 0.9);
      ctx.lineTo(cx + size, base);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#b9822c';
      ctx.beginPath();
      ctx.moveTo(cx, base - size * 0.9);
      ctx.lineTo(cx + size, base);
      ctx.lineTo(cx + size * 0.15, base);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(122,82,26,0.35)';
      ctx.lineWidth = 1;
      for (let k = 1; k < 8; k++) {
        const y = base - (size * 0.9 * k) / 8;
        const half = size * (1 - k / 8);
        ctx.beginPath();
        ctx.moveTo(cx - half, y);
        ctx.lineTo(cx + half, y);
        ctx.stroke();
      }
      if (capped) {
        glow(ctx, '#ffe066', 18, () => {
          ctx.fillStyle = '#ffd43b';
          ctx.beginPath();
          ctx.moveTo(cx - size * 0.12, base - size * 0.9 + size * 0.11);
          ctx.lineTo(cx, base - size * 0.9);
          ctx.lineTo(cx + size * 0.12, base - size * 0.9 + size * 0.11);
          ctx.closePath();
          ctx.fill();
        });
      }
    };
    pyramid(260, 120, false);
    pyramid(620, 190, true);
    pyramid(1010, 140, false);
    // Obelisk mit Hieroglyphen
    const ox = 420;
    ctx.fillStyle = '#c99a3c';
    ctx.beginPath();
    ctx.moveTo(ox - 12, groundY - 30);
    ctx.lineTo(ox - 8, groundY - 190);
    ctx.lineTo(ox, groundY - 204);
    ctx.lineTo(ox + 8, groundY - 190);
    ctx.lineTo(ox + 12, groundY - 30);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(92,43,10,0.5)';
    for (let k = 0; k < 8; k++) {
      const y = groundY - 180 + k * 18;
      if (k % 3 === 0) {
        ctx.beginPath();
        ctx.arc(ox, y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(ox - 3, y - 3, 6, k % 3 === 1 ? 2 : 5);
      }
    }
  });
  // Nahe Dünen in Weltfarbe
  layer(0.4, () => ridge(ctx, theme.hills, 34, 14, 0.006, 2));
  // Palmen einer Oase
  layer(0.6, () => {
    for (const [x, h] of [
      [90, 110],
      [760, 92],
      [1140, 120],
    ] as Array<[number, number]>) {
      const sway = Math.sin(time * 1.2 + x) * 4;
      ctx.strokeStyle = '#8a5a22';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, groundY - 10);
      ctx.quadraticCurveTo(x + 14, groundY - h * 0.5, x + 8 + sway, groundY - h);
      ctx.stroke();
      ctx.fillStyle = '#2f9e44';
      for (let f = 0; f < 6; f++) {
        const angle = (f / 6) * Math.PI * 2 + sway * 0.03;
        ctx.save();
        ctx.translate(x + 8 + sway, groundY - h);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.ellipse(18, 0, 22, 5, 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  });
  // Wehender Sand
  layer(0.75, () => {
    ctx.fillStyle = 'rgba(255,236,179,0.7)';
    for (let i = 0; i < 40; i++) {
      const x = ((hash(i) * (width + 200) + time * (60 + hash(i, 2) * 80)) % (width + 200)) - 100;
      const y = groundY - 90 + hash(i, 3) * 80 + Math.sin(time * 3 + i) * 4;
      ctx.fillRect(x, y, 3, 1.5);
    }
  });
}

// ---------------------------------------------------------------- Welt 8: Atlantis

function drawAtlantis(ctx: Ctx, theme: StageTheme, time: number, layer: ParallaxLayer): void {
  const { width, groundY } = WORLD;
  // Lichtfinger von der Oberfläche
  layer(0.03, () => {
    for (let i = 0; i < 7; i++) {
      const x = 80 + i * 170 + Math.sin(time * 0.4 + i) * 30;
      const alpha = 0.08 + 0.06 * Math.sin(time * 0.8 + i * 1.7);
      const ray = ctx.createLinearGradient(x, 0, x + 60, groundY);
      ray.addColorStop(0, `rgba(197,246,250,${alpha + 0.08})`);
      ray.addColorStop(1, 'rgba(197,246,250,0)');
      ctx.fillStyle = ray;
      ctx.beginPath();
      ctx.moveTo(x - 20, 0);
      ctx.lineTo(x + 20, 0);
      ctx.lineTo(x + 120, groundY);
      ctx.lineTo(x + 30, groundY);
      ctx.closePath();
      ctx.fill();
    }
  });
  // Versunkene Stadt: Tempelsilhouetten mit Kuppeln und Bögen
  layer(0.15, () => {
    ctx.fillStyle = 'rgba(11,79,108,0.75)';
    for (let i = 0; i < 6; i++) {
      const x = 40 + i * 210;
      const h = 120 + hash(i, 4) * 70;
      ctx.fillRect(x, groundY - h, 90, h);
      ctx.beginPath();
      ctx.arc(x + 45, groundY - h, 36, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = 'rgba(2,27,58,0.6)';
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(x + 18 + k * 27, groundY - h * 0.45, 9, Math.PI, 0);
        ctx.rect(x + 9 + k * 27, groundY - h * 0.45, 18, 30);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(11,79,108,0.75)';
    }
  });
  // Zerbrochene Säulen mit Algen
  layer(0.3, () => {
    for (const [x, h, broken] of [
      [150, 170, true],
      [330, 210, false],
      [700, 160, true],
      [900, 230, false],
      [1110, 180, true],
    ] as Array<[number, number, boolean]>) {
      ctx.fillStyle = '#4c8a9e';
      ctx.fillRect(x - 16, groundY - h, 32, h);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      for (let k = -10; k <= 10; k += 10) ctx.fillRect(x + k - 2, groundY - h, 4, h);
      ctx.fillStyle = '#5f9eb0';
      if (broken) {
        ctx.beginPath();
        ctx.moveTo(x - 16, groundY - h);
        ctx.lineTo(x - 4, groundY - h - 14);
        ctx.lineTo(x + 6, groundY - h - 4);
        ctx.lineTo(x + 16, groundY - h - 18);
        ctx.lineTo(x + 16, groundY - h);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(x - 24, groundY - h - 12, 48, 12);
      }
      ctx.strokeStyle = '#2b8a3e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 10, groundY - h + 6);
      for (let k = 0; k < 6; k++) ctx.lineTo(x - 10 + Math.sin(time * 2 + k + x) * 5, groundY - h + 18 + k * 14);
      ctx.stroke();
    }
  });
  layer(0.4, () => ridge(ctx, theme.hills, 30, 12, 0.007, 3));
  // Fischschwarm
  layer(0.45, () => {
    for (let i = 0; i < 12; i++) {
      const x = ((time * 40 + i * 22 + hash(i) * 40) % (width + 300)) - 150;
      const y = 120 + Math.sin(time * 1.5 + i * 0.5) * 18 + (i % 3) * 12;
      ctx.fillStyle = i % 2 === 0 ? '#ffd43b' : '#ffa94d';
      ctx.beginPath();
      ctx.ellipse(x, y, 7, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - 6, y);
      ctx.lineTo(x - 11, y - 4);
      ctx.lineTo(x - 11, y + 4);
      ctx.closePath();
      ctx.fill();
    }
  });
  // Wiegender Seetang
  layer(0.6, () => {
    for (let i = 0; i < 14; i++) {
      const x = 20 + i * 88 + hash(i, 5) * 30;
      const h = 50 + hash(i, 6) * 60;
      ctx.strokeStyle = i % 2 === 0 ? '#2b8a3e' : '#37b24d';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, groundY - 6);
      for (let k = 1; k <= 6; k++) {
        ctx.lineTo(x + Math.sin(time * 1.6 + i + k * 0.6) * k * 2.5, groundY - 6 - (h * k) / 6);
      }
      ctx.stroke();
    }
  });
  // Aufsteigende Luftblasen
  layer(0.75, () => {
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 30; i++) {
      const phase = (time * (0.12 + hash(i, 7) * 0.1) + hash(i, 8)) % 1;
      const x = hash(i, 9) * width + Math.sin(time * 2 + i) * 6;
      const y = groundY - phase * groundY;
      ctx.strokeStyle = `rgba(197,246,250,${0.7 * (1 - phase)})`;
      ctx.beginPath();
      ctx.arc(x, y, 2 + hash(i, 10) * 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
}

// ---------------------------------------------------------------- Welt 9: Wolkenreich

function cloudPuff(ctx: Ctx, x: number, y: number, size: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 22 * size, 0, Math.PI * 2);
  ctx.arc(x + 26 * size, y - 10 * size, 26 * size, 0, Math.PI * 2);
  ctx.arc(x + 54 * size, y, 20 * size, 0, Math.PI * 2);
  ctx.arc(x + 28 * size, y + 8 * size, 22 * size, 0, Math.PI * 2);
  ctx.fill();
}

function drawHeaven(ctx: Ctx, theme: StageTheme, time: number, layer: ParallaxLayer): void {
  const { width, groundY } = WORLD;
  // Strahlenkranz der Himmelssonne
  layer(0.04, () => {
    ctx.save();
    ctx.translate(600, 70);
    ctx.rotate(time * 0.05);
    for (let i = 0; i < 24; i++) {
      ctx.rotate((Math.PI * 2) / 24);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(255,236,153,0.18)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-30, -700);
      ctx.lineTo(30, -700);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    glow(ctx, '#fff3bf', 40, () => {
      ctx.fillStyle = '#fffbe6';
      ctx.beginPath();
      ctx.arc(600, 70, 40, 0, Math.PI * 2);
      ctx.fill();
    });
  });
  // Ferne Wolkenbänke
  layer(0.1, () => {
    for (let i = 0; i < 7; i++) cloudPuff(ctx, ((i * 190 + time * 6) % (width + 300)) - 150, 120 + (i % 3) * 30, 1.3, 'rgba(255,255,255,0.7)');
  });
  // Schwebende Tempel auf Wolkeninseln
  layer(0.25, () => {
    for (const [x, y, scale] of [
      [210, 170, 0.9],
      [760, 130, 1.2],
      [1080, 190, 0.8],
    ] as Array<[number, number, number]>) {
      const bob = Math.sin(time * 0.9 + x) * 6;
      ctx.save();
      ctx.translate(x, y + bob);
      ctx.scale(scale, scale);
      cloudPuff(ctx, -50, 26, 1.1, '#ffffff');
      ctx.fillStyle = '#f8f0e3';
      ctx.fillRect(-46, 0, 92, 10);
      for (let k = 0; k < 5; k++) ctx.fillRect(-40 + k * 19, -46, 8, 46);
      ctx.beginPath();
      ctx.moveTo(-54, -46);
      ctx.lineTo(0, -72);
      ctx.lineTo(54, -46);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fcc419';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#fcc419';
      ctx.fillRect(-50, -50, 100, 4);
      ctx.restore();
    }
  });
  // Wolkenmeer statt Hügel
  layer(0.4, () => {
    ctx.fillStyle = theme.hills;
    ctx.fillRect(-BLEED, groundY - 30, width + BLEED * 2, 40);
    for (let x = -BLEED, i = 0; x < width + BLEED; x += 70, i++) cloudPuff(ctx, x, groundY - 34 + Math.sin(time + i) * 3, 1, '#ffffff');
  });
  // Goldene Lichtfunken
  layer(0.7, () => {
    for (let i = 0; i < 26; i++) {
      const phase = (time * 0.1 + hash(i)) % 1;
      const x = hash(i, 1) * width + Math.sin(time + i) * 10;
      const y = groundY - 20 - phase * 220;
      const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(time * 3 + i));
      ctx.fillStyle = `rgba(255,212,59,${twinkle * (1 - phase)})`;
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

// ---------------------------------------------------------------- Welt 10: Matrix

const MATRIX_GLYPHS = '01アカサタナ<>/=+*#';

function drawMatrix(ctx: Ctx, theme: StageTheme, time: number, layer: ParallaxLayer): void {
  const { width, groundY } = WORLD;
  // Perspektiv-Gitter am Himmel
  layer(0.03, () => {
    ctx.strokeStyle = 'rgba(64,192,87,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -BLEED; x <= width + BLEED; x += 40) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, groundY);
    }
    for (let y = 20; y < groundY; y += 40) {
      ctx.moveTo(-BLEED, y);
      ctx.lineTo(width + BLEED, y);
    }
    ctx.stroke();
  });
  // Fallende Datenströme
  layer(0.08, () => {
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    for (let column = 0; column < 34; column++) {
      const x = column * 36 + 10;
      const speed = 60 + hash(column) * 90;
      const head = ((time * speed + hash(column, 1) * 600) % (groundY + 200)) - 100;
      for (let k = 0; k < 12; k++) {
        const y = head - k * 14;
        if (y < 0 || y > groundY) continue;
        const glyph = MATRIX_GLYPHS[Math.floor(hash(column * 31 + k, Math.floor(time * 6)) * MATRIX_GLYPHS.length)];
        ctx.fillStyle = k === 0 ? 'rgba(211,249,216,0.95)' : `rgba(64,192,87,${0.7 - k * 0.055})`;
        ctx.fillText(glyph, x, y);
      }
    }
  });
  // Server-Türme mit Blinklichtern
  layer(0.25, () => {
    for (let i = 0; i < 8; i++) {
      const x = 30 + i * 150;
      const h = 130 + hash(i, 2) * 110;
      ctx.fillStyle = '#0b1f10';
      ctx.fillRect(x, groundY - h, 70, h);
      ctx.strokeStyle = '#2f9e44';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, groundY - h, 70, h);
      for (let row = 0; row < Math.floor(h / 16) - 1; row++) {
        for (let led = 0; led < 4; led++) {
          const on = hash(i * 97 + row * 7 + led, Math.floor(time * 3 + led)) > 0.45;
          ctx.fillStyle = on ? (led === 3 ? '#ff6b6b' : '#69db7c') : '#16351f';
          ctx.fillRect(x + 10 + led * 14, groundY - h + 10 + row * 16, 8, 4);
        }
      }
    }
  });
  // Dunkler Kamm mit Leiterbahnen
  layer(0.4, () => {
    ridge(ctx, theme.hills, 28, 8, 0.009, 4);
    ctx.strokeStyle = 'rgba(105,219,124,0.5)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 10; i++) {
      const x = i * 125;
      ctx.beginPath();
      ctx.moveTo(x, groundY);
      ctx.lineTo(x, groundY - 18);
      ctx.lineTo(x + 30, groundY - 18);
      ctx.lineTo(x + 30, groundY - 30);
      ctx.stroke();
      const pulse = (time * 0.8 + hash(i)) % 1;
      glow(ctx, '#69db7c', 8, () => {
        ctx.fillStyle = '#d3f9d8';
        ctx.fillRect(x - 2 + (pulse > 0.5 ? (pulse - 0.5) * 60 : 0), groundY - (pulse > 0.5 ? 18 : pulse * 36) - 2, 4, 4);
      });
    }
  });
}

// ---------------------------------------------------------------- Welt 11: Unterwelt

function drawUnderworld(ctx: Ctx, theme: StageTheme, time: number, layer: ParallaxLayer): void {
  const { width, groundY } = WORLD;
  // Blutmond hinter Nebel
  layer(0.04, () => {
    glow(ctx, '#e64980', 40, () => {
      ctx.fillStyle = '#c2255c';
      ctx.beginPath();
      ctx.arc(860, 90, 46, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = 'rgba(134,46,156,0.35)';
    ctx.beginPath();
    ctx.arc(876, 80, 12, 0, Math.PI * 2);
    ctx.arc(846, 104, 8, 0, Math.PI * 2);
    ctx.fill();
  });
  // Gotische Turmspitzen mit glimmenden Fenstern
  layer(0.15, () => {
    for (let i = 0; i < 9; i++) {
      const x = 10 + i * 140 + hash(i) * 30;
      const h = 150 + hash(i, 1) * 90;
      ctx.fillStyle = '#1c0a26';
      ctx.beginPath();
      ctx.moveTo(x, groundY);
      ctx.lineTo(x, groundY - h);
      ctx.lineTo(x + 22, groundY - h - 50);
      ctx.lineTo(x + 44, groundY - h);
      ctx.lineTo(x + 44, groundY);
      ctx.closePath();
      ctx.fill();
      const flicker = 0.5 + 0.5 * Math.sin(time * 6 + i * 2.3);
      ctx.fillStyle = `rgba(255,146,43,${0.45 + flicker * 0.4})`;
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(x + 22, groundY - h + 30 + k * 40, 5, Math.PI, 0);
        ctx.rect(x + 17, groundY - h + 30 + k * 40, 10, 10);
        ctx.fill();
      }
    }
  });
  // Schwebende Geisterlichter
  layer(0.25, () => {
    for (let i = 0; i < 7; i++) {
      const x = ((hash(i) * width + time * 18 * (i % 2 === 0 ? 1 : -1)) % (width + 100) + width + 100) % (width + 100) - 50;
      const y = 120 + Math.sin(time * 1.3 + i) * 20 + hash(i, 2) * 80;
      glow(ctx, '#b197fc', 16, () => {
        ctx.fillStyle = 'rgba(208,191,255,0.75)';
        ctx.beginPath();
        ctx.arc(x, y, 8, Math.PI, 0);
        for (let k = 0; k <= 4; k++) ctx.lineTo(x + 8 - k * 4, y + 12 + (k % 2) * 4 + Math.sin(time * 6 + i + k) * 2);
        ctx.closePath();
        ctx.fill();
      });
      ctx.fillStyle = '#1c0a26';
      ctx.fillRect(x - 4, y - 2, 2, 3);
      ctx.fillRect(x + 2, y - 2, 2, 3);
    }
  });
  layer(0.4, () => ridge(ctx, theme.hills, 32, 16, 0.008, 5));
  // Bodennebel
  layer(0.5, () => {
    for (let i = 0; i < 10; i++) {
      const x = ((i * 150 + time * 14) % (width + 300)) - 150;
      const fog = ctx.createRadialGradient(x, groundY - 14, 4, x, groundY - 14, 110);
      fog.addColorStop(0, 'rgba(177,151,252,0.25)');
      fog.addColorStop(1, 'rgba(177,151,252,0)');
      ctx.fillStyle = fog;
      ctx.fillRect(x - 110, groundY - 70, 220, 80);
    }
  });
  // Fackeln mit flackernder Flamme
  layer(0.7, () => {
    for (let x = 60, i = 0; x < width + BLEED; x += 230, i++) {
      ctx.fillStyle = '#495057';
      ctx.fillRect(x - 3, groundY - 70, 6, 70);
      ctx.fillStyle = '#343a40';
      ctx.fillRect(x - 9, groundY - 76, 18, 8);
      const flick = Math.sin(time * 14 + i * 3) * 3;
      glow(ctx, '#ff922b', 26, () => {
        ctx.fillStyle = '#ff922b';
        ctx.beginPath();
        ctx.moveTo(x - 8, groundY - 76);
        ctx.quadraticCurveTo(x - 10, groundY - 92, x + flick, groundY - 106);
        ctx.quadraticCurveTo(x + 10, groundY - 92, x + 8, groundY - 76);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffe066';
        ctx.beginPath();
        ctx.moveTo(x - 4, groundY - 76);
        ctx.quadraticCurveTo(x, groundY - 94, x + 4, groundY - 76);
        ctx.fill();
      });
    }
  });
}

// ---------------------------------------------------------------- Welt 12: Kosmos

function drawCosmos(ctx: Ctx, theme: StageTheme, time: number, layer: ParallaxLayer): void {
  const { width, groundY } = WORLD;
  // Dichtes Sternenfeld
  layer(0.02, () => {
    for (let i = 0; i < 180; i++) {
      const x = hash(i) * (width + BLEED * 2) - BLEED;
      const y = hash(i, 1) * (groundY - 40);
      const twinkle = 0.3 + 0.7 * Math.abs(Math.sin(time * (0.7 + hash(i, 2)) + i));
      ctx.fillStyle = i % 9 === 0 ? `rgba(229,153,247,${twinkle})` : `rgba(255,255,255,${twinkle})`;
      const size = i % 17 === 0 ? 2.6 : 1.3;
      ctx.fillRect(x, y, size, size);
    }
  });
  // Pulsierende Nebelwolken
  layer(0.05, () => {
    for (const [x, y, r, color] of [
      [260, 110, 170, '204,93,232'],
      [700, 70, 210, '76,110,245'],
      [1050, 150, 160, '240,101,149'],
    ] as Array<[number, number, number, string]>) {
      const pulse = 0.18 + 0.07 * Math.sin(time * 0.6 + x);
      const nebula = ctx.createRadialGradient(x, y, 10, x, y, r);
      nebula.addColorStop(0, `rgba(${color},${pulse + 0.1})`);
      nebula.addColorStop(1, `rgba(${color},0)`);
      ctx.fillStyle = nebula;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  // Spiralgalaxie
  layer(0.06, () => {
    ctx.save();
    ctx.translate(480, 90);
    ctx.rotate(time * 0.08);
    for (let arm = 0; arm < 2; arm++) {
      for (let k = 0; k < 40; k++) {
        const a = arm * Math.PI + k * 0.18;
        const r = k * 1.4;
        ctx.fillStyle = `rgba(255,243,191,${0.8 - k * 0.018})`;
        ctx.fillRect(Math.cos(a) * r, Math.sin(a) * r * 0.5, 2, 2);
      }
    }
    glow(ctx, '#fff3bf', 14, () => {
      ctx.fillStyle = '#fffbe6';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  });
  // Ringplanet
  layer(0.1, () => {
    const px = 1000;
    const py = 80;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-0.35);
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(252,196,25,0.75)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 62, 14, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    const planet = ctx.createLinearGradient(-34, -34, 34, 34);
    planet.addColorStop(0, '#f783ac');
    planet.addColorStop(1, '#5f3dc4');
    ctx.fillStyle = planet;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 0, 62, 14, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
  });
  // Schwebende Asteroiden mit Kristallen
  layer(0.3, () => {
    for (let i = 0; i < 6; i++) {
      const x = 90 + i * 200;
      const y = 160 + hash(i, 3) * 80 + Math.sin(time * 0.7 + i) * 8;
      const r = 16 + hash(i, 4) * 18;
      ctx.fillStyle = '#3b2f5c';
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const rr = r * (0.75 + hash(i * 8 + k, 5) * 0.4);
        ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.7);
      }
      ctx.closePath();
      ctx.fill();
      glow(ctx, '#e599f7', 10, () => {
        ctx.fillStyle = '#e599f7';
        ctx.beginPath();
        ctx.moveTo(x - 4, y - r * 0.5);
        ctx.lineTo(x, y - r * 0.5 - 14);
        ctx.lineTo(x + 4, y - r * 0.5);
        ctx.closePath();
        ctx.fill();
      });
    }
  });
  // Kristallkamm am Horizont
  layer(0.4, () => {
    ridge(ctx, theme.hills, 26, 12, 0.008, 6);
    for (let i = 0; i < 16; i++) {
      const x = i * 78 + hash(i, 6) * 30;
      const h = 20 + hash(i, 7) * 34;
      const shimmer = 0.6 + 0.4 * Math.sin(time * 2 + i);
      ctx.fillStyle = `rgba(190,75,219,${shimmer})`;
      ctx.beginPath();
      ctx.moveTo(x - 7, groundY - 20);
      ctx.lineTo(x, groundY - 20 - h);
      ctx.lineTo(x + 7, groundY - 20);
      ctx.closePath();
      ctx.fill();
    }
  });
}

// ---------------------------------------------------------------- Böden

/** Bodenstreifen und Details einer Alpha-Welt (Gras-, Erd- und Linienfarbe zeichnet der Renderer vorher). */
export function drawAlphaFloor(ctx: Ctx, skyline: AlphaSkyline, theme: StageTheme, time: number): void {
  const { width, height, groundY } = WORLD;
  switch (skyline) {
    case 'pyramids': {
      // Sandrippel, Steine und ein halb vergrabener Skarabäus
      ctx.strokeStyle = 'rgba(165,115,44,0.45)';
      ctx.lineWidth = 2;
      for (let row = 0; row < 5; row++) {
        ctx.beginPath();
        for (let x = -BLEED; x <= width + BLEED; x += 10) ctx.lineTo(x, groundY + 22 + row * 16 + Math.sin(x * 0.05 + row) * 3);
        ctx.stroke();
      }
      ctx.fillStyle = theme.dirtSpots;
      for (let i = 0; i < 18; i++) {
        ctx.beginPath();
        ctx.ellipse(hash(i, 20) * width, groundY + 20 + hash(i, 21) * (height - groundY - 30), 5, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'atlantis': {
      // Muscheln, Seesterne und Korallen-Büschel
      for (let i = 0; i < 14; i++) {
        const x = hash(i, 22) * width;
        const y = groundY + 24 + hash(i, 23) * (height - groundY - 36);
        if (i % 2 === 0) {
          ctx.fillStyle = '#ffa8a8';
          ctx.beginPath();
          for (let k = 0; k < 10; k++) {
            const r = k % 2 === 0 ? 7 : 3;
            const a = (k / 10) * Math.PI * 2 + i;
            ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
          }
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = '#fff0f6';
          ctx.beginPath();
          ctx.arc(x, y, 6, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
        }
      }
      for (let x = 30, i = 0; x < width; x += 140, i++) {
        ctx.strokeStyle = i % 2 === 0 ? '#e64980' : '#ff8787';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        for (let k = -2; k <= 2; k++) {
          ctx.beginPath();
          ctx.moveTo(x, groundY - 2);
          ctx.lineTo(x + k * 6 + Math.sin(time * 1.5 + k) * 2, groundY - 16 - Math.abs(k) * -3);
          ctx.stroke();
        }
      }
      break;
    }
    case 'heaven': {
      // Marmorplatten mit Goldfugen und Wolkenfetzen
      ctx.strokeStyle = 'rgba(252,196,25,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x < width + BLEED; x += 80) {
        ctx.moveTo(x, groundY + 12);
        ctx.lineTo(x - 30, height + BLEED);
      }
      ctx.moveTo(-BLEED, groundY + 46);
      ctx.lineTo(width + BLEED, groundY + 46);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const x = ((i * 170 + time * 10) % (width + 200)) - 100;
        cloudPuff(ctx, x, groundY + 2, 0.45, 'rgba(255,255,255,0.85)');
      }
      break;
    }
    case 'matrix': {
      // Neon-Gitter in Perspektive mit wandernden Datenpaketen
      ctx.strokeStyle = 'rgba(64,192,87,0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let k = 0; k < 5; k++) {
        const y = groundY + 14 + k * k * 5;
        ctx.moveTo(-BLEED, y);
        ctx.lineTo(width + BLEED, y);
      }
      for (let x = -400; x <= width + 400; x += 60) {
        ctx.moveTo(width / 2 + (x - width / 2) * 0.4, groundY + 12);
        ctx.lineTo(x, height + BLEED);
      }
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const x = ((time * 120 + i * 210) % (width + 100)) - 50;
        glow(ctx, '#69db7c', 10, () => {
          ctx.fillStyle = '#d3f9d8';
          ctx.fillRect(x, groundY + 14 + (i % 4) * (i % 4) * 5 - 2, 12, 4);
        });
      }
      break;
    }
    case 'underworld': {
      // Rissiger Stein mit glühender Glut
      glow(ctx, '#ff6b00', 10, () => {
        ctx.strokeStyle = `rgba(255,146,43,${0.65 + 0.25 * Math.sin(time * 2)})`;
        ctx.lineWidth = 2;
        for (let i = 0; i < 9; i++) {
          let x = hash(i, 24) * width;
          let y = groundY + 16;
          ctx.beginPath();
          ctx.moveTo(x, y);
          for (let k = 0; k < 5; k++) {
            x += (hash(i * 5 + k, 25) - 0.5) * 40;
            y += 10 + hash(i * 5 + k, 26) * 8;
            ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      });
      ctx.fillStyle = 'rgba(248,249,250,0.55)';
      for (let i = 0; i < 7; i++) {
        const x = hash(i, 27) * width;
        const y = groundY + 30 + hash(i, 28) * 50;
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(x - 3, y + 3, 6, 4);
      }
      break;
    }
    case 'cosmos': {
      // Sternenstaub im Boden und leuchtende Kristallsplitter
      for (let i = 0; i < 60; i++) {
        const twinkle = 0.3 + 0.7 * Math.abs(Math.sin(time * 2 + i));
        ctx.fillStyle = `rgba(255,255,255,${twinkle * 0.7})`;
        ctx.fillRect(hash(i, 29) * width, groundY + 16 + hash(i, 30) * (height - groundY - 20), 2, 2);
      }
      for (let x = 50, i = 0; x < width; x += 160, i++) {
        glow(ctx, '#e599f7', 12, () => {
          ctx.fillStyle = i % 2 === 0 ? '#e599f7' : '#74c0fc';
          ctx.beginPath();
          ctx.moveTo(x - 6, groundY - 4);
          ctx.lineTo(x - 2, groundY - 22);
          ctx.lineTo(x + 3, groundY - 4);
          ctx.moveTo(x + 2, groundY - 4);
          ctx.lineTo(x + 9, groundY - 14);
          ctx.lineTo(x + 10, groundY - 4);
          ctx.closePath();
          ctx.fill();
        });
      }
      break;
    }
  }
}
