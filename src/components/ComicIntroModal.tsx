import { useCallback, useEffect, useRef, useState } from 'react';
import { DogRenderer, PREVIEW_SIZE, isDogKind } from '../engine/DogRenderer';
import { SPRITE_HEIGHT, drawSprite } from '../game/sprites';
import {
  COMICS,
  type ComicActor,
  type ComicBackdrop,
  type ComicBubble,
  type ComicId,
  type ComicPanel,
  type ComicProp,
  type ComicSoundWord,
} from '../data/comics';

type Ctx = CanvasRenderingContext2D;

/** Logische Canvas-Größe eines Panels (16 : 9). */
const W = 960;
const H = 540;
const INK = '#1c1917';
const COMIC_FONT = '"Arial Black", "Segoe UI Black", Impact, system-ui, sans-serif';

/** Feste Sternenpositionen, damit der Himmel nicht flackert. */
const STARS: ReadonlyArray<readonly [number, number, number]> = Array.from({ length: 70 }, (_, index) => {
  const x = (index * 137.508) % 1;
  const y = ((index * 71.3) % 1) * 0.7;
  const r = 0.8 + ((index * 13) % 5) * 0.35;
  return [x * W, y * H, r] as const;
});

function easeOutBack(t: number): number {
  const c = 1.70158;
  const p = Math.min(1, Math.max(0, t)) - 1;
  return 1 + (c + 1) * p * p * p + c * p * p;
}

function wrapLines(ctx: Ctx, text: string, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawStars(ctx: Ctx, t: number): void {
  STARS.forEach(([x, y, r], index) => {
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 2 + index);
    ctx.fillStyle = '#fefce8';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}

function skyGradient(ctx: Ctx, top: string, bottom: string): void {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, top);
  sky.addColorStop(1, bottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
}

// ---------------------------------------------------------------- Kulissen

function drawBackdrop(ctx: Ctx, kind: ComicBackdrop, t: number): void {
  switch (kind) {
    case 'garden': {
      skyGradient(ctx, '#7dd3fc', '#e0f2fe');
      ctx.save();
      ctx.translate(W * 0.9, H * 0.16);
      ctx.rotate(t * 0.3);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 6;
      for (let i = 0; i < 12; i++) {
        ctx.rotate(Math.PI / 6);
        ctx.beginPath();
        ctx.moveTo(52, 0);
        ctx.lineTo(74, 0);
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(W * 0.9, H * 0.16, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#86efac';
      ctx.beginPath();
      ctx.ellipse(W * 0.25, H * 0.8, W * 0.4, H * 0.22, 0, Math.PI, 0);
      ctx.ellipse(W * 0.8, H * 0.82, W * 0.35, H * 0.2, 0, Math.PI, 0);
      ctx.fill();
      // Gartenzaun
      for (let x = 10; x < W; x += 42) {
        ctx.fillStyle = '#fffbeb';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x, H * 0.78);
        ctx.lineTo(x, H * 0.58);
        ctx.lineTo(x + 14, H * 0.54);
        ctx.lineTo(x + 28, H * 0.58);
        ctx.lineTo(x + 28, H * 0.78);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(0, H * 0.76, W, H * 0.24);
      ctx.fillStyle = '#22c55e';
      for (let x = 0; x < W; x += 24) ctx.fillRect(x, H * 0.76, 10, 6);
      break;
    }
    case 'street': {
      skyGradient(ctx, '#fb923c', '#fde68a');
      ctx.fillStyle = 'rgba(124, 45, 18, 0.55)';
      const houses = [
        [20, 150, 170],
        [200, 120, 210],
        [340, 160, 150],
        [520, 140, 230],
        [680, 170, 180],
        [860, 110, 200],
      ];
      for (const [x, width, height] of houses) {
        ctx.fillRect(x, H * 0.8 - height, width, height);
        ctx.beginPath();
        ctx.moveTo(x - 10, H * 0.8 - height);
        ctx.lineTo(x + width / 2, H * 0.8 - height - 60);
        ctx.lineTo(x + width + 10, H * 0.8 - height);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#fef3c7';
      for (const [x, width, height] of houses) {
        for (let wx = x + 16; wx < x + width - 24; wx += 38) ctx.fillRect(wx, H * 0.8 - height + 30, 18, 24);
      }
      ctx.fillStyle = '#57534e';
      ctx.fillRect(0, H * 0.8, W, H * 0.2);
      ctx.fillStyle = '#fef08a';
      for (let x = 20; x < W; x += 90) ctx.fillRect(x, H * 0.9, 50, 6);
      break;
    }
    case 'moon': {
      skyGradient(ctx, '#020617', '#1e1b4b');
      drawStars(ctx, t);
      ctx.fillStyle = '#3b82f6';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(W * 0.14, H * 0.2, 54, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.ellipse(W * 0.12, H * 0.18, 22, 14, 0.4, 0, Math.PI * 2);
      ctx.ellipse(W * 0.17, H * 0.25, 14, 10, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a8a29e';
      ctx.fillRect(0, H * 0.78, W, H * 0.22);
      ctx.fillStyle = '#78716c';
      for (const [x, r] of [
        [120, 30],
        [380, 22],
        [610, 36],
        [850, 26],
      ]) {
        ctx.beginPath();
        ctx.ellipse(x, H * 0.88, r, r * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'earthNight': {
      skyGradient(ctx, '#0f172a', '#312e81');
      drawStars(ctx, t);
      ctx.fillStyle = '#fef9c3';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(W * 0.86, H * 0.14, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e1b4b';
      for (let x = 0; x < W; x += 70) {
        const height = 90 + ((x * 7) % 110);
        ctx.fillRect(x, H * 0.8 - height, 62, height);
      }
      ctx.fillStyle = '#fde047';
      for (let x = 10; x < W; x += 70) {
        for (let y = H * 0.8 - 80; y < H * 0.8 - 20; y += 26) if ((x + y) % 3 < 2) ctx.fillRect(x, y, 10, 12);
      }
      ctx.fillStyle = '#14532d';
      ctx.fillRect(0, H * 0.8, W, H * 0.2);
      break;
    }
    case 'temple': {
      skyGradient(ctx, '#2e1065', '#581c87');
      const glow = ctx.createRadialGradient(W * 0.6, H * 0.45, 10, W * 0.6, H * 0.45, 260);
      glow.addColorStop(0, 'rgba(250, 204, 21, 0.55)');
      glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
      for (const x of [60, 220, 740, 900]) {
        ctx.fillStyle = '#6b21a8';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4;
        ctx.fillRect(x - 30, H * 0.12, 60, H * 0.7);
        ctx.strokeRect(x - 30, H * 0.12, 60, H * 0.7);
        ctx.fillStyle = '#facc15';
        ctx.font = `20px ${COMIC_FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('𓂀', x, H * 0.3);
        ctx.fillText('𓃠', x, H * 0.48);
        // Fackel mit flackernder Flamme
        const flicker = 1 + Math.sin(t * 12 + x) * 0.15;
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.ellipse(x, H * 0.1, 14 * flicker, 22 * flicker, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.ellipse(x, H * 0.11, 7 * flicker, 12 * flicker, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#3b0764';
      ctx.fillRect(0, H * 0.82, W, H * 0.18);
      break;
    }
    case 'portal': {
      skyGradient(ctx, '#1e0b3a', '#4c1d95');
      drawStars(ctx, t);
      ctx.fillStyle = '#2e1065';
      ctx.fillRect(0, H * 0.82, W, H * 0.18);
      break;
    }
  }
}

// ---------------------------------------------------------------- Requisiten

function drawBone(ctx: Ctx, length: number, thickness: number): void {
  const knob = thickness * 0.7;
  ctx.fillStyle = '#fef3c7';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  for (const [x, y] of [
    [-length / 2, -knob * 0.6],
    [-length / 2, knob * 0.6],
    [length / 2, -knob * 0.6],
    [length / 2, knob * 0.6],
  ]) {
    ctx.moveTo(x + knob, y);
    ctx.arc(x, y, knob, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(-length / 2, -thickness / 2, length, thickness);
  ctx.beginPath();
  ctx.moveTo(-length / 2 + knob * 0.6, -thickness / 2);
  ctx.lineTo(length / 2 - knob * 0.6, -thickness / 2);
  ctx.moveTo(-length / 2 + knob * 0.6, thickness / 2);
  ctx.lineTo(length / 2 - knob * 0.6, thickness / 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-length / 3, -thickness / 4);
  ctx.lineTo(length / 4, -thickness / 4);
  ctx.stroke();
}

function drawProp(ctx: Ctx, prop: ComicProp, t: number): void {
  const x = (prop.x / 100) * W;
  const y = (prop.y / 100) * H;
  const s = prop.size;
  ctx.save();
  ctx.translate(x, y);
  switch (prop.kind) {
    case 'giantBone':
      ctx.rotate(-0.08 + Math.sin(t * 2) * 0.03);
      drawBone(ctx, 230 * s, 46 * s);
      break;
    case 'suctionLines': {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 5;
      ctx.setLineDash([18, 14]);
      ctx.lineDashOffset = -t * 120;
      for (const offset of [-60, -25, 10, 45]) {
        ctx.beginPath();
        ctx.moveTo(-200 * s, offset * s);
        ctx.quadraticCurveTo(-60 * s, offset * 0.4 * s, 90 * s, 10 * s);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      break;
    }
    case 'moonLaser': {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(-70 * s, 0);
      ctx.lineTo(0, -110 * s);
      ctx.lineTo(70 * s, 0);
      ctx.moveTo(0, -110 * s);
      ctx.lineTo(0, 0);
      ctx.stroke();
      ctx.save();
      ctx.translate(0, -120 * s);
      ctx.rotate(-0.65);
      ctx.fillStyle = '#94a3b8';
      ctx.lineWidth = 6;
      ctx.fillRect(-40 * s, -150 * s, 80 * s, 190 * s);
      ctx.strokeRect(-40 * s, -150 * s, 80 * s, 190 * s);
      ctx.fillStyle = '#475569';
      for (let i = 0; i < 4; i++) ctx.fillRect(-40 * s, (-110 + i * 38) * s, 80 * s, 8 * s);
      const pulse = 0.6 + 0.4 * Math.sin(t * 8);
      ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
      ctx.beginPath();
      ctx.arc(0, -158 * s, 26 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'redDot': {
      const dotX = Math.sin(t * 3) * 40;
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(W * 0.86 - x, H * 0.14 - y);
      ctx.lineTo(dotX, 0);
      ctx.stroke();
      const glow = ctx.createRadialGradient(dotX, 0, 2, dotX, 0, 40 * s);
      glow.addColorStop(0, 'rgba(255, 255, 255, 1)');
      glow.addColorStop(0.3, 'rgba(239, 68, 68, 0.95)');
      glow.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(dotX, 0, 40 * s, 18 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'portal': {
      const outer = ctx.createRadialGradient(0, 0, 10, 0, 0, 190 * s);
      outer.addColorStop(0, '#f0abfc');
      outer.addColorStop(0.45, '#7c3aed');
      outer.addColorStop(0.8, '#14b8a6');
      outer.addColorStop(1, 'rgba(20, 184, 166, 0)');
      ctx.fillStyle = outer;
      ctx.beginPath();
      ctx.ellipse(0, 0, 150 * s, 195 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.lineWidth = 4;
      for (let ring = 0; ring < 5; ring++) {
        ctx.strokeStyle = ring % 2 === 0 ? 'rgba(255, 255, 255, 0.7)' : 'rgba(45, 212, 191, 0.8)';
        const start = t * (1.5 + ring * 0.4) + ring;
        ctx.beginPath();
        ctx.ellipse(0, 0, (130 - ring * 24) * s, (170 - ring * 30) * s, 0, start, start + Math.PI * 1.2);
        ctx.stroke();
      }
      break;
    }
    case 'rocket': {
      ctx.translate(Math.sin(t * 40) * 2, 0);
      const flame = 1 + Math.sin(t * 25) * 0.2;
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(-36 * s, 0);
      ctx.lineTo(0, 90 * s * flame);
      ctx.lineTo(36 * s, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(-18 * s, 0);
      ctx.lineTo(0, 50 * s * flame);
      ctx.lineTo(18 * s, 0);
      ctx.closePath();
      ctx.fill();
      ctx.translate(0, -24 * s);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 6;
      ctx.fillStyle = '#dc2626';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 55 * s, 0);
        ctx.lineTo(side * 95 * s, 30 * s);
        ctx.lineTo(side * 55 * s, -60 * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#c08457';
      ctx.fillRect(-55 * s, -200 * s, 110 * s, 200 * s);
      ctx.strokeRect(-55 * s, -200 * s, 110 * s, 200 * s);
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(-55 * s, -200 * s);
      ctx.lineTo(0, -290 * s);
      ctx.lineTo(55 * s, -200 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.arc(0, -140 * s, 26 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.font = `${Math.round(20 * s)}px ${COMIC_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('WUFF-1', 0, -60 * s);
      break;
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- Figuren

function drawActor(ctx: Ctx, actor: ComicActor, t: number): void {
  const x = (actor.x / 100) * W;
  const y = (actor.y / 100) * H;
  const hop = actor.bounce ? -Math.abs(Math.sin(t * 6 + actor.x)) * 12 : 0;
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.beginPath();
  ctx.ellipse(x, y, 56 * actor.size, 10 * actor.size, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(x, y + hop);
  if (isDogKind(actor.kind)) {
    const scale = 1.9 * actor.size;
    ctx.scale(actor.flip ? -scale : scale, scale);
    ctx.translate(-PREVIEW_SIZE.width / 2 + 4, -PREVIEW_SIZE.height + 6);
    DogRenderer.renderPreview(ctx, actor.kind, actor.form ?? 'normal', t);
  } else {
    // Große Bosse werden begrenzt, damit sie ins Panel passen.
    const scale = Math.min(1.5 * actor.size, (300 * actor.size) / SPRITE_HEIGHT[actor.kind]);
    ctx.scale(actor.flip ? -scale : scale, scale);
    drawSprite(ctx, actor.kind, { time: t, moving: false });
  }
  ctx.restore();
}

// ---------------------------------------------------------------- Texte

/** Erzählkasten oben links: Breite fest, Höhe nach Textlänge. */
const CAPTION_RIGHT = 544;

function captionLines(ctx: Ctx, text: string): string[] {
  ctx.font = `700 19px system-ui, sans-serif`;
  return wrapLines(ctx, text, 500);
}

/** Unterkante des Erzählkastens; Sprechblasen links davon weichen darunter aus. */
function captionBottom(ctx: Ctx, text: string): number {
  return 14 + 20 + captionLines(ctx, text).length * 24;
}

function drawCaption(ctx: Ctx, text: string): void {
  const lines = captionLines(ctx, text);
  const height = 20 + lines.length * 24;
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.fillRect(14, 14, 530, height);
  ctx.strokeRect(14, 14, 530, height);
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  lines.forEach((line, index) => ctx.fillText(line, 28, 24 + index * 24));
  ctx.textBaseline = 'alphabetic';
}

function bubbleOutline(ctx: Ctx, bubble: ComicBubble, cx: number, cy: number, w: number, h: number): void {
  ctx.beginPath();
  if (bubble.shout) {
    const spikes = 22;
    for (let i = 0; i <= spikes * 2; i++) {
      const angle = (i / (spikes * 2)) * Math.PI * 2;
      const reach = i % 2 === 0 ? 1.18 : 1;
      const px = cx + Math.cos(angle) * (w / 2) * reach;
      const py = cy + Math.sin(angle) * (h / 2) * reach;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else {
    ctx.roundRect(cx - w / 2, cy - h / 2, w, h, 26);
  }
}

function drawBubble(ctx: Ctx, bubble: ComicBubble, appear: number, avoidBottom: number): void {
  if (appear <= 0) return;
  ctx.font = `700 19px system-ui, sans-serif`;
  const lines = wrapLines(ctx, bubble.text, bubble.shout ? 300 : 320);
  const textWidth = Math.max(...lines.map((line) => ctx.measureText(line).width), 140);
  const w = textWidth + (bubble.shout ? 80 : 44);
  const h = 44 + lines.length * 23 + (bubble.shout ? 24 : 0);
  const cx = Math.min(W - w / 2 - 14, Math.max(w / 2 + 14, (bubble.x / 100) * W));
  const overlapsCaption = cx - w / 2 < CAPTION_RIGHT;
  const minCy = (overlapsCaption ? avoidBottom + 12 : 14) + h / 2 + (bubble.shout ? 8 : 0);
  const cy = Math.min(H - h / 2 - 14, Math.max(minCy, (bubble.y / 100) * H));
  const tipX = (bubble.tailX / 100) * W;
  const tipY = (bubble.tailY / 100) * H;
  const scale = easeOutBack(appear);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.translate(-cx, -cy);
  const fill = bubble.shout ? '#fefce8' : '#ffffff';
  const baseY = tipY > cy ? cy + h / 2 - 6 : cy - h / 2 + 6;
  const tail = () => {
    ctx.beginPath();
    ctx.moveTo(cx - 16, baseY);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(cx + 16, baseY);
    ctx.closePath();
  };
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  tail();
  ctx.fill();
  ctx.stroke();
  bubbleOutline(ctx, bubble, cx, cy, w, h);
  ctx.fill();
  ctx.stroke();
  // Die Naht zwischen Blase und Schwänzchen wieder weiß übermalen.
  ctx.save();
  ctx.translate(0, tipY > cy ? -4 : 4);
  ctx.beginPath();
  ctx.moveTo(cx - 12, baseY);
  ctx.lineTo(cx + (tipX - cx) * 0.25, baseY + (tipY - baseY) * 0.25);
  ctx.lineTo(cx + 12, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#9a3412';
  ctx.font = `800 13px system-ui, sans-serif`;
  const top = cy - h / 2 + (bubble.shout ? 22 : 12);
  ctx.textBaseline = 'top';
  ctx.fillText(bubble.speaker.toUpperCase(), cx, top);
  ctx.fillStyle = INK;
  ctx.font = `700 19px system-ui, sans-serif`;
  lines.forEach((line, index) => ctx.fillText(line, cx, top + 20 + index * 23));
  ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

function drawSoundWord(ctx: Ctx, sound: ComicSoundWord, appear: number, t: number): void {
  if (appear <= 0) return;
  const x = (sound.x / 100) * W;
  const y = (sound.y / 100) * H;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((sound.angle * Math.PI) / 180 + Math.sin(t * 5) * 0.03);
  const scale = easeOutBack(appear) * sound.size;
  ctx.scale(scale, scale);
  ctx.font = `900 58px ${COMIC_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 12;
  ctx.strokeText(sound.text, 4, 5);
  ctx.strokeText(sound.text, 0, 0);
  ctx.fillStyle = sound.color;
  ctx.fillText(sound.text, 0, 0);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.lineWidth = 2;
  ctx.strokeText(sound.text, 0, 0);
  ctx.restore();
}

let halftone: CanvasPattern | null = null;

function drawHalftone(ctx: Ctx): void {
  if (!halftone) {
    const tile = document.createElement('canvas');
    tile.width = 8;
    tile.height = 8;
    const tileCtx = tile.getContext('2d');
    if (!tileCtx) return;
    tileCtx.fillStyle = 'rgba(0, 0, 0, 0.07)';
    tileCtx.beginPath();
    tileCtx.arc(4, 4, 1.6, 0, Math.PI * 2);
    tileCtx.fill();
    halftone = ctx.createPattern(tile, 'repeat');
  }
  if (!halftone) return;
  ctx.fillStyle = halftone;
  ctx.fillRect(0, 0, W, H);
}

function drawPanel(ctx: Ctx, panel: ComicPanel, t: number, sincePanel: number): void {
  ctx.clearRect(0, 0, W, H);
  drawBackdrop(ctx, panel.backdrop, t);
  for (const prop of panel.props) drawProp(ctx, prop, t);
  for (const actor of panel.actors) drawActor(ctx, actor, t);
  drawHalftone(ctx);
  panel.sounds.forEach((sound, index) => drawSoundWord(ctx, sound, (sincePanel - 0.55 - index * 0.25) / 0.35, t));
  const avoid = captionBottom(ctx, panel.caption);
  panel.bubbles.forEach((bubble, index) => drawBubble(ctx, bubble, (sincePanel - 0.2 - index * 0.3) / 0.3, avoid));
  drawCaption(ctx, panel.caption);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, W - 12, H - 12);
}

interface ComicIntroModalProps {
  comic: ComicId;
  /** Wird beim letzten „Weiter“ und bei „Überspringen“ aufgerufen. */
  onClose: () => void;
}

/** Comic-Intro mit drei Canvas-Panels, Sprechblasen und Lautwörtern. */
export function ComicIntroModal({ comic, onClose }: ComicIntroModalProps) {
  const def = COMICS[comic];
  const [page, setPage] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const panel = def.panels[page];
  const last = page === def.panels.length - 1;

  const next = useCallback(() => {
    if (last) onClose();
    else setPage((current) => current + 1);
  }, [last, onClose]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      else if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowRight') {
        event.preventDefault();
        next();
      } else if (event.key === 'ArrowLeft') setPage((current) => Math.max(0, current - 1));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [next, onClose]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const start = performance.now();
    let frameId = 0;
    const frame = (now: number) => {
      const sincePanel = (now - start) / 1000;
      drawPanel(ctx, panel, now / 1000, sincePanel);
      frameId = requestAnimationFrame(frame);
    };
    frameId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(frameId);
  }, [panel]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-stone-950/90 p-2 sm:p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="comic-title" className="flex w-full max-w-5xl flex-col gap-2">
        <div className="flex flex-wrap items-end justify-between gap-2 text-white">
          <div>
            <div className="text-xs font-black uppercase tracking-widest text-amber-300">{def.chapter}</div>
            <h2 id="comic-title" className="text-xl font-black sm:text-2xl">
              💥 {def.title}
            </h2>
          </div>
          <div className="flex gap-1.5" aria-label={`Panel ${page + 1} von ${def.panels.length}`}>
            {def.panels.map((_, index) => (
              <button
                key={index}
                type="button"
                onClick={() => setPage(index)}
                aria-label={`Panel ${index + 1}`}
                className={`h-3 w-8 rounded-full border-2 border-white ${index === page ? 'bg-amber-400' : index < page ? 'bg-white/70' : 'bg-transparent'}`}
              />
            ))}
          </div>
        </div>
        <canvas
          ref={canvasRef}
          onClick={next}
          className="aspect-video max-h-[72dvh] w-full cursor-pointer rounded-xl bg-stone-800 object-contain"
          role="img"
          aria-label={`${panel.caption} ${panel.bubbles.map((bubble) => `${bubble.speaker}: ${bubble.text}`).join(' ')}`}
        />
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border-4 border-stone-900 bg-white px-4 py-2 text-sm font-black text-stone-900 shadow-[0_4px_0_0_#000] transition hover:bg-stone-100 active:translate-y-1 active:shadow-none"
          >
            Überspringen
          </button>
          <button
            type="button"
            onClick={next}
            autoFocus
            className="rounded-xl border-4 border-stone-900 bg-orange-400 px-5 py-2 text-base font-black text-stone-900 shadow-[0_4px_0_0_#000] transition hover:bg-orange-300 active:translate-y-1 active:shadow-none"
          >
            {last ? 'Los geht’s! 🐾' : 'Weiter ▶'}
          </button>
        </div>
      </div>
    </div>
  );
}
