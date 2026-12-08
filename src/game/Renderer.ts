import { TRAIT_INFO } from './combat';
import { ELITE, WORLD } from './config';
import { DEATH_FADE_DURATION, GameEngine } from './GameEngine';
import { SPRITE_HEIGHT, drawSprite } from './sprites';
import { STAGES, type StageTheme } from '../data/stages';
import type { AttachmentId, Base, Effect, GameEvent, MortarShell, Shockwave, Unit } from './types';

const OUTLINE = '#2b2118';

/** Farben einer Hundehütte; die Rivalen-Hütte in der Arena ist gespiegelt und anders gestrichen. */
interface HouseColors {
  walls: string;
  planks: string;
  roof: string;
  flag: string;
  mirrored: boolean;
}

const OWN_HOUSE: HouseColors = { walls: '#e8a55a', planks: '#c98538', roof: '#e03131', flag: '#339af0', mirrored: false };
const RIVAL_HOUSE: HouseColors = { walls: '#9c88d6', planks: '#7b68b8', roof: '#495057', flag: '#f03e3e', mirrored: true };
/** So weit ragen die Hintergrund-Ebenen über den Rand, damit beim Wackeln keine Lücken entstehen. */
const BLEED = 40;

/** Feste Risslinien (lokale Koordinaten der Basis), von oben nach unten aufgedeckt, je tiefer die HP fallen. */
const CRACKS: ReadonlyArray<ReadonlyArray<[number, number]>> = [
  [
    [-30, -70],
    [-22, -58],
    [-27, -46],
    [-16, -34],
  ],
  [
    [24, -76],
    [16, -64],
    [22, -54],
    [12, -40],
    [18, -28],
  ],
  [
    [-8, -82],
    [-2, -70],
    [-10, -62],
  ],
  [
    [34, -40],
    [26, -30],
    [32, -18],
    [24, -8],
  ],
  [
    [-36, -26],
    [-28, -18],
    [-34, -8],
  ],
];

/**
 * Zeichnet den aktuellen Engine-Zustand auf das Canvas. Enthält keine Spiellogik:
 * Alle Animationen leiten sich aus dem Zustand der Einheiten und der Zeit ab,
 * Bildschirmwackeln entsteht aus den Ereignissen, die die UI über onEvent() weiterreicht.
 */
export class Renderer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly scale: number;
  private time = 0;
  private theme: StageTheme = STAGES[0].theme;
  /** Bildschirmwackeln: Stärke in Pixeln und Restdauer in Sekunden. */
  private shakeStrength = 0;
  private shakeTime = 0;
  private shakeDuration = 1;

  constructor(ctx: CanvasRenderingContext2D, scale: number) {
    this.ctx = ctx;
    this.scale = scale;
  }

  /** Reagiert auf Engine-Ereignisse, die rein optische Folgen haben (Bildschirmwackeln). */
  onEvent(event: GameEvent): void {
    switch (event.type) {
      case 'tower':
        this.shake(event.attachment === 'mortar' ? 4 : 8, 0.4);
        break;
      case 'mortarImpact':
        this.shake(10, 0.35);
        break;
      case 'boss':
        this.shake(11, 0.55);
        break;
      case 'baseDestroyed':
        this.shake(16, 1);
        break;
    }
  }

  private shake(strength: number, duration: number): void {
    // Ein stärkeres Wackeln ersetzt ein schwächeres, ein schwächeres verlängert nichts.
    if (strength * duration < this.shakeStrength * this.shakeTime) return;
    this.shakeStrength = strength;
    this.shakeTime = duration;
    this.shakeDuration = duration;
  }

  render(engine: GameEngine, frameSeconds: number): void {
    if (!engine.paused) this.time += frameSeconds;
    this.shakeTime = Math.max(0, this.shakeTime - frameSeconds);
    this.theme = engine.setup.stage.theme;
    const ctx = this.ctx;
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    ctx.clearRect(0, 0, WORLD.width, WORLD.height);

    const fade = this.shakeTime > 0 ? this.shakeTime / this.shakeDuration : 0;
    const amplitude = this.shakeStrength * fade * fade;
    const camX = Math.sin(this.time * 71) * amplitude;
    const camY = Math.cos(this.time * 53) * amplitude * 0.6;

    this.drawBackground(camX, camY);

    ctx.save();
    ctx.translate(camX, camY);
    this.drawMeadow();
    this.drawDogHouse(
      engine.dogBase,
      engine.setup.attachment.id,
      Math.min(1, engine.towerCharge / engine.towerChargeSeconds),
    );
    if (engine.enemyBase.invincible) this.drawScratchTree(engine.enemyBase);
    // Arena: Gegenüber steht die Hütte eines anderen Rudels, gespiegelt und in Rivalen-Farben.
    else if (engine.mode === 'ARENA') this.drawDogHouse(engine.enemyBase, null, 0, RIVAL_HOUSE);
    else this.drawVacuumFortress(engine.enemyBase);

    const sorted = [...engine.units].sort((a, b) => a.depth - b.depth);
    for (const unit of sorted) this.drawUnit(unit);
    for (const wave of engine.shockwaves) this.drawShockwave(wave);
    for (const shell of engine.mortarShells) this.drawMortarShell(shell);
    for (const effect of engine.effects) this.drawEffect(effect);
    ctx.restore();

    // Anzeigen und Banner wackeln nicht mit.
    for (const effect of engine.effects) if (effect.kind === 'banner') this.drawBanner(effect);
    this.drawBaseHpBar(engine.dogBase, 'Hundehütte', '#51cf66');
    if (engine.enemyBase.invincible) this.drawScoreBoard(engine.enemyBase, engine.setup.stage.enemyBaseName, engine.score);
    else this.drawBaseHpBar(engine.enemyBase, engine.setup.stage.enemyBaseName, '#ff6b6b');
  }

  // ---------------------------------------------------------------- Hintergrund (Parallaxe)

  /**
   * Mehrschichtiger Hintergrund. Jede Ebene folgt dem Bildschirmwackeln nur anteilig
   * (Himmel gar nicht, Zaun fast ganz), Wolken ziehen unterschiedlich schnell: So entsteht Tiefe.
   */
  private drawBackground(camX: number, camY: number): void {
    const ctx = this.ctx;
    const { width, groundY } = WORLD;

    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, this.theme.skyTop);
    sky.addColorStop(1, this.theme.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, groundY + 20);

    const time = this.theme.time;
    this.layer(camX, camY, 0.05, () => {
      if (time === 'night') this.drawNightSky();
      else this.drawSun(time === 'evening');
    });

    // Ferne Wolken: klein, blass, langsam (nachts nur als dunkle Schleier)
    this.layer(camX, camY, 0.1, () => {
      this.drawClouds(
        [
          [60, 40, 0.6],
          [340, 30, 0.5],
          [700, 46, 0.65],
          [1000, 26, 0.55],
        ],
        3,
        time === 'night' ? 'rgba(73,80,140,0.35)' : time === 'evening' ? 'rgba(255,214,165,0.55)' : 'rgba(255,255,255,0.55)',
      );
    });

    // Silhouette im Mittelgrund: Baumreihe, Stadt, Baustelle mit Kränen oder Neon-Stadt
    this.layer(camX, camY, 0.25, () => {
      switch (this.theme.skyline) {
        case 'trees':
          this.drawTreeLine();
          break;
        case 'construction':
          this.drawCranes();
          this.drawCitySkyline('rgba(255,236,153,0.55)');
          break;
        case 'neon':
          this.drawCitySkyline('neon');
          break;
        default:
          this.drawCitySkyline('rgba(255,236,153,0.55)');
      }
    });

    // Hügel
    this.layer(camX, camY, 0.4, () => {
      ctx.fillStyle = this.theme.hills;
      ctx.beginPath();
      ctx.moveTo(-BLEED, groundY);
      for (let x = -BLEED; x <= width + BLEED; x += 20) {
        ctx.lineTo(x, groundY - 46 - Math.sin(x * 0.006) * 28 - Math.sin(x * 0.017) * 10);
      }
      ctx.lineTo(width + BLEED, groundY);
      ctx.closePath();
      ctx.fill();
    });

    // Nahe Wolken: größer, deckender, schneller
    this.layer(camX, camY, 0.5, () => {
      this.drawClouds(
        [
          [120, 70, 1],
          [520, 105, 0.8],
          [860, 60, 1.1],
        ],
        9,
        time === 'night' ? 'rgba(92,98,160,0.45)' : time === 'evening' ? 'rgba(255,224,190,0.9)' : 'rgba(255,255,255,0.92)',
      );
    });

    // Gartenzaun
    this.layer(camX, camY, 0.75, () => {
      ctx.fillStyle = time === 'night' ? '#6c6aa0' : time === 'evening' ? '#ffe8cc' : '#fff9db';
      ctx.strokeStyle = time === 'night' ? '#3b3a63' : '#d9c7a3';
      ctx.lineWidth = 1.5;
      for (let x = 6 - BLEED; x < width + BLEED; x += 26) {
        ctx.beginPath();
        ctx.moveTo(x, groundY);
        ctx.lineTo(x, groundY - 34);
        ctx.lineTo(x + 8, groundY - 42);
        ctx.lineTo(x + 16, groundY - 34);
        ctx.lineTo(x + 16, groundY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillRect(-BLEED, groundY - 24, width + BLEED * 2, 5);
    });
  }

  /** Führt eine Zeichenfunktion mit anteiliger Kamera-Verschiebung aus. */
  private layer(camX: number, camY: number, factor: number, draw: () => void): void {
    this.ctx.save();
    this.ctx.translate(camX * factor, camY * factor);
    draw();
    this.ctx.restore();
  }

  private drawClouds(clouds: ReadonlyArray<[number, number, number]>, speed: number, color: string): void {
    const ctx = this.ctx;
    const span = WORLD.width + 260;
    ctx.fillStyle = color;
    for (const [baseX, y, size] of clouds) {
      const x = ((baseX + this.time * speed * size) % span) - 130;
      ctx.beginPath();
      ctx.arc(x, y, 20 * size, 0, Math.PI * 2);
      ctx.arc(x + 24 * size, y - 8 * size, 26 * size, 0, Math.PI * 2);
      ctx.arc(x + 52 * size, y, 20 * size, 0, Math.PI * 2);
      ctx.arc(x + 26 * size, y + 6 * size, 18 * size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** Sonne oben rechts; am Abend groß, orange und tief über dem Horizont. */
  private drawSun(evening: boolean): void {
    const ctx = this.ctx;
    const x = evening ? 900 : 980;
    const y = evening ? WORLD.groundY - 120 : 70;
    const radius = evening ? 48 : 34;
    ctx.beginPath();
    ctx.arc(x, y, radius + 12, 0, Math.PI * 2);
    ctx.fillStyle = evening ? 'rgba(255,146,43,0.3)' : 'rgba(255,224,102,0.25)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = evening ? '#ff922b' : '#ffe066';
    ctx.fill();
  }

  /** Nachthimmel: funkelnde Sterne und eine Mondsichel. */
  private drawNightSky(): void {
    const ctx = this.ctx;
    for (let i = 0; i < 46; i++) {
      const x = (i * 211) % WORLD.width;
      const y = 12 + ((i * 97) % 190);
      const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(this.time * 1.7 + i * 1.3));
      ctx.fillStyle = `rgba(255,255,255,${twinkle})`;
      ctx.fillRect(x, y, i % 5 === 0 ? 2.5 : 1.5, i % 5 === 0 ? 2.5 : 1.5);
    }
    ctx.beginPath();
    ctx.arc(960, 72, 42, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,243,191,0.18)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(960, 72, 30, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3bf';
    ctx.fill();
    // Sichel: ein Kreis in Himmelsfarbe deckt den Mond teilweise ab
    ctx.beginPath();
    ctx.arc(974, 64, 26, 0, Math.PI * 2);
    ctx.fillStyle = this.theme.skyTop;
    ctx.fill();
  }

  /** Baukräne hinter der Stadt: Mast, Ausleger mit Gegengewicht und pendelnder Last. */
  private drawCranes(): void {
    const ctx = this.ctx;
    const base = WORLD.groundY - 40;
    ctx.save();
    ctx.strokeStyle = 'rgba(52,58,64,0.55)';
    ctx.fillStyle = 'rgba(52,58,64,0.55)';
    ctx.lineWidth = 3;
    for (const [x, height, reach] of [
      [230, 190, 150],
      [760, 170, -130],
    ] as const) {
      const top = base - height;
      ctx.beginPath();
      ctx.moveTo(x, base + 10);
      ctx.lineTo(x, top);
      ctx.moveTo(x - reach * 0.3, top + 6);
      ctx.lineTo(x + reach, top + 6);
      ctx.stroke();
      // Gitter im Mast
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let y = base; y > top; y -= 16) {
        ctx.moveTo(x - 5, y);
        ctx.lineTo(x + 5, y - 16);
      }
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.fillRect(x - reach * 0.3 - Math.sign(reach) * 4, top + 4, 14 * Math.sign(reach), 14);
      // Pendelnde Last am Seil
      const swing = Math.sin(this.time * 0.9 + x) * 6;
      const hookX = x + reach * 0.75;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(hookX, top + 6);
      ctx.lineTo(hookX + swing, top + 60);
      ctx.stroke();
      ctx.fillRect(hookX + swing - 10, top + 60, 20, 10);
      ctx.lineWidth = 3;
    }
    ctx.restore();
  }

  /**
   * Stadt-Silhouette mit Dächern, Antennen und vereinzelt erleuchteten Fenstern.
   * `windows` ist die Fensterfarbe oder 'neon' für bunte, flackernde Leuchtreklame.
   */
  private drawCitySkyline(windows: string): void {
    const ctx = this.ctx;
    const base = WORLD.groundY - 40;
    ctx.fillStyle = this.theme.hills;
    ctx.globalAlpha = 0.85;
    const list: Array<[number, number, number]> = [];
    for (let x = -BLEED, i = 0; x < WORLD.width + BLEED; i++) {
      const w = 34 + ((i * 37) % 30);
      const h = 50 + ((i * 53) % 80);
      list.push([x, w, h]);
      x += w + 6 + ((i * 11) % 14);
    }
    for (const [x, w, h] of list) {
      ctx.fillRect(x, base - h, w, h + 10);
      if (h > 100) ctx.fillRect(x + w / 2 - 1.5, base - h - 14, 3, 14);
    }
    ctx.globalAlpha = 1;
    const neon = windows === 'neon';
    // Dunst über der Stadt, damit sie hinter den Hügeln zurücktritt (nachts dunkler)
    ctx.fillStyle = neon ? 'rgba(11,10,42,0.35)' : 'rgba(255,255,255,0.28)';
    for (const [x, w, h] of list) ctx.fillRect(x, base - h, w, h + 10);
    const neonColors = ['#f783ac', '#66d9e8', '#da77f2', '#ffe066'];
    list.forEach(([x, w, h], index) => {
      for (let row = 0; row < Math.floor(h / 16); row++) {
        for (let col = 0; col < Math.floor(w / 11); col++) {
          if ((index * 7 + row * 3 + col * 5) % (neon ? 5 : 9) !== 0) continue;
          ctx.fillStyle = neon ? neonColors[(index + row + col) % neonColors.length] : windows;
          ctx.fillRect(x + 4 + col * 11, base - h + 6 + row * 16, 5, 7);
        }
      }
      // Neon-Leuchtreklame auf jedem dritten Dach, flackert gelegentlich
      if (neon && index % 3 === 0 && w > 40) {
        const flicker = Math.sin(this.time * 9 + index) > -0.85 ? 1 : 0.25;
        ctx.save();
        ctx.globalAlpha = flicker;
        ctx.shadowColor = neonColors[index % neonColors.length];
        ctx.shadowBlur = 12;
        ctx.strokeStyle = neonColors[index % neonColors.length];
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x + 6, base - h - 12, w - 12, 9);
        ctx.restore();
      }
    });
  }

  /** Blasse Baumreihe mit runden Kronen und Stämmen. */
  private drawTreeLine(): void {
    const ctx = this.ctx;
    const base = WORLD.groundY - 40;
    for (let x = -BLEED, i = 0; x < WORLD.width + BLEED; i++) {
      const radius = 20 + ((i * 29) % 16);
      const trunk = 14 + ((i * 13) % 12);
      ctx.fillStyle = 'rgba(120,90,60,0.45)';
      ctx.fillRect(x - 3, base - trunk, 6, trunk + 10);
      ctx.beginPath();
      ctx.arc(x, base - trunk - radius * 0.7, radius, 0, Math.PI * 2);
      ctx.arc(x - radius * 0.6, base - trunk - radius * 0.3, radius * 0.7, 0, Math.PI * 2);
      ctx.arc(x + radius * 0.6, base - trunk - radius * 0.3, radius * 0.7, 0, Math.PI * 2);
      ctx.fillStyle = this.theme.hills;
      ctx.fill();
      ctx.fillStyle = 'rgba(0,40,20,0.18)';
      ctx.fill();
      x += radius * 1.7 + ((i * 17) % 20);
    }
  }

  /** Wiese mit Grasstreifen, Erdboden und einer Spur aus Pfotenabdrücken (wackelt voll mit). */
  private drawMeadow(): void {
    const ctx = this.ctx;
    const { width, height, groundY } = WORLD;
    ctx.fillStyle = this.theme.grass;
    ctx.fillRect(-BLEED, groundY - 10, width + BLEED * 2, 22);
    // Grashalme
    ctx.strokeStyle = 'rgba(0,60,0,0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = -BLEED + 4; x < width + BLEED; x += 13) {
      const sway = Math.sin(this.time * 2 + x * 0.05) * 1.5;
      ctx.moveTo(x, groundY + 2);
      ctx.lineTo(x + sway - 2, groundY - 6 - (x % 5));
    }
    ctx.stroke();

    ctx.fillStyle = this.theme.dirt;
    ctx.fillRect(-BLEED, groundY + 12, width + BLEED * 2, height - groundY - 12 + BLEED);
    ctx.fillStyle = this.theme.dirtSpots;
    for (let x = 30; x < width; x += 95) {
      ctx.beginPath();
      ctx.ellipse(x + ((x * 7) % 40), groundY + 40 + ((x * 3) % 30), 14, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Pfotenspur quer über die Lane
    ctx.globalAlpha = 0.45;
    for (let i = 0, x = 60; x < width - 40; i++, x += 46) {
      const y = groundY + 34 + Math.sin(i * 0.9) * 8 + (i % 2 === 0 ? -6 : 6);
      this.drawPawPrint(x, y, i % 2 === 0 ? -0.2 : 0.2);
    }
    ctx.globalAlpha = 1;

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-BLEED, groundY + 12);
    ctx.lineTo(width + BLEED, groundY + 12);
    ctx.stroke();
  }

  private drawPawPrint(x: number, y: number, angle: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + Math.PI / 2);
    ctx.fillStyle = this.theme.dirtSpots;
    ctx.beginPath();
    ctx.ellipse(0, 2, 5, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const [tx, ty] of [
      [-5, -4],
      [-2, -7],
      [2, -7],
      [5, -4],
    ]) {
      ctx.beginPath();
      ctx.ellipse(tx, ty, 1.8, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- Basen

  /** Wackeln bei Treffern; unter 50 % HP fällt es deutlich heftiger aus. */
  private shakeOffset(base: Base): number {
    if (base.shake <= 0) return 0;
    const damaged = !base.invincible && base.hp / base.maxHp < 0.5 ? 1.9 : 1;
    return Math.sin(base.shake * 90) * 4 * damaged * (base.shake / 0.2);
  }

  /** Risse und aufsteigender Rauch, sobald eine Basis unter 50 % HP fällt. */
  private drawBaseDamage(base: Base, top: number, sign: number): void {
    if (base.invincible) return;
    const ratio = base.hp / base.maxHp;
    if (ratio >= 0.5) return;
    const ctx = this.ctx;
    const count = base.hp <= 0 ? CRACKS.length : ratio < 0.25 ? 4 : 2;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      ctx.beginPath();
      CRACKS[i].forEach(([cx, cy], index) => {
        if (index === 0) ctx.moveTo(cx * sign, cy);
        else ctx.lineTo(cx * sign, cy);
      });
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(43,33,24,0.9)';
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.stroke();
    }
    ctx.restore();
    const puffs = base.hp <= 0 ? 7 : ratio < 0.25 ? 5 : 3;
    this.drawSmoke(sign * 8, top, puffs, base.hp <= 0 ? 1.4 : 1);
  }

  /** Bogenförmige Wellenfront: hellblau für die Bell-Kanone, rot für den Boss; Wasser als Gischtwand. */
  private drawShockwave(wave: Shockwave): void {
    if (wave.style === 'water') {
      this.drawWaterWave(wave);
      return;
    }
    const ctx = this.ctx;
    const direction = wave.side === 'dog' ? 1 : -1;
    const color = wave.style === 'sound' ? '116,192,252' : '255,107,107';
    const centerY = WORLD.groundY - 60;
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const x = wave.x - direction * i * 26;
      const radius = 80 - i * 6;
      ctx.beginPath();
      if (direction === 1) ctx.arc(x - radius, centerY, radius, -0.9, 0.9);
      else ctx.arc(x + radius, centerY, radius, Math.PI - 0.9, Math.PI + 0.9);
      ctx.lineWidth = 9 - i * 1.5;
      ctx.strokeStyle = `rgba(${color},${0.9 - i * 0.2})`;
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = `rgba(255,255,255,${0.8 - i * 0.2})`;
      ctx.stroke();
    }
    // Aufgewirbelter Staub an der Wellenfront
    ctx.fillStyle = `rgba(${color},0.35)`;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(wave.x - direction * (10 + i * 18), WORLD.groundY + 6, 14 - i * 3, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Wasserwand des Hydranten: eisblaue Gischt mit Frostfunken, darunter eine nasse Spur. */
  private drawWaterWave(wave: Shockwave): void {
    const ctx = this.ctx;
    const top = WORLD.groundY - 120;
    const bottom = WORLD.groundY + 8;
    ctx.save();
    const trail = ctx.createLinearGradient(wave.x - 140, 0, wave.x, 0);
    trail.addColorStop(0, 'rgba(165,216,255,0)');
    trail.addColorStop(1, 'rgba(165,216,255,0.45)');
    ctx.fillStyle = trail;
    ctx.fillRect(wave.x - 140, top + 40, 140, bottom - top - 40);
    // Gischtkamm aus Tropfenkreisen
    for (let i = 0; i < 9; i++) {
      const y = top + i * ((bottom - top) / 8);
      const bulge = Math.sin(this.time * 14 + i * 1.3) * 6;
      ctx.beginPath();
      ctx.arc(wave.x + bulge - Math.abs(i - 4) * 5, y, 13 - Math.abs(i - 4), 0, Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? '#74c0fc' : '#a5d8ff';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#1c7ed6';
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 6; i++) {
      const fx = wave.x - 20 - ((this.time * 120 + i * 37) % 110);
      const fy = top + 20 + ((i * 53) % (bottom - top - 30));
      ctx.beginPath();
      ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Knochen des Mörsers auf seiner Flugbahn, mit Schatten am Boden. */
  private drawMortarShell(shell: MortarShell): void {
    const ctx = this.ctx;
    const t = Math.min(1, shell.age / shell.flight);
    const x = shell.fromX + (shell.toX - shell.fromX) * t;
    const startY = WORLD.groundY - 130;
    const endY = WORLD.groundY - 20;
    const y = startY + (endY - startY) * t - Math.sin(t * Math.PI) * 170;
    ctx.save();
    ctx.globalAlpha = 0.25 + t * 0.35;
    ctx.beginPath();
    ctx.ellipse(shell.toX, WORLD.groundY + 6, 10 + t * 18, 4 + t * 3, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#2b2118';
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * 12);
    this.drawBoneShape(16, '#fff9db');
    ctx.restore();
  }

  /** Comic-Knochen um den Ursprung, length = Gesamtlänge. */
  private drawBoneShape(length: number, fill: string): void {
    const ctx = this.ctx;
    const half = length / 2;
    ctx.fillStyle = fill;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    for (const [cx, cy] of [
      [-half, -3.5],
      [-half, 3.5],
      [half, -3.5],
      [half, 3.5],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.rect(-half, -3, length, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-half - 1, -2.4, length + 2, 4.8);
  }

  /** Aufsatz auf dem Hüttendach; leuchtet und pulsiert, sobald er voll geladen ist. */
  private drawAttachment(id: AttachmentId, charge: number): void {
    const ctx = this.ctx;
    const ready = charge >= 1;
    const pulse = ready ? 1 + Math.sin(this.time * 8) * 0.06 : 1;
    ctx.save();
    ctx.translate(24, -112);
    ctx.rotate(-0.12);
    ctx.scale(pulse, pulse);
    if (ready) {
      ctx.beginPath();
      ctx.arc(22, 0, 26, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,212,59,${0.3 + Math.sin(this.time * 8) * 0.15})`;
      ctx.fill();
    }
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.5;
    switch (id) {
      case 'bell':
        this.drawBellHorn(charge, ready);
        break;
      case 'hydrant':
        this.drawHydrant(charge, ready);
        break;
      case 'catnip':
        this.drawCatapult(charge, ready);
        break;
      case 'mortar':
        this.drawMortarTube(charge, ready);
        break;
    }
    ctx.restore();
  }

  /** Füllt eine schon gezeichnete Form (aktueller Pfad) von links nach rechts mit dem Ladestand. */
  private fillCharge(charge: number, ready: boolean, x: number, y: number, width: number, height: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.clip();
    ctx.fillStyle = ready ? '#ffd43b' : '#74c0fc';
    ctx.fillRect(x, y, width * charge, height);
    ctx.restore();
  }

  private drawHydrant(charge: number, ready: boolean): void {
    const ctx = this.ctx;
    // Roter Hydrantenkörper mit Kappe
    ctx.beginPath();
    ctx.roundRect(-10, -12, 16, 22, 4);
    ctx.fillStyle = '#e03131';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-2, -12, 8, Math.PI, 0);
    ctx.fillStyle = '#c92a2a';
    ctx.fill();
    ctx.stroke();
    // Schlauchdüse nach vorn, füllt sich mit Wasser
    ctx.beginPath();
    ctx.moveTo(6, -4);
    ctx.lineTo(32, -8);
    ctx.lineTo(32, 6);
    ctx.lineTo(6, 4);
    ctx.closePath();
    ctx.fillStyle = '#dee2e6';
    ctx.fill();
    this.fillCharge(charge, ready, 6, -8, 26, 14);
    ctx.stroke();
    if (ready) {
      ctx.fillStyle = '#a5d8ff';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(36 + i * 5, -1 + Math.sin(this.time * 10 + i) * 3, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawCatapult(charge: number, ready: boolean): void {
    const ctx = this.ctx;
    // Holzgestell
    ctx.fillStyle = '#a0612b';
    ctx.beginPath();
    ctx.rect(-12, 2, 30, 7);
    ctx.fill();
    ctx.stroke();
    // Wurfarm: spannt sich mit dem Ladestand nach hinten
    const angle = -0.4 - charge * 0.9;
    ctx.save();
    ctx.translate(2, 2);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.rect(0, -3, 30, 6);
    ctx.fillStyle = '#c98538';
    ctx.fill();
    ctx.stroke();
    // Löffel mit Katzenminze-Säckchen
    ctx.beginPath();
    ctx.arc(32, -4, 7, 0, Math.PI);
    ctx.fillStyle = '#8c5a2b';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(32, -7, 6, 5, 0, 0, Math.PI * 2);
    ctx.fillStyle = ready ? '#a9e34b' : '#69db7c';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawMortarTube(charge: number, ready: boolean): void {
    const ctx = this.ctx;
    // Kurzes, steiles Rohr auf einem Sockel
    ctx.fillStyle = '#495057';
    ctx.beginPath();
    ctx.rect(-10, 2, 22, 9);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.rotate(-0.8);
    ctx.beginPath();
    ctx.rect(-6, -8, 30, 16);
    ctx.fillStyle = '#868e96';
    ctx.fill();
    this.fillCharge(charge, ready, -6, -8, 30, 16);
    ctx.stroke();
    ctx.beginPath();
    ctx.rect(22, -10, 6, 20);
    ctx.fillStyle = '#343a40';
    ctx.fill();
    ctx.stroke();
    if (ready) {
      ctx.translate(30, 0);
      ctx.rotate(Math.PI / 2);
      this.drawBoneShape(12, '#fff9db');
    }
    ctx.restore();
  }

  /** Bell-Kanone: Sockel und Trichter, der sich mit dem Ladestand füllt. */
  private drawBellHorn(charge: number, ready: boolean): void {
    const ctx = this.ctx;
    // Sockel
    ctx.fillStyle = '#495057';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.rect(-8, -7, 12, 14);
    ctx.fill();
    ctx.stroke();
    // Trichter, füllt sich mit dem Ladestand
    ctx.beginPath();
    ctx.moveTo(4, -6);
    ctx.lineTo(34, -18);
    ctx.lineTo(34, 18);
    ctx.lineTo(4, 6);
    ctx.closePath();
    ctx.fillStyle = '#dee2e6';
    ctx.fill();
    this.fillCharge(charge, ready, 4, -18, 30, 36);
    ctx.stroke();
  }

  private drawDogHouse(base: Base, attachment: AttachmentId | null, towerCharge: number, colors: HouseColors = OWN_HOUSE): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(base.x + this.shakeOffset(base), WORLD.groundY + 6);
    if (colors.mirrored) ctx.scale(-1, 1);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = OUTLINE;

    // Wände
    ctx.fillStyle = colors.walls;
    ctx.fillRect(-46, -84, 92, 84);
    ctx.strokeRect(-46, -84, 92, 84);
    ctx.strokeStyle = colors.planks;
    ctx.lineWidth = 1.5;
    for (let y = -64; y < 0; y += 20) {
      ctx.beginPath();
      ctx.moveTo(-44, y);
      ctx.lineTo(44, y);
      ctx.stroke();
    }
    // Dach
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-58, -80);
    ctx.lineTo(0, -134);
    ctx.lineTo(58, -80);
    ctx.closePath();
    ctx.fillStyle = colors.roof;
    ctx.fill();
    ctx.stroke();
    // Eingang
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.lineTo(-20, -34);
    ctx.arc(0, -34, 20, Math.PI, 0);
    ctx.lineTo(20, 0);
    ctx.closePath();
    ctx.fillStyle = '#3d2817';
    ctx.fill();
    ctx.stroke();
    // Knochen-Schild
    ctx.fillStyle = '#fff9db';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.rect(-12, -100, 24, 7);
    ctx.fill();
    ctx.stroke();
    for (const [cx, cy] of [
      [-13, -101],
      [-13, -92],
      [13, -101],
      [13, -92],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy - 0.5, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillRect(-12, -99, 24, 5);
    // Fahne
    const wave = Math.sin(this.time * 5) * 3;
    ctx.beginPath();
    ctx.moveTo(0, -134);
    ctx.lineTo(0, -168);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -168);
    ctx.quadraticCurveTo(14, -172 + wave, 28, -160);
    ctx.quadraticCurveTo(14, -154 - wave, 0, -152);
    ctx.closePath();
    ctx.fillStyle = colors.flag;
    ctx.fill();
    ctx.stroke();

    if (attachment) this.drawAttachment(attachment, towerCharge);
    this.drawBaseDamage(base, -120, 1);
    ctx.restore();
  }

  private drawVacuumFortress(base: Base): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(base.x + this.shakeOffset(base), WORLD.groundY + 6);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = OUTLINE;

    // Saugschlauch
    ctx.beginPath();
    ctx.moveTo(-20, -112);
    ctx.bezierCurveTo(-96, -150, -92, -46, -62, -12);
    ctx.lineWidth = 16;
    ctx.stroke();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#adb5bd';
    ctx.stroke();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    // Düse
    ctx.fillStyle = '#495057';
    ctx.beginPath();
    ctx.moveTo(-82, 0);
    ctx.lineTo(-74, -16);
    ctx.lineTo(-48, -16);
    ctx.lineTo(-42, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Räder
    for (const x of [-22, 30]) {
      ctx.beginPath();
      ctx.arc(x, -12, 14, 0, Math.PI * 2);
      ctx.fillStyle = '#343a40';
      ctx.fill();
      ctx.stroke();
    }
    // Korpus
    ctx.beginPath();
    ctx.moveTo(-44, -18);
    ctx.lineTo(-44, -100);
    ctx.quadraticCurveTo(-44, -140, 0, -140);
    ctx.quadraticCurveTo(48, -140, 48, -100);
    ctx.lineTo(48, -18);
    ctx.closePath();
    ctx.fillStyle = '#7950f2';
    ctx.fill();
    ctx.stroke();
    // Staubbehälter
    ctx.beginPath();
    ctx.rect(-28, -70, 58, 42);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#868e96';
    for (let i = 0; i < 5; i++) {
      const wobble = Math.sin(this.time * 4 + i * 1.7) * 3;
      ctx.beginPath();
      ctx.arc(-18 + i * 10, -38 + wobble, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Wütende Augen
    for (const x of [-18, 12]) {
      ctx.beginPath();
      ctx.arc(x, -100, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x - 3, -99, 4, 0, Math.PI * 2);
      ctx.fillStyle = OUTLINE;
      ctx.fill();
    }
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-30, -108);
    ctx.lineTo(-10, -116);
    ctx.moveTo(2, -116);
    ctx.lineTo(24, -108);
    ctx.stroke();
    // Griff
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(18, -138);
    ctx.quadraticCurveTo(40, -176, 58, -150);
    ctx.stroke();

    this.drawBaseDamage(base, -140, -1);
    ctx.restore();
  }

  /** Meister-Kratzbaum im Dojo: Sisal-Stamm, Liegebrett, Höhle mit wachsamen Augen und Bommel. */
  private drawScratchTree(base: Base): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(base.x + this.shakeOffset(base), WORLD.groundY + 6);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;

    // Bodenplatte
    ctx.beginPath();
    ctx.roundRect(-52, -14, 104, 14, 5);
    ctx.fillStyle = '#c2255c';
    ctx.fill();
    ctx.stroke();

    // Stamm mit Sisal-Wicklung
    ctx.beginPath();
    ctx.rect(-15, -150, 30, 136);
    ctx.fillStyle = '#e9c46a';
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#b08a3c';
    ctx.lineWidth = 2;
    for (let y = -142; y < -16; y += 9) {
      ctx.beginPath();
      ctx.moveTo(-14, y + 5);
      ctx.lineTo(14, y);
      ctx.stroke();
    }
    // Kratzspuren auf Höhe der Hunde
    ctx.strokeStyle = '#7a5a1e';
    ctx.lineWidth = 2.5;
    for (const dx of [-8, -2, 4]) {
      ctx.beginPath();
      ctx.moveTo(dx, -74);
      ctx.lineTo(dx - 3, -44);
      ctx.stroke();
    }
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;

    // Liegebrett auf halber Höhe, zur Lane hin
    ctx.beginPath();
    ctx.roundRect(-64, -98, 58, 11, 5);
    ctx.fillStyle = '#c2255c';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-15, -70);
    ctx.lineTo(-46, -88);
    ctx.stroke();

    // Höhle oben mit Dojo-Stirnband
    ctx.beginPath();
    ctx.roundRect(-42, -208, 84, 60, 10);
    ctx.fillStyle = '#e64980';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff9db';
    ctx.fillRect(-42, -204, 84, 9);
    ctx.strokeRect(-42, -204, 84, 9);
    ctx.beginPath();
    ctx.arc(0, -199.5, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#e03131';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-4, -172, 19, 0, Math.PI * 2);
    ctx.fillStyle = '#2b1420';
    ctx.fill();
    ctx.stroke();
    // Augen des Meisters, blinzeln gelegentlich
    const blink = Math.sin(this.time * 1.3) > 0.96 ? 0.15 : 1;
    ctx.fillStyle = '#ffe066';
    for (const dx of [-12, 2]) {
      ctx.beginPath();
      ctx.ellipse(dx, -174, 4.5, 4.5 * blink, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#2b1420';
    for (const dx of [-12, 2]) ctx.fillRect(dx - 0.8, -178, 1.6, 8 * blink);

    // Bommel an der Schnur, schwingt bei Treffern stärker
    const swing = Math.sin(this.time * 3) * (0.18 + base.shake * 3);
    ctx.save();
    ctx.translate(-34, -148);
    ctx.rotate(swing);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 30);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 36, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd43b';
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  /** Statt eines HP-Balkens zeigt der Kratzbaum den Live-Punktestand. */
  private drawScoreBoard(base: Base, label: string, score: number): void {
    const ctx = this.ctx;
    const barWidth = 150;
    const x = Math.max(12, Math.min(WORLD.width - barWidth - 12, base.x - barWidth / 2));
    const y = WORLD.groundY - 236;

    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x - 3, y - 3, barWidth + 6, 20);
    ctx.fillStyle = '#862e9c';
    ctx.fillRect(x, y, barWidth, 14);
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`unzerstörbar · ${Math.floor(score)} P`, x + barWidth / 2, y + 7.5);
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.strokeText(label, x + barWidth / 2, y - 14);
    ctx.fillStyle = OUTLINE;
    ctx.fillText(label, x + barWidth / 2, y - 14);
  }

  /** Aufsteigende Rauchschwaden; puffs = Anzahl, size skaliert die Wolken. */
  private drawSmoke(x: number, y: number, puffs: number, size: number): void {
    const ctx = this.ctx;
    for (let i = 0; i < puffs; i++) {
      const phase = (this.time * 0.7 + i / puffs) % 1;
      const drift = Math.sin(phase * 6 + i * 1.9) * 12 + (i % 3) * 6 - 6;
      ctx.beginPath();
      ctx.arc(x + drift, y - phase * 70, (9 + phase * 15) * size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${70 + i * 8},${66 + i * 8},${62 + i * 8},${0.55 * (1 - phase)})`;
      ctx.fill();
    }
  }

  private drawBaseHpBar(base: Base, label: string, color: string): void {
    const ctx = this.ctx;
    const barWidth = 150;
    const x = Math.max(12, Math.min(WORLD.width - barWidth - 12, base.x - barWidth / 2));
    const y = WORLD.groundY - 214;
    const ratio = Math.max(0, base.hp / base.maxHp);

    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x - 3, y - 3, barWidth + 6, 20);
    ctx.fillStyle = '#495057';
    ctx.fillRect(x, y, barWidth, 14);
    ctx.fillStyle = ratio > 0.3 ? color : '#fa5252';
    ctx.fillRect(x, y, barWidth * ratio, 14);

    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${Math.ceil(base.hp)} / ${base.maxHp}`, x + barWidth / 2, y + 7.5);
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.strokeText(label, x + barWidth / 2, y - 14);
    ctx.fillStyle = OUTLINE;
    ctx.fillText(label, x + barWidth / 2, y - 14);
  }

  // ---------------------------------------------------------------- Einheiten

  /**
   * Vier Animationsphasen:
   * WALK – Squash & Stretch im Schritttakt (Beine, Ohren und Schwanz bewegt drawSprite),
   * WINDUP – zurücklehnen, ducken und aufleuchten, ATTACK – nach vorn schnellen und strecken,
   * KNOCKBACK – Rückwärtssalto entlang der Wurfparabel mit kreisenden Sternchen.
   */
  private drawUnit(unit: Unit): void {
    const ctx = this.ctx;
    const facing = unit.side === 'dog' ? 1 : -1;
    const groundY = WORLD.groundY + 8 + unit.depth;
    // Elite-Gegner werden größer gezeichnet; die Kampflogik bleibt davon unberührt.
    const size = unit.elite ? ELITE.drawScale : 1;
    const height = SPRITE_HEIGHT[unit.kind] * size;
    // Fliegende Gegner schweben mit leichtem Auf und Ab über dem Boden.
    const hover = unit.def.hoverHeight ? unit.def.hoverHeight + Math.sin(unit.animTime * 4) * 4 : 0;
    const liftY = unit.y + hover;
    const frozen = unit.freezeTimer > 0 && unit.hp > 0;

    let offsetX = 0;
    let rotation = 0;
    let bob = 0;
    let alpha = 1;
    let scaleX = 1;
    let scaleY = 1;
    let glow = 0;
    let somersault = false;

    if (unit.state === 'walk' && !frozen) {
      const stride = unit.animTime * (unit.def.speed > 100 ? 18 : 10);
      bob = Math.abs(Math.sin(stride)) * 3;
      rotation = Math.sin(stride) * 0.045;
      // Beim Aufsetzen gestaucht, in der Luft gestreckt
      const squash = Math.cos(stride * 2) * 0.06;
      scaleY = 1 - squash;
      scaleX = 1 + squash * 0.8;
    } else if (unit.state === 'attack') {
      const windup = unit.def.attackWindup;
      if (unit.stateTime < windup) {
        const k = unit.stateTime / windup;
        offsetX = -10 * k;
        rotation = -0.24 * k;
        scaleY = 1 - 0.08 * k;
        scaleX = 1 + 0.07 * k;
        glow = k;
      } else {
        const k = Math.max(0, 1 - (unit.stateTime - windup) / 0.18);
        offsetX = 16 * k;
        rotation = 0.2 * k;
        scaleX = 1 + 0.14 * k;
        scaleY = 1 - 0.06 * k;
      }
    } else if (unit.state === 'knockback') {
      const t = Math.min(1, unit.stateTime / unit.kbDuration);
      if (unit.kbHeight >= 30) {
        // Voller Rückwärtssalto entlang der Parabel
        rotation = -t * Math.PI * 2;
        somersault = true;
      } else {
        rotation = -Math.sin(t * Math.PI) * 0.5;
      }
      const stretch = Math.sin(t * Math.PI) * 0.08;
      scaleY = 1 + stretch;
      scaleX = 1 - stretch;
    } else if (unit.state === 'dead') {
      alpha = Math.max(0, 1 - unit.stateTime / DEATH_FADE_DURATION);
      rotation = -1.4;
    }

    // Schatten
    ctx.beginPath();
    ctx.ellipse(unit.x, groundY + 1, unit.def.radius * Math.max(0.4, 1 - liftY / 120), 4, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(0,0,0,${0.22 * alpha})`;
    ctx.fill();

    // Verlangsamung: violette Ringe unter den Füßen (hinter der Figur)
    if (unit.hp > 0 && unit.slowTimer > 0 && !frozen) this.drawSlowRings(unit, groundY, false);

    const armored = unit.def.traits.includes('ARMORED');
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(unit.x, groundY - liftY - bob);
    ctx.scale(facing, 1);
    ctx.translate(offsetX, 0);
    if (somersault) {
      // Salto um die Körpermitte statt um die Füße
      ctx.translate(0, -height / 2);
      ctx.rotate(rotation);
      ctx.translate(0, height / 2);
    } else {
      ctx.rotate(rotation);
    }
    ctx.scale(scaleX * size, scaleY * size);
    if (glow > 0.15) {
      ctx.shadowColor = unit.side === 'dog' ? `rgba(255,236,153,${glow})` : `rgba(255,120,120,${glow})`;
      ctx.shadowBlur = 18 * glow;
    } else if (unit.elite && unit.hp > 0) {
      // Goldener Schimmer um Elite-Gegner
      ctx.shadowColor = `rgba(255,212,59,${0.6 + Math.sin(this.time * 5) * 0.3})`;
      ctx.shadowBlur = 16;
    }
    const filters: string[] = [];
    if (unit.hurtFlash > 0) filters.push(armored ? 'grayscale(0.7) brightness(2.6)' : 'brightness(2.2)');
    if (frozen) filters.push('saturate(0.5) hue-rotate(-20deg)');
    if (filters.length > 0) ctx.filter = filters.join(' ');
    drawSprite(ctx, unit.kind, {
      time: unit.animTime,
      moving: unit.state === 'walk' && !frozen,
      evolved: unit.def.evolved === true,
      trueForm: unit.def.trueForm === true,
    });
    if (unit.hp > 0 && unit.weakenTimer > 0) this.drawCatnipDaze(unit, groundY - liftY - height);
    ctx.restore();

    // Panzerung: metallischer Glanzstreifen, solange der Treffer-Blitz anhält
    if (armored && unit.hurtFlash > 0 && unit.hp > 0) this.drawMetalGlint(unit, groundY - liftY, height);

    if (unit.hp > 0 && unit.slowTimer > 0 && !frozen) this.drawSlowRings(unit, groundY, true);
    if (frozen) this.drawIceBlock(unit, groundY - liftY, height);
    if (somersault && unit.hp > 0) this.drawDizzyStars(unit.x, groundY - liftY - height - 8, unit.stateTime);

    // Attribut-Marker: farbige Rauten über jedem Gegner
    if (unit.hp > 0 && unit.def.traits.length > 0) {
      const markerY = groundY - liftY - height - 20;
      const startX = unit.x - (unit.def.traits.length - 1) * 6;
      unit.def.traits.forEach((trait, index) => {
        const cx = startX + index * 12;
        ctx.beginPath();
        ctx.moveTo(cx, markerY - 5);
        ctx.lineTo(cx + 5, markerY);
        ctx.lineTo(cx, markerY + 5);
        ctx.lineTo(cx - 5, markerY);
        ctx.closePath();
        ctx.fillStyle = TRAIT_INFO[trait].color;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = OUTLINE;
        ctx.stroke();
      });
      if (unit.elite) this.drawEliteCrown(unit.x, markerY - 16);
    }

    if (unit.hp > 0 && unit.hp < unit.maxHp) {
      const barWidth = Math.max(30, unit.def.radius * 1.5);
      const barY = groundY - liftY - height - 10;
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(unit.x - barWidth / 2 - 1, barY - 1, barWidth + 2, 6);
      ctx.fillStyle = unit.side === 'dog' ? '#51cf66' : '#ff6b6b';
      ctx.fillRect(unit.x - barWidth / 2, barY, barWidth * (unit.hp / unit.maxHp), 4);
    }
  }

  /** Katzenminze-Rausch: grüne Blättchen kreisen über dem Kopf eines geschwächten Gegners. */
  private drawCatnipDaze(unit: Unit, headY: number): void {
    const ctx = this.ctx;
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const angle = this.time * 4 + (i / 3) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(unit.x + Math.cos(angle) * 14, headY - 4 + Math.sin(angle) * 4, 5, 2.6, angle, 0, Math.PI * 2);
      ctx.fillStyle = '#69db7c';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = '#2b8a3e';
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Violette Verlangsamungsringe um die Füße. Die hintere Hälfte wird vor der Figur gezeichnet,
   * die vordere danach, so dass die Ringe die Beine umschließen. Daneben kriecht eine kleine Schnecke.
   */
  private drawSlowRings(unit: Unit, groundY: number, front: boolean): void {
    const ctx = this.ctx;
    const radius = unit.def.radius + 6;
    ctx.save();
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 5]);
    for (let i = 0; i < 2; i++) {
      const pulse = (this.time * 0.8 + i * 0.5) % 1;
      const r = radius * (0.75 + pulse * 0.45);
      ctx.lineDashOffset = -this.time * 24 * (i === 0 ? 1 : -1);
      ctx.strokeStyle = `rgba(174,62,201,${0.85 * (1 - pulse)})`;
      ctx.beginPath();
      if (front) ctx.ellipse(unit.x, groundY - 2 - i * 6, r, r * 0.22, 0, 0, Math.PI);
      else ctx.ellipse(unit.x, groundY - 2 - i * 6, r, r * 0.22, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    if (!front) return;
    // Schneckenhaus als Symbol
    const sx = unit.x + (unit.side === 'dog' ? -1 : 1) * (radius + 4);
    const sy = groundY - 6;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.fillStyle = '#e599f7';
    ctx.strokeStyle = '#862e9c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 3.5; a += 0.3) {
      const r = 5 - a * 0.42;
      ctx.lineTo(Math.cos(a) * Math.max(0, r), Math.sin(a) * Math.max(0, r));
    }
    ctx.stroke();
    ctx.restore();
  }

  /** Durchsichtiger Eisblock mit Kristallzacken und Glitzern. */
  private drawIceBlock(unit: Unit, footY: number, spriteHeight: number): void {
    const ctx = this.ctx;
    const height = spriteHeight + 10;
    const half = unit.def.radius + 9;
    const left = unit.x - half;
    const top = footY - height;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(left, top, half * 2, height + 2, 6);
    const ice = ctx.createLinearGradient(left, top, left + half * 2, footY);
    ice.addColorStop(0, 'rgba(231,245,255,0.7)');
    ice.addColorStop(0.5, 'rgba(165,216,255,0.45)');
    ice.addColorStop(1, 'rgba(116,192,252,0.6)');
    ctx.fillStyle = ice;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#4dabf7';
    ctx.stroke();
    // Lichtreflexe
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(left + 6, top + 8);
    ctx.lineTo(left + 14, top + 22);
    ctx.moveTo(left + 6, top + 28);
    ctx.lineTo(left + 9, top + 34);
    ctx.stroke();
    // Eiskristalle auf der Oberkante und an den Ecken
    const spikes: ReadonlyArray<[number, number, number]> = [
      [left + 4, top + 2, -0.5],
      [left + half * 0.7, top, -0.15],
      [left + half * 1.3, top, 0.2],
      [left + half * 2 - 4, top + 2, 0.5],
    ];
    ctx.fillStyle = 'rgba(208,235,255,0.95)';
    ctx.strokeStyle = '#339af0';
    ctx.lineWidth = 1.5;
    spikes.forEach(([sx, sy, tilt], index) => {
      const length = 9 + (index % 2) * 5;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(tilt);
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(0, -length);
      ctx.lineTo(4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
    // Glitzern
    const twinkle = (Math.sin(this.time * 6 + unit.uid) + 1) / 2;
    this.drawSparkleStar(left + half * 1.5, top + 12, 3 + twinkle * 3, `rgba(255,255,255,${0.5 + twinkle * 0.5})`);
    ctx.restore();
  }

  /** Metallischer Glanzstreifen, der schräg über gepanzerte Ziele huscht. */
  private drawMetalGlint(unit: Unit, footY: number, spriteHeight: number): void {
    const ctx = this.ctx;
    const k = 1 - unit.hurtFlash / 0.12;
    const x = unit.x - unit.def.radius + k * unit.def.radius * 2;
    ctx.save();
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = '#f8f9fa';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 8, footY - 6);
    ctx.lineTo(x + 8, footY - spriteHeight + 6);
    ctx.stroke();
    ctx.restore();
    this.drawSparkleStar(unit.x + unit.def.radius * 0.5, footY - spriteHeight * 0.7, 7, '#ffffff');
  }

  /** Kleine goldene Krone über Elite-Gegnern. */
  private drawEliteCrown(x: number, y: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(-9, 5);
    ctx.lineTo(-10, -5);
    ctx.lineTo(-5, 0);
    ctx.lineTo(0, -7);
    ctx.lineTo(5, 0);
    ctx.lineTo(10, -5);
    ctx.lineTo(9, 5);
    ctx.closePath();
    ctx.fillStyle = '#ffd43b';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 1, 1.8, 0, Math.PI * 2);
    ctx.fillStyle = '#e03131';
    ctx.fill();
    ctx.restore();
  }

  /** Kleine Sterne, die beim Salto um den Kopf kreisen. */
  private drawDizzyStars(x: number, y: number, t: number): void {
    for (let i = 0; i < 3; i++) {
      const angle = t * 9 + (i / 3) * Math.PI * 2;
      const sx = x + Math.cos(angle) * 16;
      const sy = y + Math.sin(angle) * 5;
      this.drawStar(sx, sy, 5, '#ffd43b', angle);
    }
  }

  private drawStar(x: number, y: number, radius: number, color: string, rotation: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? radius : radius * 0.45;
      const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
      ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.restore();
  }

  /** Vierzackiges Glitzern ohne Umriss. */
  private drawSparkleStar(x: number, y: number, radius: number, color: string): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? radius : radius * 0.25;
      const angle = (i / 8) * Math.PI * 2;
      ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // ---------------------------------------------------------------- Effekte

  /** Große Ankündigung in der Bildmitte, blendet ein und aus. */
  private drawBanner(effect: Effect): void {
    const ctx = this.ctx;
    const t = effect.age / effect.life;
    const fade = Math.min(1, t * 6, (1 - t) * 4);
    ctx.save();
    ctx.globalAlpha = Math.max(0, fade);
    ctx.fillStyle = 'rgba(28,25,23,0.75)';
    ctx.fillRect(0, 162, WORLD.width, 58);
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = OUTLINE;
    ctx.strokeText(effect.text, WORLD.width / 2, 192);
    ctx.fillStyle = effect.color;
    ctx.fillText(effect.text, WORLD.width / 2, 192);
    ctx.restore();
  }

  private drawEffect(effect: Effect): void {
    const t = effect.age / effect.life;
    const x = effect.x;
    const y = WORLD.groundY + 8 + effect.y;

    switch (effect.kind) {
      case 'letter':
      case 'sparkle':
      case 'feather':
      case 'water':
      case 'ice':
      case 'guitar':
      case 'shuriken':
        this.drawProjectile(effect, t);
        break;
      case 'laser':
        this.drawLaser(effect, t);
        break;
      case 'claw':
        this.drawClaw(effect, t, x, y);
        break;
      case 'bite':
        this.drawBite(effect, t, x, y);
        break;
      case 'ring':
        this.drawRing(effect, t, x);
        break;
      case 'shield':
        this.drawShieldIcon(effect, t, x, y);
        break;
      case 'bolt':
        this.drawBolt(effect, t, x, y);
        break;
      case 'spark':
        this.drawSpark(effect, t, x, y);
        break;
      case 'text':
        this.drawPopup(effect, t, x, y);
        break;
      case 'dust':
        this.drawDust(effect, t, x, y);
        break;
      case 'catnipShot':
        this.drawCatnipShot(effect, t);
        break;
      case 'catnip':
        this.drawCatnipCloud(t, x, y);
        break;
      case 'steam':
        this.drawSteam(t, x, y);
        break;
    }
  }

  /** Katzenminze-Säckchen fliegt in hohem Bogen vom Katapult zum Gegner. */
  private drawCatnipShot(effect: Effect, t: number): void {
    const ctx = this.ctx;
    const px = effect.x + (effect.toX - effect.x) * t;
    const py = WORLD.groundY + 8 + effect.y + (effect.toY - effect.y) * t - Math.sin(t * Math.PI) * 90;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(t * 8);
    ctx.lineWidth = 2;
    ctx.strokeStyle = OUTLINE;
    ctx.beginPath();
    ctx.ellipse(0, 0, 8, 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#c0eb75';
    ctx.fill();
    ctx.stroke();
    // Zipfel und Schnur des Säckchens
    ctx.beginPath();
    ctx.moveTo(-3, -5);
    ctx.lineTo(0, -10);
    ctx.lineTo(3, -5);
    ctx.fillStyle = '#94d82d';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  /** Grüne Blätterwolke, die sich über dem Gegner ausbreitet und verweht. */
  private drawCatnipCloud(t: number, x: number, y: number): void {
    const ctx = this.ctx;
    // Die Wolke erscheint erst, wenn das Säckchen ankommt.
    const local = Math.max(0, (t - 0.45) / 0.55);
    if (local <= 0) return;
    ctx.save();
    ctx.globalAlpha = 1 - local;
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const distance = 6 + local * 26;
      ctx.beginPath();
      ctx.ellipse(
        x + Math.cos(angle) * distance,
        y + Math.sin(angle) * distance * 0.6,
        7,
        4,
        angle + local * 3,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = i % 2 === 0 ? '#69db7c' : '#a9e34b';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = '#2b8a3e';
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Aufsteigender Dampf, wo Wasser auf eine Druckwelle trifft. */
  private drawSteam(t: number, x: number, y: number): void {
    const ctx = this.ctx;
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const rise = t * 60 + i * 9;
      ctx.globalAlpha = (1 - t) * 0.8;
      ctx.beginPath();
      ctx.arc(x + Math.sin(i * 1.7 + t * 4) * 16, y - rise, 12 + t * 14 - i, 0, Math.PI * 2);
      ctx.fillStyle = '#f1f3f5';
      ctx.fill();
    }
    ctx.restore();
  }

  private drawProjectile(effect: Effect, t: number): void {
    const ctx = this.ctx;
    const px = effect.x + (effect.toX - effect.x) * t;
    const arc = effect.kind === 'guitar' ? 0 : Math.sin(t * Math.PI) * 14;
    const py = WORLD.groundY + 8 + effect.y + (effect.toY - effect.y) * t - arc;
    const heading = Math.atan2(effect.toY - effect.y, effect.toX - effect.x);
    ctx.save();
    ctx.translate(px, py);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = OUTLINE;
    switch (effect.kind) {
      case 'letter':
        ctx.rotate(t * 9);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-7, -5, 14, 10);
        ctx.strokeRect(-7, -5, 14, 10);
        ctx.beginPath();
        ctx.moveTo(-7, -5);
        ctx.lineTo(0, 1);
        ctx.lineTo(7, -5);
        ctx.stroke();
        break;
      case 'water':
        // Hochdruck-Wasserstrahl: Tropfenkette mit Gischt
        ctx.rotate(heading);
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.ellipse(-i * 12, 0, 9 - i * 1.6, 4.5 - i * 0.8, 0, 0, Math.PI * 2);
          ctx.fillStyle = i === 0 ? '#a5d8ff' : '#4dabf7';
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(-8 - i * 10, (i % 2 === 0 ? -1 : 1) * 7, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      case 'ice':
        ctx.rotate(t * 5);
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(6, 0);
        ctx.lineTo(0, 10);
        ctx.lineTo(-6, 0);
        ctx.closePath();
        ctx.fillStyle = '#a5d8ff';
        ctx.fill();
        ctx.stroke();
        break;
      case 'feather':
        ctx.rotate(heading);
        ctx.beginPath();
        ctx.ellipse(0, 0, 10, 3.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#ced4da';
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(10, 0);
        ctx.stroke();
        break;
      case 'guitar': {
        // Schallwellen der E-Gitarre: drei wachsende Bögen und eine Note
        ctx.rotate(heading);
        ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          const radius = 8 + i * 7 + t * 6;
          ctx.beginPath();
          ctx.arc(-i * 9, 0, radius, -0.8, 0.8);
          ctx.lineWidth = 5 - i;
          ctx.strokeStyle = OUTLINE;
          ctx.stroke();
          ctx.lineWidth = 3 - i * 0.6;
          ctx.strokeStyle = i % 2 === 0 ? '#f783ac' : '#66d9e8';
          ctx.stroke();
        }
        ctx.rotate(-heading);
        this.drawNote(-10, -16 - t * 8);
        break;
      }
      case 'shuriken':
        for (const offset of [-7, 7]) {
          ctx.save();
          ctx.translate(offset * 0.6, offset);
          ctx.rotate(t * 16 * Math.sign(offset));
          ctx.beginPath();
          for (let i = 0; i < 8; i++) {
            const radius = i % 2 === 0 ? 8 : 2.5;
            const angle = (i / 8) * Math.PI * 2;
            ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
          }
          ctx.closePath();
          ctx.fillStyle = '#495057';
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
          ctx.fillStyle = '#e03131';
          ctx.fill();
          ctx.restore();
        }
        break;
      default:
        ctx.rotate(t * 6);
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const radius = i % 2 === 0 ? 9 : 3.5;
          const angle = (i / 8) * Math.PI * 2;
          ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
        }
        ctx.closePath();
        ctx.fillStyle = '#f783ac';
        ctx.fill();
        ctx.stroke();
    }
    ctx.restore();
  }

  /** Laserstrahl der Drohne: gerade rote Linie mit Leuchten, die kurz steht und dann verblasst; am Ziel ein roter Punkt. */
  private drawLaser(effect: Effect, t: number): void {
    const ctx = this.ctx;
    const fromY = WORLD.groundY + 8 + effect.y;
    const toY = WORLD.groundY + 8 + effect.toY;
    // Der Strahl wächst im ersten Drittel zum Ziel und verblasst danach.
    const reach = Math.min(1, t * 3);
    const endX = effect.x + (effect.toX - effect.x) * reach;
    const endY = fromY + (toY - fromY) * reach;
    const fade = t < 0.4 ? 1 : 1 - (t - 0.4) / 0.6;
    ctx.save();
    ctx.globalAlpha = Math.max(0, fade);
    ctx.lineCap = 'round';
    ctx.shadowColor = '#ff0000';
    ctx.shadowBlur = 10;
    ctx.strokeStyle = 'rgba(255,59,59,0.55)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(effect.x, fromY);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    ctx.strokeStyle = '#ffe3e3';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (reach >= 1) {
      ctx.beginPath();
      ctx.arc(endX, endY, 4 + Math.sin(t * 30) * 1.2, 0, Math.PI * 2);
      ctx.fillStyle = '#ff3b3b';
      ctx.fill();
    }
    ctx.restore();
  }

  /** Achtelnote für die Gitarren-Schallwellen. */
  private drawNote(x: number, y: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#f783ac';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 4, 3, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(3.5, -1);
    ctx.lineTo(3.5, -13);
    ctx.quadraticCurveTo(7, -10, 9, -6);
    ctx.stroke();
    ctx.restore();
  }

  /** Drei Krallen-Striemen, die als Bogen über das Ziel gezogen werden. */
  private drawClaw(effect: Effect, t: number, x: number, y: number): void {
    const ctx = this.ctx;
    const direction = effect.toX < effect.x ? 1 : -1;
    const sweep = Math.min(1, t * 3);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(direction, 1);
    ctx.globalAlpha = Math.min(1, (1 - t) * 2.5);
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const start = -2.2;
      const end = start + 1.5 * sweep;
      ctx.beginPath();
      ctx.arc(-6 + i * 6, 6 + i * 4, 20, start, end);
      ctx.lineWidth = 5;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = effect.color;
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Zwei Zahnreihen, die über dem Ziel zuschnappen. */
  private drawBite(effect: Effect, t: number, x: number, y: number): void {
    const ctx = this.ctx;
    const close = Math.min(1, t * 4);
    const gap = 14 * (1 - close) + 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = Math.min(1, (1 - t) * 2.5);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2;
    ctx.strokeStyle = OUTLINE;
    ctx.fillStyle = effect.color;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-14, side * (gap + 6));
      ctx.quadraticCurveTo(0, side * (gap + 12), 14, side * (gap + 6));
      for (let i = 0; i <= 4; i++) {
        const tx = 14 - i * 7;
        ctx.lineTo(tx - 3.5, side * gap);
        if (i < 4) ctx.lineTo(tx - 7, side * (gap + 5));
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Flacher Druckwellen-Ring auf dem Boden plus heller Schockkreis. */
  private drawRing(effect: Effect, t: number, x: number): void {
    const ctx = this.ctx;
    const eased = 1 - (1 - t) * (1 - t);
    const radius = 10 + effect.size * eased;
    const groundY = WORLD.groundY + 8;
    ctx.save();
    ctx.globalAlpha = 1 - t;
    ctx.lineWidth = 7 * (1 - t) + 1;
    ctx.strokeStyle = effect.color;
    ctx.beginPath();
    ctx.ellipse(x, groundY, radius, radius * 0.28, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.stroke();
    ctx.globalAlpha = (1 - t) * 0.35;
    ctx.beginPath();
    ctx.arc(x, groundY + effect.y, radius * 0.7, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = effect.color;
    ctx.stroke();
    ctx.restore();
  }

  /** Graues Wappenschild über einem gepanzerten Ziel, das den Treffer abgeblockt hat. */
  private drawShieldIcon(effect: Effect, t: number, x: number, y: number): void {
    const ctx = this.ctx;
    const pop = 1 + Math.max(0, 0.3 - t) * 1.2;
    ctx.save();
    ctx.translate(x, y - t * 10);
    ctx.scale(pop, pop);
    ctx.globalAlpha = 1 - t * t;
    ctx.beginPath();
    ctx.moveTo(-10, -12);
    ctx.lineTo(10, -12);
    ctx.lineTo(10, 0);
    ctx.quadraticCurveTo(10, 10, 0, 15);
    ctx.quadraticCurveTo(-10, 10, -10, 0);
    ctx.closePath();
    const metal = ctx.createLinearGradient(-10, -12, 10, 15);
    metal.addColorStop(0, '#f1f3f5');
    metal.addColorStop(0.5, effect.color);
    metal.addColorStop(1, '#868e96');
    ctx.fillStyle = metal;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(0, 12);
    ctx.moveTo(-8, -2);
    ctx.lineTo(8, -2);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#495057';
    ctx.stroke();
    ctx.restore();
  }

  /** Gelber Blitzschlag für kritische Treffer. */
  private drawBolt(effect: Effect, t: number, x: number, y: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    // Heller Blitz-Hof in den ersten Momenten
    if (t < 0.4) {
      ctx.beginPath();
      ctx.arc(0, -6, 30 * (1 - t), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,243,191,${0.6 * (1 - t / 0.4)})`;
      ctx.fill();
    }
    ctx.globalAlpha = 1 - t;
    ctx.scale(1.2 + t * 0.4, 1.2 + t * 0.4);
    ctx.beginPath();
    ctx.moveTo(6, -54);
    ctx.lineTo(-10, -8);
    ctx.lineTo(-1, -8);
    ctx.lineTo(-8, 22);
    ctx.lineTo(12, -16);
    ctx.lineTo(2, -16);
    ctx.closePath();
    ctx.fillStyle = effect.color;
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.restore();
  }

  private drawSpark(effect: Effect, t: number, x: number, y: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = 1 - t;
    const outer = 8 + t * 16;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const radius = i % 2 === 0 ? outer : outer * 0.45;
      const angle = (i / 16) * Math.PI * 2;
      ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
    ctx.closePath();
    ctx.fillStyle = effect.color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.restore();
  }

  /** Schadenszahlen und Status-Texte; große Popups (Krit, Konter) ploppen kurz auf und wackeln. */
  private drawPopup(effect: Effect, t: number, x: number, y: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = 1 - t * t;
    const big = effect.size > 18;
    const pop = big ? 1 + Math.max(0, 0.35 - t) : 1;
    const wobble = big ? Math.sin(t * 40) * Math.max(0, 0.3 - t) * 0.4 : 0;
    ctx.translate(x, y - t * 26);
    ctx.rotate(wobble);
    ctx.font = `900 ${Math.round(effect.size * pop)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = big ? 5 : 4;
    ctx.strokeStyle = OUTLINE;
    ctx.strokeText(effect.text, 0, 0);
    ctx.fillStyle = effect.color;
    ctx.fillText(effect.text, 0, 0);
    ctx.restore();
  }

  private drawDust(effect: Effect, t: number, x: number, y: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = 0.7 * (1 - t);
    ctx.fillStyle = effect.color;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(x + side * (8 + t * 18), y - 2 - t * 8, 5 + t * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
