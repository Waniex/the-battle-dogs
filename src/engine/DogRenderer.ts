import { dogVisual, type DogVisualProfile } from '../data/dogVisuals';
import { DOG_ORDER, ELITE, WORLD } from '../game/config';
import { DEATH_FADE_DURATION } from '../game/GameEngine';
import {
  SPRITE_HEIGHT,
  drawCosmicAura,
  drawCrazedFigure,
  drawDogBody,
  drawEvolvedAura,
  drawGoldParticles,
  drawHalo,
  drawOrbitStars,
  drawWings,
  lookOf,
  type SpritePose,
} from '../game/sprites';
import type { DogForm, DogId, Unit, UnitKind } from '../game/types';

/**
 * Zentrale Zeichen-Engine der Hunde. Aus dem Aussehens-Profil (src/data/dogVisuals.ts) entsteht der Hund
 * in fester Ebenen-Reihenfolge: Aura → Flügel → Körper mit Zubehör (oder Schatten-Silhouette) → Heiligenschein
 * und Partikel. Kampf-Sprite und Menü-Avatar laufen durch dieselbe Funktion und sehen daher immer gleich aus.
 *
 * Die Bewegungszustände (WALK, WINDUP, ATTACK, KNOCKBACK) berechnet unitMotion; withUnitTransform setzt sie
 * für jede Einheit um, die Gegner im Renderer nutzen dieselbe Bewegung.
 */

type Ctx = CanvasRenderingContext2D;

/** Sprite-Höhe eines Hundes mit scale 1. */
const BASE_HEIGHT = 64;

/** Porträt-Größe der Menü-Avatare in CSS-Pixeln. */
export const PREVIEW_SIZE = { width: 96, height: 76 } as const;

export type MotionState = 'IDLE' | 'WALK' | 'WINDUP' | 'ATTACK' | 'KNOCKBACK' | 'REVIVING' | 'DEAD';

/** Verformung und Lage einer Einheit im aktuellen Frame. */
export interface UnitMotion {
  state: MotionState;
  offsetX: number;
  rotation: number;
  bob: number;
  alpha: number;
  scaleX: number;
  scaleY: number;
  /** Aufleuchten beim Ausholen, 0 bis 1. */
  glow: number;
  /** Voller Rückwärtssalto: Drehung um die Körpermitte statt um die Füße. */
  somersault: boolean;
}

/** Alles, was der Renderer für Figur, Schatten und Overlays einer Einheit braucht. */
export interface UnitFrame {
  motion: UnitMotion;
  /** Bodenlinie der Einheit (mit Tiefenversatz). */
  groundY: number;
  /** Höhe über dem Boden: Wurfparabel plus Schweben. */
  liftY: number;
  /** Gezeichnete Höhe inklusive Elite-Vergrößerung. */
  height: number;
  /** Elite-Vergrößerung. */
  size: number;
  frozen: boolean;
}

export function isDogKind(kind: UnitKind): kind is DogId {
  return (DOG_ORDER as ReadonlyArray<string>).includes(kind);
}

/** Entwicklungsstufe einer Hunde-Einheit aus ihrer Kampf-Definition. */
export function unitForm(unit: Unit): DogForm {
  if (unit.def.trueForm) return 'true';
  return unit.def.evolved ? 'evolved' : 'normal';
}

/**
 * Vier Animationsphasen:
 * WALK – Squash & Stretch im Schritttakt (Beine, Ohren und Schwanz bewegt der Körper selbst),
 * WINDUP – zurücklehnen, ducken und aufleuchten, ATTACK – nach vorn schnellen und strecken,
 * KNOCKBACK – Rückwärtssalto entlang der Wurfparabel.
 */
export function unitMotion(unit: Unit, frozen: boolean): UnitMotion {
  const motion: UnitMotion = {
    state: 'IDLE',
    offsetX: 0,
    rotation: 0,
    bob: 0,
    alpha: 1,
    scaleX: 1,
    scaleY: 1,
    glow: 0,
    somersault: false,
  };
  if (unit.state === 'walk' && !frozen) {
    const stride = unit.animTime * (unit.def.speed > 100 ? 18 : 10);
    // Beim Aufsetzen gestaucht, in der Luft gestreckt
    const squash = Math.cos(stride * 2) * 0.06;
    motion.state = 'WALK';
    motion.bob = Math.abs(Math.sin(stride)) * 3;
    motion.rotation = Math.sin(stride) * 0.045;
    motion.scaleY = 1 - squash;
    motion.scaleX = 1 + squash * 0.8;
  } else if (unit.state === 'attack') {
    const windup = unit.def.attackWindup;
    if (unit.stateTime < windup) {
      const k = unit.stateTime / windup;
      motion.state = 'WINDUP';
      motion.offsetX = -10 * k;
      motion.rotation = -0.24 * k;
      motion.scaleY = 1 - 0.08 * k;
      motion.scaleX = 1 + 0.07 * k;
      motion.glow = k;
    } else {
      const k = Math.max(0, 1 - (unit.stateTime - windup) / 0.18);
      motion.state = 'ATTACK';
      motion.offsetX = 16 * k;
      motion.rotation = 0.2 * k;
      motion.scaleX = 1 + 0.14 * k;
      motion.scaleY = 1 - 0.06 * k;
    }
  } else if (unit.state === 'knockback') {
    const t = Math.min(1, unit.stateTime / unit.kbDuration);
    const stretch = Math.sin(t * Math.PI) * 0.08;
    motion.state = 'KNOCKBACK';
    if (unit.kbHeight >= 30) {
      motion.rotation = -t * Math.PI * 2;
      motion.somersault = true;
    } else {
      motion.rotation = -Math.sin(t * Math.PI) * 0.5;
    }
    motion.scaleY = 1 + stretch;
    motion.scaleX = 1 - stretch;
  } else if (unit.state === 'reviving') {
    // Eingewickelt am Boden, bis die Einheit wieder aufsteht.
    motion.state = 'REVIVING';
    motion.rotation = -1.4;
  } else if (unit.state === 'dead') {
    motion.state = 'DEAD';
    motion.alpha = Math.max(0, 1 - unit.stateTime / DEATH_FADE_DURATION);
    motion.rotation = -1.4;
  }
  return motion;
}

/** Lage und Bewegung einer Einheit im aktuellen Frame. */
export function unitFrame(unit: Unit): UnitFrame {
  const frozen = unit.freezeTimer > 0 && unit.hp > 0;
  // Elite-Gegner werden größer gezeichnet; die Kampflogik bleibt davon unberührt.
  const size = unit.elite ? ELITE.drawScale : 1;
  // Fliegende Einheiten schweben mit leichtem Auf und Ab über dem Boden.
  const hover = unit.def.hoverHeight ? unit.def.hoverHeight + Math.sin(unit.animTime * 4) * 4 : 0;
  return {
    motion: unitMotion(unit, frozen),
    groundY: WORLD.groundY + 8 + unit.depth,
    liftY: unit.y + hover,
    height: SPRITE_HEIGHT[unit.kind] * size,
    size,
    frozen,
  };
}

/**
 * Setzt Position, Blickrichtung, Bewegungszustand, Leuchten und Filter (Treffer-Blitz, Frost) einer Einheit
 * und zeichnet in diesem Koordinatensystem; der Ursprung liegt danach zwischen den Pfoten.
 */
export function withUnitTransform(ctx: Ctx, unit: Unit, frame: UnitFrame, timestamp: number, draw: () => void): void {
  const { motion, size, height } = frame;
  const facing = unit.side === 'dog' ? 1 : -1;
  ctx.save();
  ctx.globalAlpha = motion.alpha;
  ctx.translate(unit.x, frame.groundY - frame.liftY - motion.bob);
  ctx.scale(facing, 1);
  ctx.translate(motion.offsetX, 0);
  if (motion.somersault) {
    // Salto um die Körpermitte statt um die Füße
    ctx.translate(0, -height / 2);
    ctx.rotate(motion.rotation);
    ctx.translate(0, height / 2);
  } else {
    ctx.rotate(motion.rotation);
  }
  ctx.scale(motion.scaleX * size, motion.scaleY * size);
  if (motion.glow > 0.15) {
    ctx.shadowColor = unit.side === 'dog' ? `rgba(255,236,153,${motion.glow})` : `rgba(255,120,120,${motion.glow})`;
    ctx.shadowBlur = 18 * motion.glow;
  } else if (unit.elite && unit.hp > 0) {
    // Goldener Schimmer um Elite-Einheiten
    ctx.shadowColor = `rgba(255,212,59,${0.6 + Math.sin(timestamp * 5) * 0.3})`;
    ctx.shadowBlur = 16;
  }
  const filters: string[] = [];
  if (unit.hurtFlash > 0)
    filters.push(unit.def.traits.includes('ARMORED') ? 'grayscale(0.7) brightness(2.6)' : 'brightness(2.2)');
  if (frame.frozen) filters.push('saturate(0.5) hue-rotate(-20deg)');
  if (filters.length > 0) ctx.filter = filters.join(' ');
  draw();
  ctx.restore();
}

/** Zeichnet einen Hund nach Profil am Ursprung (Blick nach rechts, Pfoten auf y = 0). */
function drawFigure(ctx: Ctx, profile: DogVisualProfile, time: number, moving: boolean): void {
  const look = lookOf(profile);
  const pose: SpritePose = { time, moving, look };
  // Ganze Pixel wie die Sprite-Höhen, damit Aura und Flügel exakt sitzen.
  const height = Math.round(profile.scale * BASE_HEIGHT);
  const cosmic = look.layers.has('cosmic_halo');
  ctx.lineJoin = 'round';
  // 1. Aura hinter allem
  if (profile.auraColor) {
    if (cosmic) drawCosmicAura(ctx, height, time, profile.auraColor);
    else drawEvolvedAura(ctx, height, time, profile.auraColor);
  }
  // 2. Flügel hinter dem Körper
  if (look.layers.has('angel_wings')) drawWings(ctx, height, pose, profile.auraColor ?? '#ffe066');
  // 3. Körper mit Beinen, Ohren, Schwanz und Zubehör-Ebenen
  if (profile.isCrazed) drawCrazedFigure(ctx, profile.bodyShape, height, pose, profile.eyeColor);
  else drawDogBody(ctx, profile.bodyShape, pose);
  // 4. Heiligenschein und Partikel vor dem Körper
  if (cosmic) {
    drawHalo(ctx, height, time);
    if (profile.auraColor) drawOrbitStars(ctx, height, time, profile.auraColor);
  } else if (profile.auraColor) {
    drawGoldParticles(ctx, height, time);
  }
}

export const DogRenderer = {
  /** Aussehens-Profil einer Hunde-Einheit (Rasse und Entwicklungsstufe). */
  profileFor(unit: Unit & { kind: DogId }): DogVisualProfile {
    return dogVisual(unit.kind, unitForm(unit));
  },

  /**
   * Hund im Kampf: Position, Bewegungszustand, Filter und Figur. overlay zeichnet im selben Koordinatensystem
   * darüber (z. B. Statussymbole am Kopf).
   */
  render(
    ctx: Ctx,
    unit: Unit & { kind: DogId },
    timestamp: number,
    frame = unitFrame(unit),
    overlay?: () => void,
  ): void {
    const profile = DogRenderer.profileFor(unit);
    withUnitTransform(ctx, unit, frame, timestamp, () => {
      drawFigure(ctx, profile, unit.animTime, frame.motion.state === 'WALK');
      overlay?.();
    });
  },

  /** Hund nach Profil am Ursprung, z. B. für eigene Vorschauen. */
  drawFigure,

  /**
   * Menü-Avatar (Zwinger, Deck-Builder, Gacha): derselbe Hund wie im Kampf, im Stand und so verkleinert,
   * dass er samt Flügeln der True Form in das Porträt passt. ctx ist bereits auf CSS-Pixel skaliert.
   */
  renderPreview(
    ctx: Ctx,
    id: DogId,
    form: DogForm,
    timestamp: number,
    box: { width: number; height: number } = PREVIEW_SIZE,
  ): void {
    const profile = dogVisual(id, form);
    const room = form === 'true' ? 0.82 : 1;
    const fit = Math.min(1, (box.height - 12) / (profile.scale * BASE_HEIGHT)) * room;
    ctx.save();
    ctx.translate(box.width / 2 - 4, box.height - 6);
    ctx.scale(fit, fit);
    drawFigure(ctx, profile, timestamp, false);
    ctx.restore();
  },
};
