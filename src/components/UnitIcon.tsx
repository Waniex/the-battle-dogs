import { useEffect, useRef } from 'react';
import { SPRITE_HEIGHT, drawSprite } from '../game/sprites';
import type { DogForm, UnitKind } from '../game/types';

interface UnitIconProps {
  kind: UnitKind;
  /** Form eines Hundes: normal, Evolution oder True Form. Gegner haben nur die Normalform. */
  form?: DogForm;
  className?: string;
}

const SIZE = { width: 96, height: 76 };

/** Kleines Canvas-Porträt einer Einheit, gezeichnet mit denselben Sprites wie im Kampf. */
export function UnitIcon({ kind, form = 'normal', className }: UnitIconProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = SIZE.width * dpr;
    canvas.height = SIZE.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, SIZE.width, SIZE.height);
    ctx.save();
    ctx.translate(SIZE.width / 2 - 4, SIZE.height - 6);
    // Große Figuren werden verkleinert, damit sie ins Porträt passen; die Flügel der True Form brauchen etwas mehr Platz.
    const room = form === 'true' ? 0.82 : 1;
    const fit = Math.min(1, (SIZE.height - 12) / SPRITE_HEIGHT[kind]) * room;
    ctx.scale(fit, fit);
    drawSprite(ctx, kind, { time: 0.4, moving: false, evolved: form !== 'normal', trueForm: form === 'true' });
    ctx.restore();
  }, [kind, form]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
