export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicRunning = false;
  private musicTimer: number | null = null;
  private rollingGain: GainNode | null = null;
  private lastBallClackAt = 0;

  private masterVolume = 0.85;
  private sfxVolume = 0.9;
  private musicVolume = 0.25;
  private muted = false;

  unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();

      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  setVolumes(opts: { master?: number; sfx?: number; music?: number; muted?: boolean }): void {
    if (opts.master !== undefined) this.masterVolume = opts.master;
    if (opts.sfx !== undefined) this.sfxVolume = opts.sfx;
    if (opts.music !== undefined) this.musicVolume = opts.music;
    if (opts.muted !== undefined) this.muted = opts.muted;
    this.applyVolumes();
    if (!this.muted && this.musicVolume > 0.02 && this.ctx && !this.musicRunning) {
      this.startAmbientMusic();
    } else if ((this.muted || this.musicVolume <= 0.02) && this.musicRunning) {
      this.stopAmbientMusic();
    }
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.03);
    this.musicGain.gain.setTargetAtTime(this.musicVolume, now, 0.08);
  }

  playCueHit(power: number): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(1, 0.25 + power * 0.75);

    // Crisp leather-tip thwack
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340 + power * 180, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.065);

    gain.gain.setValueAtTime(vol * 0.7, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.09);

    // Subtle wooden shaft transient
    this.playNoiseBurst(0.035, 1800, vol * 0.25);
  }

  playBallCollision(intensity: number): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const nowMs = performance.now();
    if (nowMs - this.lastBallClackAt < 18 && intensity < 0.4) return;
    this.lastBallClackAt = nowMs;

    const now = this.ctx.currentTime;
    const vol = Math.min(0.95, Math.max(0.05, intensity));

    // Phenolic resin clack (two high-Q resonant partials)
    const freqs = [2450 + Math.random() * 180, 4120 + Math.random() * 240];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + 0.035);
      gain.gain.setValueAtTime(vol * (idx === 0 ? 0.55 : 0.25), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.05);
    });
  }

  playCushionHit(intensity: number): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(0.85, Math.max(0.08, intensity));
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.09);
    gain.gain.setValueAtTime(vol * 0.55, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playPocketDrop(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Leather pocket rattle + ball drop thud
    this.playNoiseBurst(0.08, 650, 0.32);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(195, now + 0.03);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.19);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.45, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  updateRollingSpeed(maxSpeed: number): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    if (!this.rollingGain) {
      const bufferSize = this.ctx.sampleRate;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 340;
      filter.Q.value = 1.6;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      src.start();
      this.rollingGain = gain;
    }
    const target = maxSpeed > 0.08 ? Math.min(0.11, maxSpeed * 0.018) : 0;
    this.rollingGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
  }

  playMenuClick(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.035);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  playVictory(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const start = this.ctx.currentTime + i * 0.09;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.22, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.46);
    });
  }

  playDefeat(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const notes = [349.23, 311.13, 261.63];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const start = this.ctx.currentTime + i * 0.14;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.2, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  startAmbientMusic(): void {
    if (this.musicRunning || !this.ctx || !this.musicGain || this.muted || this.musicVolume <= 0.02) return;
    this.musicRunning = true;
    const chords = [
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 349.23], // G6/7
      [164.81, 196.0, 246.94, 293.66], // Em7
    ];
    let step = 0;
    const playBar = () => {
      if (!this.musicRunning || !this.ctx || !this.musicGain) return;
      const chord = chords[step % chords.length];
      step++;
      const now = this.ctx.currentTime;
      chord.forEach((freq) => {
        if (!this.ctx || !this.musicGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.065, now + 0.6);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 3.4);
        osc.connect(gain);
        gain.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 3.5);
      });
      this.musicTimer = window.setTimeout(playBar, 3200);
    };
    playBar();
  }

  stopAmbientMusic(): void {
    this.musicRunning = false;
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playNoiseBurst(duration: number, centerFreq: number, volume: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * duration);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = centerFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
  }
}

export const soundEngine = new SoundEngine();
