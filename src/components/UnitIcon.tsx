import { useEffect, useRef } from 'react';
import { DogRenderer, PREVIEW_SIZE, isDogKind } from '../engine/DogRenderer';
import { SPRITE_HEIGHT, drawSprite } from '../game/sprites';
import type { DogForm, UnitKind } from '../game/types';

interface UnitIconProps {
  kind: UnitKind;
  /** Form eines Hundes: normal, Evolution oder True Form. Gegner haben nur die Normalform. */
  form?: DogForm;
  className?: string;
}

/** Standbild-Zeitpunkt der Porträts: Ohren und Schwanz in natürlicher Haltung. */
const PREVIEW_TIME = 0.4;

/**
 * Kleines Canvas-Porträt einer Einheit. Hunde kommen aus dem DogRenderer und sehen damit genau so aus
 * wie im Kampf, Gegner aus denselben Sprites wie in der Schlacht.
 */
export function UnitIcon({ kind, form = 'normal', className }: UnitIconProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const { width, height } = PREVIEW_SIZE;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (isDogKind(kind)) {
      DogRenderer.renderPreview(ctx, kind, form, PREVIEW_TIME);
      return;
    }
    ctx.save();
    ctx.translate(width / 2 - 4, height - 6);
    // Große Gegner werden verkleinert, damit sie ins Porträt passen.
    const fit = Math.min(1, (height - 12) / SPRITE_HEIGHT[kind]);
    ctx.scale(fit, fit);
    drawSprite(ctx, kind, { time: PREVIEW_TIME, moving: false });
    ctx.restore();
  }, [kind, form]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
