export class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private musicEnabled = true;
  private musicTimer: number | null = null;
  private step = 0;

  public configure(sfx: boolean, music: boolean): void {
    this.sfxEnabled = sfx;
    this.musicEnabled = music;
    if (!music) {
      this.stopMusic();
    } else if (this.ctx && this.ctx.state === 'running') {
      this.startMusic();
    }
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (this.musicEnabled && this.musicTimer === null) {
      this.startMusic();
    }
  }

  public vibrate(pattern: number | number[]): void {
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(pattern);
      }
    } catch {
      // Ignore on iOS Safari / unsupported browsers
    }
  }

  public startMusic(): void {
    if (!this.musicEnabled || this.musicTimer !== null) return;
    if (!this.ctx) return;

    // Upbeat sunny Florida swamp-banjo arcade groove in G Mixolydian (128 BPM 8th notes)
    const bassNotes = [196.0, 196.0, 246.94, 293.66, 174.61, 174.61, 220.0, 261.63];
    const banjoNotes = [
      392.0, 493.88, 587.33, 493.88, 659.25, 587.33, 493.88, 392.0,
      349.23, 440.0, 523.25, 440.0, 587.33, 523.25, 440.0, 392.0,
    ];

    this.musicTimer = window.setInterval(() => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;

      // Plucky banjo lead
      const leadFreq = banjoNotes[this.step % banjoNotes.length];
      if (this.step % 2 === 0 || this.step % 4 === 3) {
        this.playPluck(leadFreq, now, 0.14, 0.045, 'triangle');
      }

      // Bouncy swamp bass on quarters
      if (this.step % 2 === 0) {
        const bassFreq = bassNotes[Math.floor(this.step / 2) % bassNotes.length] * 0.5;
        this.playPluck(bassFreq, now, 0.2, 0.06, 'sine');
      }

      // Light shaker tick on offbeats
      if (this.step % 2 === 1) {
        this.playNoiseBurst(now, 0.03, 0.015, 3200);
      }

      this.step = (this.step + 1) % 32;
    }, 220);
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public playThrow(): void {
    this.vibrate(25);
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.16);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.22);
    this.playNoiseBurst(now, 0.14, 0.07, 1400);
  }

  public playSabotage(kind: 'bonk' | 'squawk' | 'gust'): void {
    this.vibrate([30, 30, 45]);
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (kind === 'bonk') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.16);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    } else if (kind === 'squawk') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.linearRampToValueAtTime(980, now + 0.07);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.22);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    } else {
      this.playNoiseBurst(now, 0.35, 0.16, 900);
    }
  }

  public playSplash(big = false): void {
    this.vibrate(big ? 45 : 20);
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playNoiseBurst(now, big ? 0.32 : 0.18, big ? 0.2 : 0.11, big ? 680 : 1050);
    this.playPluck(big ? 160 : 280, now + 0.03, 0.14, 0.09, 'sine');
  }

  public playDash(): void {
    this.vibrate(30);
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playNoiseBurst(now, 0.18, 0.15, 1600);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.14);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playDiscPickup(isGolden = false): void {
    this.vibrate([20, 25, 35]);
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = isGolden ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25, 783.99];
    notes.forEach((n, idx) => {
      this.playPluck(n, now + idx * 0.06, 0.18, 0.15, 'triangle');
    });
  }

  public playChomp(shieldPop = false): void {
    this.vibrate(shieldPop ? [40, 30, 40] : [80, 40, 120]);
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;

    if (shieldPop) {
      // Cartoon flamingo squeak-pop!
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(1450, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.18);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.21);
      return;
    }

    // Big comic CHOMP + cloth rip!
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.24);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);

    // Cloth rip zip
    this.playNoiseBurst(now + 0.07, 0.2, 0.19, 2200);
  }

  public playStunBonk(): void {
    this.vibrate(35);
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playPluck(480, now, 0.16, 0.16, 'square');
    this.playPluck(320, now + 0.07, 0.18, 0.14, 'triangle');
  }

  public playHoleClear(): void {
    this.vibrate([30, 40, 30, 40, 70]);
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Disc golf chain rattle + sunny fanfare!
    this.playNoiseBurst(now, 0.12, 0.09, 4400);
    const fanfare = [392.0, 493.88, 587.33, 783.99];
    fanfare.forEach((n, idx) => {
      this.playPluck(n, now + 0.08 + idx * 0.08, 0.26, 0.16, 'triangle');
    });
  }

  public playBuy(): void {
    this.vibrate(25);
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.playPluck(659.25, now, 0.12, 0.14, 'triangle');
    this.playPluck(987.77, now + 0.07, 0.22, 0.16, 'triangle');
  }

  public playWipeout(): void {
    this.vibrate([100, 60, 100, 60, 180]);
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const slide = [440, 370, 311, 247, 175];
    slide.forEach((n, idx) => {
      this.playPluck(n, now + idx * 0.09, 0.2, 0.14, 'sawtooth');
    });
  }

  private playPluck(
    freq: number,
    startTime: number,
    duration: number,
    volume: number,
    type: OscillatorType,
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playNoiseBurst(
    startTime: number,
    duration: number,
    volume: number,
    filterFreq: number,
  ): void {
    if (!this.ctx) return;
    const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, startTime);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(startTime);
  }
}
