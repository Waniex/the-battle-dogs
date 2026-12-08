import type { AttachmentId, DogId, GameEvent, HitKind, ProjectileKind } from './types';

type Wave = OscillatorType;

/** Seltenheit des besten Kapsel-Funds, nach ihr richtet sich die Fanfare. */
export type FanfareRarity = 'rare' | 'super' | 'ultra' | 'legend';

interface NoiseOptions {
  /** Länge in Sekunden. */
  length: number;
  volume: number;
  delay?: number;
  filter?: BiquadFilterType;
  /** Filterfrequenz zu Beginn und am Ende (Hz). */
  from?: number;
  to?: number;
  q?: number;
  /** Einschwingzeit in Sekunden; 0 = harter Anschlag. */
  attack?: number;
}

/** Bellen pro Hund: Tonhöhe und Länge; der Cerberus bellt dreistimmig. */
const BARKS: Record<DogId, Array<[number, number]>> = {
  dackel: [[360, 0.1]],
  mops: [[180, 0.16]],
  windhund: [[520, 0.09]],
  pudel: [[640, 0.08]],
  bernhardiner: [[95, 0.3]],
  chihuahua: [[820, 0.06]],
  shiba: [[560, 0.07]],
  dalmatiner: [[420, 0.1]],
  husky: [[300, 0.22]],
  cerberus: [
    [140, 0.18],
    [200, 0.14],
    [260, 0.12],
  ],
  goldwachhund: [
    [220, 0.16],
    [330, 0.1],
  ],
  donnerterrier: [
    [480, 0.07],
    [620, 0.05],
  ],
  felsdogge: [[110, 0.26]],
  sturmspitz: [
    [700, 0.06],
    [900, 0.08],
  ],
  saebelzahn: [[230, 0.14]],
  mammut: [
    [80, 0.32],
    [70, 0.2],
  ],
  raptor: [
    [760, 0.04],
    [860, 0.04],
    [960, 0.05],
  ],
  trex: [
    [90, 0.22],
    [130, 0.3],
  ],
  cyberpinscher: [
    [600, 0.05],
    [1200, 0.04],
  ],
  anubis: [
    [160, 0.2],
    [240, 0.2],
    [320, 0.24],
  ],
  fenrir: [
    [130, 0.1],
    [260, 0.08],
    [520, 0.12],
  ],
  // Verrückte Hunde: tief verzerrtes Doppelkläffen
  crazed_dackel: [
    [240, 0.06],
    [180, 0.08],
  ],
  crazed_mops: [
    [120, 0.08],
    [90, 0.12],
  ],
  crazed_windhund: [
    [340, 0.05],
    [260, 0.07],
  ],
};

const NOTE = {
  C4: 262,
  D4: 294,
  E4: 330,
  F4: 349,
  G4: 392,
  A4: 440,
  B4: 494,
  C5: 523,
  D5: 587,
  E5: 659,
  F5: 698,
  G5: 784,
  A5: 880,
  B5: 988,
  C6: 1047,
  E6: 1319,
  G6: 1568,
} as const;

/**
 * Prozeduraler Sound des Spiels über die Web Audio API: Oszillatoren für Töne und Melodien,
 * ein einmal erzeugter Rauschpuffer (gefiltert) für Treffer, Explosionen und Trommelwirbel.
 * Alles läuft über einen Master-Gain, den der Stumm-Schalter auf 0 setzt.
 */
export class SoundManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private isMuted = false;
  private lastHitAt = 0;
  private lastClickAt = 0;

  get muted(): boolean {
    return this.isMuted;
  }

  set muted(value: boolean) {
    this.isMuted = value;
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(value ? 0 : 1, this.ctx.currentTime, 0.02);
    }
  }

  /** Muss aus einem Klick oder Tastendruck heraus aufgerufen werden (Autoplay-Regeln der Browser). */
  unlock(): void {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.isMuted ? 0 : 1;
      this.master.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  // ---------------------------------------------------------------- Ereignisse aus der Engine

  handle(event: GameEvent): void {
    switch (event.type) {
      case 'deploy':
        this.spawnPop();
        BARKS[event.kind].forEach(([pitch, length], index) => this.bark(pitch, length, 0.04 + index * 0.05));
        break;
      case 'hit':
        this.hit(event.kind, event.heavy);
        break;
      case 'knockback':
        this.tone('sine', 520, 140, 0.24, 0.08);
        this.noise({ length: 0.18, volume: 0.05, filter: 'bandpass', from: 1800, to: 500, q: 1.2 });
        break;
      case 'death':
        this.tone('triangle', event.side === 'enemy' ? 720 : 300, 90, 0.3, 0.07);
        this.tone('sine', event.side === 'enemy' ? 1080 : 450, 140, 0.25, 0.03, 0.04);
        break;
      case 'baseHit':
        this.tone('sine', 110, 55, 0.14, 0.08);
        this.noise({ length: 0.1, volume: 0.05, filter: 'lowpass', from: 900, to: 300 });
        break;
      case 'baseDestroyed':
        this.explosion(1.4, 0.22);
        this.tone('sawtooth', 160, 35, 1.2, 0.06, 0.05);
        break;
      case 'upgrade':
        this.coinRise();
        break;
      case 'deny':
        this.tone('square', 130, 95, 0.08, 0.04);
        this.tone('square', 110, 80, 0.1, 0.04, 0.09);
        break;
      case 'wave':
        this.tone('sawtooth', 220, 330, 0.25, 0.035);
        this.noise({ length: 0.25, volume: 0.02, filter: 'highpass', from: 3000, to: 6000, attack: 0.15 });
        break;
      case 'shoot':
        this.shoot(event.projectile, event.guitar === true);
        break;
      case 'tower':
        this.tower(event.attachment);
        break;
      case 'towerReady':
        this.melody([NOTE.G5, NOTE.C6], 0.09, 'sine', 0.06);
        break;
      case 'mortarImpact':
        this.explosion(0.8, 0.16);
        this.tone('sine', 90, 30, 0.5, 0.12);
        break;
      case 'sniper':
        this.explosion(0.25, 0.08);
        this.tone('square', 1600, 220, 0.09, 0.08);
        break;
      case 'boss':
        this.bossSiren();
        break;
      case 'win':
        this.victory();
        break;
      case 'lose':
        this.defeat();
        break;
      case 'rankUp':
        this.melody([NOTE.E5, NOTE.G5, NOTE.B5, NOTE.E6], 0.08, 'triangle', 0.06);
        this.chord([NOTE.E5, NOTE.G5, NOTE.B5], 0.6, 'sine', 0.03, 0.32);
        break;
      case 'tick':
        // Die letzten drei Sekunden ticken höher und lauter.
        if (event.secondsLeft <= 3) this.tone('square', 1320, 1320, 0.08, 0.05);
        else this.tone('triangle', 880, 880, 0.05, 0.04);
        break;
      case 'timeUp':
        this.gong();
        break;
    }
  }

  // ---------------------------------------------------------------- Oberfläche

  /** Kurzer Menü-Klick; mehrfaches Auslösen innerhalb von 40 ms wird zusammengefasst. */
  click(): void {
    const now = performance.now();
    if (now - this.lastClickAt < 40) return;
    this.lastClickAt = now;
    this.tone('square', 1800, 1200, 0.03, 0.025);
    this.noise({ length: 0.02, volume: 0.02, filter: 'highpass', from: 4000, to: 4000 });
  }

  /** Trommelwirbel, solange die Kapseln wackeln; schwillt zum Öffnen hin an. */
  capsuleShake(seconds = 1.4): void {
    const hits = Math.floor(seconds / 0.045);
    for (let i = 0; i < hits; i++) {
      const progress = i / hits;
      this.noise({
        length: 0.05,
        volume: 0.025 + progress * 0.06,
        delay: i * 0.045,
        filter: 'bandpass',
        from: 900 + (i % 2) * 250,
        to: 600,
        q: 0.9,
      });
    }
    // Schlussschlag auf die große Trommel
    this.tone('sine', 140, 50, 0.3, 0.12, seconds - 0.05);
  }

  /** Fanfare beim Öffnen: eigener Akkord pro Seltenheit, Ultra mit Becken und Oktavsprung. */
  capsuleOpen(best: FanfareRarity): void {
    if (best === 'legend') {
      // Legend Selten: kristallines Glockenspiel, aufsteigende Akkorde und ein langer Hall-Schimmer
      this.melody([NOTE.C6, NOTE.E6, NOTE.G6, NOTE.E6, NOTE.G6, NOTE.C6], 0.07, 'sine', 0.05);
      this.chord([NOTE.A5, NOTE.C6, NOTE.E6], 0.3, 'square', 0.03, 0.45);
      this.chord([NOTE.B5, NOTE.E6, NOTE.G6], 0.3, 'square', 0.03, 0.72);
      this.chord([NOTE.C5, NOTE.G5, NOTE.C6, NOTE.E6, NOTE.G6], 2, 'sawtooth', 0.025, 1);
      this.melody([NOTE.G6, NOTE.E6, NOTE.G6, NOTE.C6], 0.12, 'triangle', 0.045, 1);
      this.noise({ length: 2, volume: 0.07, delay: 1, filter: 'highpass', from: 8000, to: 2500 });
    } else if (best === 'ultra') {
      this.chord([NOTE.C5, NOTE.E5, NOTE.G5], 0.25, 'square', 0.035);
      this.chord([NOTE.D5, NOTE.F5, NOTE.A5], 0.25, 'square', 0.035, 0.22);
      this.chord([NOTE.E5, NOTE.G5, NOTE.B5], 0.25, 'square', 0.035, 0.44);
      this.chord([NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6, NOTE.E6], 1.4, 'sawtooth', 0.025, 0.66);
      this.melody([NOTE.C6, NOTE.E6, NOTE.G6], 0.1, 'triangle', 0.05, 0.66);
      this.noise({ length: 1.4, volume: 0.06, delay: 0.66, filter: 'highpass', from: 6000, to: 3000 });
    } else if (best === 'super') {
      this.chord([NOTE.F4, NOTE.A4, NOTE.C5], 0.22, 'triangle', 0.05);
      this.chord([NOTE.G4, NOTE.B4, NOTE.D5], 0.22, 'triangle', 0.05, 0.2);
      this.chord([NOTE.C5, NOTE.E5, NOTE.G5, NOTE.B5], 1, 'triangle', 0.045, 0.4);
      this.noise({ length: 0.6, volume: 0.03, delay: 0.4, filter: 'highpass', from: 7000, to: 4000 });
    } else {
      this.chord([NOTE.C5, NOTE.E5, NOTE.G5], 0.7, 'triangle', 0.05);
      this.tone('sine', NOTE.C6, NOTE.C6, 0.4, 0.03, 0.12);
    }
  }

  // ---------------------------------------------------------------- Einzelne Effekte

  /** Spawn-Plopp: kurzer, nach oben gezogener Blubb mit etwas Luft. */
  private spawnPop(): void {
    this.tone('sine', 300, 900, 0.07, 0.08);
    this.noise({ length: 0.05, volume: 0.025, filter: 'bandpass', from: 2500, to: 1500, q: 2 });
  }

  /** Aufsteigendes Münz-Klimpern beim Ausbau des Futternapfs. */
  private coinRise(): void {
    const notes = [NOTE.B5, NOTE.E6, NOTE.G6];
    notes.forEach((frequency, index) => {
      this.tone('square', frequency, frequency, 0.12, 0.035, index * 0.06);
      this.tone('sine', frequency * 2, frequency * 2, 0.18, 0.02, index * 0.06 + 0.01);
    });
  }

  private hit(kind: HitKind, heavy: boolean): void {
    if (kind === 'crit') {
      // Krit-Boom übertönt die Treffer-Drossel.
      this.explosion(0.35, 0.11);
      this.tone('square', 1600, 500, 0.1, 0.05);
      return;
    }
    const now = performance.now();
    if (now - this.lastHitAt < 55) return;
    this.lastHitAt = now;
    if (kind === 'blocked') {
      // Metallisches „Pling": unharmonische Obertöne wie bei angeschlagenem Blech.
      this.tone('triangle', 2350, 2300, 0.22, 0.03);
      this.tone('sine', 3720, 3700, 0.16, 0.02);
      this.tone('sine', 5480, 5450, 0.1, 0.012);
      return;
    }
    // Dumpfer Schlag: tiefer Sinus plus kurz gefiltertes Rauschen.
    const low = heavy || kind === 'strong' ? 120 : 170;
    this.tone('sine', low, 45, heavy ? 0.16 : 0.1, kind === 'strong' ? 0.12 : 0.09);
    this.noise({ length: 0.07, volume: 0.06, filter: 'lowpass', from: heavy ? 1400 : 1000, to: 200 });
    if (kind === 'strong') this.tone('square', 260, 90, 0.08, 0.03);
  }

  private shoot(projectile: ProjectileKind, guitar: boolean): void {
    if (guitar) {
      // Verzerrter Power-Akkord der E-Gitarre mit Vibrato-Ende
      this.chord([NOTE.E4 / 2, NOTE.B4 / 2, NOTE.E4], 0.28, 'sawtooth', 0.025);
      this.tone('square', NOTE.E5, NOTE.D5, 0.25, 0.015, 0.05);
      return;
    }
    switch (projectile) {
      case 'letter':
        this.tone('triangle', 900, 400, 0.08, 0.03);
        this.noise({ length: 0.06, volume: 0.015, filter: 'highpass', from: 3000, to: 2000 });
        break;
      case 'water':
        this.noise({ length: 0.2, volume: 0.045, filter: 'bandpass', from: 2500, to: 900, q: 0.8 });
        this.tone('sine', 600, 250, 0.12, 0.02);
        break;
      case 'ice':
        this.tone('sine', 2100, 1400, 0.1, 0.03);
        this.tone('triangle', 3150, 2800, 0.08, 0.015, 0.02);
        break;
      case 'feather':
        this.noise({ length: 0.12, volume: 0.03, filter: 'bandpass', from: 1200, to: 2400, q: 1.5 });
        break;
      case 'laser':
        // Hohes, fallendes Sirren wie ein Science-Fiction-Strahl
        this.tone('square', 2400, 600, 0.16, 0.018);
        this.tone('sine', 1800, 1200, 0.12, 0.02, 0.02);
        break;
      case 'potion':
        // Gluckernde Flasche, danach klirrendes Glas
        this.tone('sine', 420, 760, 0.12, 0.03);
        this.noise({ length: 0.1, volume: 0.025, filter: 'highpass', from: 5000, to: 3500, delay: 0.25 });
        break;
      case 'bomb':
        // Pfeifender Fall und dumpfer Einschlag
        this.tone('sine', 1600, 500, 0.3, 0.02);
        this.noise({ length: 0.35, volume: 0.06, filter: 'lowpass', from: 600, to: 120, delay: 0.3 });
        break;
      default:
        this.tone('sine', 1200, 1800, 0.09, 0.03);
    }
  }

  /** Klang beim Auslösen des Hütten-Aufsatzes. */
  private tower(attachment: AttachmentId): void {
    switch (attachment) {
      case 'bell':
        // Tiefes Bellen, aufsteigender Sweep, Druckwellen-Rumpeln
        this.bark(90, 0.4, 0.02);
        this.tone('sawtooth', 120, 1600, 0.55, 0.06, 0.08);
        this.tone('square', 70, 35, 0.6, 0.07);
        this.explosion(0.9, 0.12, 0.1);
        break;
      case 'hydrant':
        // Zischender Wasserstrahl, darüber ein klirrender Frost-Akkord
        this.noise({ length: 0.9, volume: 0.09, filter: 'bandpass', from: 3200, to: 900, q: 0.7 });
        this.tone('sine', 1800, 1200, 0.5, 0.03, 0.2);
        this.tone('triangle', 2700, 2400, 0.4, 0.02, 0.3);
        break;
      case 'catnip':
        // Katapult-Schwung, dann ein verträumtes Glitzern
        this.tone('sawtooth', 160, 420, 0.18, 0.05);
        this.noise({ length: 0.2, volume: 0.04, filter: 'lowpass', from: 1200, to: 400 });
        this.melody([NOTE.E5, NOTE.G5, NOTE.B5, NOTE.E6], 0.07, 'sine', 0.04, 0.25);
        break;
      case 'mortar':
        // Dumpfer Abschuss und pfeifender Flug
        this.tone('sine', 140, 50, 0.25, 0.14);
        this.noise({ length: 0.15, volume: 0.06, filter: 'lowpass', from: 900, to: 200 });
        this.tone('sine', 1600, 700, 0.6, 0.02, 0.08);
        break;
    }
  }

  /** Boss-Alarm: zweimal auf- und absteigende Sirene über einem tiefen Grollen. */
  private bossSiren(): void {
    for (let i = 0; i < 2; i++) {
      this.tone('sawtooth', 440, 720, 0.32, 0.04, i * 0.64);
      this.tone('sawtooth', 720, 440, 0.32, 0.04, i * 0.64 + 0.32);
    }
    this.tone('sine', 65, 40, 1.4, 0.12);
    this.explosion(0.8, 0.1);
  }

  /** Kurze Siegesmelodie mit Schlussakkord. */
  private victory(): void {
    this.melody([NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6], 0.1, 'square', 0.05);
    this.chord([NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6], 0.9, 'triangle', 0.04, 0.42);
    this.noise({ length: 0.8, volume: 0.03, delay: 0.42, filter: 'highpass', from: 7000, to: 3500 });
  }

  /** Kurze, absteigende Niederlagenmelodie mit Moll-Schluss. */
  private defeat(): void {
    this.melody([NOTE.G4, NOTE.F4, NOTE.E4, NOTE.D4], 0.2, 'triangle', 0.06);
    this.chord([NOTE.C4, NOTE.D4 * 1.122, NOTE.G4], 1.1, 'sine', 0.04, 0.82);
  }

  /** Dojo-Gong: tiefer Grundton mit leicht verstimmten Obertönen, die lange ausklingen. */
  private gong(): void {
    this.tone('sine', 110, 104, 2.2, 0.12);
    this.tone('sine', 277, 270, 1.6, 0.05);
    this.tone('triangle', 415, 400, 1.2, 0.03);
    this.tone('sine', 620, 600, 0.9, 0.02);
    this.noise({ length: 0.4, volume: 0.03, filter: 'bandpass', from: 1200, to: 600, q: 0.7 });
  }

  /** Explosion: tiefer Sinus-Fall plus lang ausklingendes, immer dunkler gefiltertes Rauschen. */
  private explosion(length: number, volume: number, delay = 0): void {
    this.tone('sine', 140, 30, length * 0.8, volume, delay);
    this.noise({ length, volume: volume * 0.9, delay, filter: 'lowpass', from: 2400, to: 120, q: 0.7 });
  }

  private bark(pitch: number, length: number, delay = 0): void {
    this.tone('sawtooth', pitch * 1.4, pitch * 0.7, length, 0.06, delay);
    this.tone('square', pitch, pitch * 0.5, length, 0.035, delay + length * 0.9);
    this.noise({ length: length * 0.6, volume: 0.02, delay, filter: 'bandpass', from: pitch * 4, to: pitch * 2, q: 2 });
  }

  // ---------------------------------------------------------------- Bausteine

  private melody(notes: number[], step: number, wave: Wave, volume: number, delay = 0): void {
    notes.forEach((frequency, index) => {
      this.tone(wave, frequency, frequency, step * 1.4, volume, delay + index * step);
    });
  }

  private chord(notes: number[], length: number, wave: Wave, volume: number, delay = 0): void {
    for (const frequency of notes) {
      // Leichte Verstimmung macht den Akkord breiter.
      this.tone(wave, frequency, frequency * 1.002, length, volume, delay, 0.01);
    }
  }

  private tone(wave: Wave, from: number, to: number, length: number, volume: number, delay = 0, attack = 0): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || this.isMuted || ctx.state !== 'running') return;
    const start = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + length);
    if (attack > 0) {
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + attack);
    } else {
      gain.gain.setValueAtTime(volume, start);
    }
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(gain).connect(master);
    oscillator.start(start);
    oscillator.stop(start + length + 0.02);
  }

  private noise(options: NoiseOptions): void {
    const ctx = this.ctx;
    const master = this.master;
    const buffer = this.noiseBuffer;
    if (!ctx || !master || !buffer || this.isMuted || ctx.state !== 'running') return;
    const { length, volume, delay = 0, filter = 'lowpass', from = 1000, to = from, q = 1, attack = 0 } = options;
    const start = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    // Zufälliger Startpunkt im Puffer, damit sich gleiche Geräusche nicht identisch anhören.
    const offset = Math.random() * Math.max(0, buffer.duration - length);
    const biquad = ctx.createBiquadFilter();
    biquad.type = filter;
    biquad.Q.value = q;
    biquad.frequency.setValueAtTime(from, start);
    biquad.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + length);
    const gain = ctx.createGain();
    if (attack > 0) {
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + attack);
    } else {
      gain.gain.setValueAtTime(volume, start);
    }
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    source.connect(biquad).connect(gain).connect(master);
    source.start(start, offset, length + 0.02);
  }

  /** Zwei Sekunden weißes Rauschen, einmal erzeugt und für alle Geräusche wiederverwendet. */
  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }
}
