import { getSfxPrefs, setSfxPrefs } from './storage';

class SfxEngine {
  private ctx: AudioContext | null = null;
  private volume = 0.55;
  private muted = false;

  // Procedural 8-bit chiptune tape deck state (bonus RZERO RADIO channel)
  private tapeTimer: number | null = null;
  private tapeStep = 0;
  private tapeVol = 0.65;
  private tapePlaying = false;

  constructor() {
    const prefs = getSfxPrefs();
    this.volume = prefs.volume;
    this.muted = prefs.muted;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public getVolume(): number {
    return this.volume;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public updatePrefs(volume: number, muted: boolean): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.muted = muted;
    setSfxPrefs(this.volume, this.muted);
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    gainMult = 0.18,
    slideTo?: number,
    delay = 0
  ): void {
    if (this.muted || this.volume <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }

    const peak = Math.max(0.001, this.volume * gainMult);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  public click(): void {
    this.tone(660, 0.045, 'square', 0.1);
  }

  public move(): void {
    this.tone(280, 0.035, 'triangle', 0.09, 320);
  }

  public rotate(): void {
    this.tone(420, 0.06, 'square', 0.11, 620);
  }

  public paddle(): void {
    this.tone(520, 0.055, 'square', 0.14);
  }

  public wall(): void {
    this.tone(260, 0.05, 'triangle', 0.12);
  }

  public score(): void {
    this.tone(587.33, 0.07, 'square', 0.15, undefined, 0);
    this.tone(880, 0.12, 'square', 0.16, undefined, 0.065);
  }

  public lineClear(lines = 1): void {
    const notes = lines >= 4 ? [523.25, 659.25, 783.99, 1046.5] : [440, 587.33, 783.99];
    notes.forEach((n, idx) => {
      this.tone(n, 0.09, 'square', 0.16, undefined, idx * 0.055);
    });
  }

  public laser(): void {
    this.tone(880, 0.08, 'sawtooth', 0.11, 220);
  }

  public explosion(): void {
    this.tone(150, 0.18, 'sawtooth', 0.2, 38);
    this.tone(95, 0.22, 'square', 0.15, 28, 0.02);
  }

  public flip(): void {
    this.tone(480, 0.05, 'triangle', 0.12, 720);
  }

  public flap(): void {
    this.tone(320, 0.07, 'triangle', 0.14, 540);
  }

  public simon(padIndex: number, duration = 0.26): void {
    // Classic musical triad + octave in A minor / Dorian retro vibe
    const freqs = [329.63, 440.0, 554.37, 659.25];
    this.tone(freqs[padIndex % 4], duration, 'triangle', 0.24);
    this.tone(freqs[padIndex % 4] * 0.5, duration, 'square', 0.08);
  }

  public win(): void {
    const melody = [523.25, 659.25, 783.99, 1046.5];
    melody.forEach((freq, i) => {
      this.tone(freq, 0.13, 'square', 0.17, undefined, i * 0.085);
    });
  }

  public gameOver(): void {
    const melody = [392.0, 349.23, 311.13, 233.08];
    melody.forEach((freq, i) => {
      this.tone(freq, 0.16, 'sawtooth', 0.15, freq * 0.92, i * 0.11);
    });
  }

  public achievement(): void {
    const fanfare = [587.33, 739.99, 880, 1174.66];
    fanfare.forEach((freq, i) => {
      this.tone(freq, 0.14, 'square', 0.18, undefined, i * 0.075);
    });
  }

  // --- Bonus RZERO 8-BIT SYNTH TAPE for RZERO RADIO ---
  public startChiptuneTape(vol: number): void {
    this.stopChiptuneTape();
    this.tapeVol = vol;
    this.tapePlaying = true;
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Original Desert-Arcade 16-step progression in D Dorian (132 BPM -> 113ms per 16th note)
    const lead = [
      587.33, 0, 698.46, 659.25, 587.33, 0, 880.0, 0,
      783.99, 698.46, 659.25, 523.25, 587.33, 0, 440.0, 523.25,
      587.33, 0, 698.46, 880.0, 1046.5, 0, 987.77, 880.0,
      783.99, 0, 698.46, 659.25, 587.33, 0, 0, 0,
    ];
    const bass = [
      146.83, 146.83, 293.66, 146.83, 146.83, 146.83, 293.66, 146.83,
      130.81, 130.81, 261.63, 130.81, 174.61, 174.61, 196.0, 220.0,
    ];

    const playStep = () => {
      if (!this.tapePlaying || !this.ctx) return;
      const now = this.ctx.currentTime;
      const step32 = this.tapeStep % 32;
      const step16 = this.tapeStep % 16;

      const lFreq = lead[step32];
      if (lFreq > 0 && this.tapeVol > 0.01) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(lFreq, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(this.tapeVol * 0.09, now + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.12);
      }

      const bFreq = bass[step16];
      if (bFreq > 0 && this.tapeVol > 0.01) {
        const oscB = this.ctx.createOscillator();
        const gB = this.ctx.createGain();
        oscB.type = 'triangle';
        oscB.frequency.setValueAtTime(bFreq, now);
        gB.gain.setValueAtTime(0.0001, now);
        gB.gain.linearRampToValueAtTime(this.tapeVol * 0.14, now + 0.01);
        gB.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
        oscB.connect(gB);
        gB.connect(this.ctx.destination);
        oscB.start(now);
        oscB.stop(now + 0.12);
      }

      this.tapeStep++;
    };

    playStep();
    this.tapeTimer = window.setInterval(playStep, 125);
  }

  public setChiptuneTapeVolume(vol: number): void {
    this.tapeVol = Math.max(0, Math.min(1, vol));
  }

  public stopChiptuneTape(): void {
    this.tapePlaying = false;
    if (this.tapeTimer !== null) {
      clearInterval(this.tapeTimer);
      this.tapeTimer = null;
    }
  }
}

export const sfx = new SfxEngine();
