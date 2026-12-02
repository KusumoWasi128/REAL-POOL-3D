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

  private rollingLowpass: BiquadFilterNode | null = null;

  playBallCollision(intensity: number): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const nowMs = performance.now();
    if (nowMs - this.lastBallClackAt < 16 && intensity < 0.35) return;
    this.lastBallClackAt = nowMs;

    const now = this.ctx.currentTime;
    const vol = Math.min(0.95, Math.max(0.06, Math.pow(intensity, 0.82)));

    // 1. Crisp 3ms phenolic contact crack transient
    this.playNoiseBurst(0.008, 3600, vol * 0.36, 1.4);

    // 2. Fixed-frequency spheroidal resin modes (real billiard balls ring at constant pitch, no sweep)
    const jitter = 0.975 + Math.random() * 0.05;
    const partials: Array<[number, number, number]> = [
      [1920 * jitter, 0.48, 0.024],
      [3260 * jitter, 0.32, 0.018],
      [4880 * jitter, 0.16, 0.013],
    ];
    for (const [freq, amp, decay] of partials) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(vol * amp, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + decay);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + decay + 0.005);
    }

    // 3. Subtle low physical ball-mass knock on harder impacts
    if (vol > 0.18) {
      const thump = this.ctx.createOscillator();
      const thumpGain = this.ctx.createGain();
      thump.type = 'triangle';
      thump.frequency.setValueAtTime(360, now);
      thump.frequency.exponentialRampToValueAtTime(145, now + 0.014);
      thumpGain.gain.setValueAtTime(vol * 0.16, now);
      thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.016);
      thump.connect(thumpGain);
      thumpGain.connect(this.sfxGain);
      thump.start(now);
      thump.stop(now + 0.02);
    }
  }

  playCushionHit(intensity: number): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(0.88, Math.max(0.08, intensity));

    // Vulcanized rubber cushion thump
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(112, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.075);
    gain.gain.setValueAtTime(vol * 0.55, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);

    // Subtle cloth-covered rail brush
    this.playNoiseBurst(0.028, 320, vol * 0.18, 1.0);
  }

  playPocketDrop(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    // Stage 1: Pocket jaw / rim tap
    const jawOsc = this.ctx.createOscillator();
    const jawGain = this.ctx.createGain();
    jawOsc.type = 'triangle';
    jawOsc.frequency.setValueAtTime(245, now);
    jawOsc.frequency.exponentialRampToValueAtTime(135, now + 0.032);
    jawGain.gain.setValueAtTime(0.28, now);
    jawGain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    jawOsc.connect(jawGain);
    jawGain.connect(this.sfxGain);
    jawOsc.start(now);
    jawOsc.stop(now + 0.042);
    this.playNoiseBurstAt(now, 0.028, 950, 0.18, 1.1);

    // Stage 2: Deep muffled leather cup bottom thud
    const t2 = now + 0.062;
    const cupOsc = this.ctx.createOscillator();
    const cupGain = this.ctx.createGain();
    cupOsc.type = 'sine';
    cupOsc.frequency.setValueAtTime(115, t2);
    cupOsc.frequency.exponentialRampToValueAtTime(52, t2 + 0.078);
    cupGain.gain.setValueAtTime(0.48, t2);
    cupGain.gain.exponentialRampToValueAtTime(0.001, t2 + 0.092);
    cupOsc.connect(cupGain);
    cupGain.connect(this.sfxGain);
    cupOsc.start(t2);
    cupOsc.stop(t2 + 0.098);
    this.playNoiseBurstAt(t2, 0.062, 360, 0.26, 0.9);

    // Stage 3: Soft settle rattle in pocket well
    const t3 = now + 0.145;
    const settleOsc = this.ctx.createOscillator();
    const settleGain = this.ctx.createGain();
    settleOsc.type = 'triangle';
    settleOsc.frequency.setValueAtTime(150, t3);
    settleOsc.frequency.exponentialRampToValueAtTime(82, t3 + 0.048);
    settleGain.gain.setValueAtTime(0.18, t3);
    settleGain.gain.exponentialRampToValueAtTime(0.001, t3 + 0.056);
    settleOsc.connect(settleGain);
    settleGain.connect(this.sfxGain);
    settleOsc.start(t3);
    settleOsc.stop(t3 + 0.062);
    this.playNoiseBurstAt(t3, 0.038, 680, 0.12, 1.0);
  }

  updateRollingSpeed(maxSpeed: number): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    if (!this.rollingGain || !this.rollingLowpass) {
      // Seamless 2-second brownian slate-felt rumble buffer (zero harsh white-noise hiss)
      const bufferSize = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.038 * white) / 1.038;
        data[i] = lastOut * 3.2;
      }
      // Smooth loop seam crossfade
      const fadeSamples = Math.min(1024, Math.floor(bufferSize * 0.05));
      for (let i = 0; i < fadeSamples; i++) {
        const w = i / fadeSamples;
        data[i] = data[i] * w + data[bufferSize - fadeSamples + i] * (1 - w);
      }

      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const lowpass = this.ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 140;
      lowpass.Q.value = 0.85;

      const slateBody = this.ctx.createBiquadFilter();
      slateBody.type = 'peaking';
      slateBody.frequency.value = 145;
      slateBody.Q.value = 1.1;
      slateBody.gain.value = 4.5;

      const gain = this.ctx.createGain();
      gain.gain.value = 0;

      src.connect(lowpass);
      lowpass.connect(slateBody);
      slateBody.connect(gain);
      gain.connect(this.sfxGain);
      src.start();

      this.rollingLowpass = lowpass;
      this.rollingGain = gain;
    }

    const now = this.ctx.currentTime;
    const speedRatio = Math.min(1, Math.max(0, maxSpeed / 6.5));
    const targetVol = maxSpeed > 0.04 ? Math.min(0.22, Math.pow(speedRatio, 0.85) * 0.2) : 0;
    const targetFreq = 90 + speedRatio * 290;

    this.rollingGain.gain.setTargetAtTime(targetVol, now, 0.045);
    this.rollingLowpass.frequency.setTargetAtTime(targetFreq, now, 0.05);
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

  private playNoiseBurst(duration: number, centerFreq: number, volume: number, q = 1.0): void {
    if (!this.ctx) return;
    this.playNoiseBurstAt(this.ctx.currentTime, duration, centerFreq, volume, q);
  }

  private playNoiseBurstAt(
    startTime: number,
    duration: number,
    centerFreq: number,
    volume: number,
    q = 1.0,
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const len = Math.max(8, Math.floor(this.ctx.sampleRate * duration));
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
    filter.Q.value = q;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(startTime);
  }
}

export const soundEngine = new SoundEngine();
