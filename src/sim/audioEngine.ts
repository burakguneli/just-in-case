export class FlightAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private thrustGain: GainNode | null = null;
  private thrustFilter: BiquadFilterNode | null = null;
  private atmoGain: GainNode | null = null;
  private atmoFilter: BiquadFilterNode | null = null;
  private rcsGain: GainNode | null = null;
  private rcsFilter: BiquadFilterNode | null = null;
  private refuelGain: GainNode | null = null;
  private refuelOsc: OscillatorNode | null = null;
  private whiteBuffer: AudioBuffer | null = null;
  private initialized = false;
  private muted = false;
  private lastCautionAt = 0;
  private lastFireworkPopAt = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.4, this.ctx.currentTime, 0.04);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.4;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Brown noise buffer for deep rocket roar & atmospheric rush
      const bufferSize = ctx.sampleRate * 2;
      const brownBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const brownData = brownBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        brownData[i] = (lastOut + 0.04 * white) / 1.04;
        lastOut = brownData[i];
        brownData[i] *= 3.2;
      }

      // Crisp white noise buffer for cold-gas RCS thruster puffs & celebratory fireworks
      const whiteBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const whiteData = whiteBuffer.getChannelData(0);
      for (let i = 0; i < whiteData.length; i++) {
        whiteData[i] = Math.random() * 2 - 1;
      }
      this.whiteBuffer = whiteBuffer;

      // Main engine loop
      const thrustSource = ctx.createBufferSource();
      thrustSource.buffer = brownBuffer;
      thrustSource.loop = true;

      const thrustFilter = ctx.createBiquadFilter();
      thrustFilter.type = 'lowpass';
      thrustFilter.frequency.value = 180;

      const thrustGain = ctx.createGain();
      thrustGain.gain.value = 0;

      thrustSource.connect(thrustFilter);
      thrustFilter.connect(thrustGain);
      thrustGain.connect(master);
      thrustSource.start();

      this.thrustFilter = thrustFilter;
      this.thrustGain = thrustGain;

      // Atmospheric wind / Max-Q rumble / plasma loop
      const atmoSource = ctx.createBufferSource();
      atmoSource.buffer = brownBuffer;
      atmoSource.loop = true;

      const atmoFilter = ctx.createBiquadFilter();
      atmoFilter.type = 'bandpass';
      atmoFilter.frequency.value = 420;
      atmoFilter.Q.value = 1.3;

      const atmoGain = ctx.createGain();
      atmoGain.gain.value = 0;

      atmoSource.connect(atmoFilter);
      atmoFilter.connect(atmoGain);
      atmoGain.connect(master);
      atmoSource.start();

      this.atmoFilter = atmoFilter;
      this.atmoGain = atmoGain;

      // Cold-gas RCS puff hiss loop
      const rcsSource = ctx.createBufferSource();
      rcsSource.buffer = whiteBuffer;
      rcsSource.loop = true;

      const rcsFilter = ctx.createBiquadFilter();
      rcsFilter.type = 'highpass';
      rcsFilter.frequency.value = 2200;

      const rcsGain = ctx.createGain();
      rcsGain.gain.value = 0;

      rcsSource.connect(rcsFilter);
      rcsFilter.connect(rcsGain);
      rcsGain.connect(master);
      rcsSource.start();

      this.rcsFilter = rcsFilter;
      this.rcsGain = rcsGain;

      // Soft cryo propellant pump hum for station refueling
      const refuelOsc = ctx.createOscillator();
      refuelOsc.type = 'triangle';
      refuelOsc.frequency.value = 148;
      const refuelFilter = ctx.createBiquadFilter();
      refuelFilter.type = 'lowpass';
      refuelFilter.frequency.value = 340;
      const refuelGain = ctx.createGain();
      refuelGain.gain.value = 0;
      refuelOsc.connect(refuelFilter);
      refuelFilter.connect(refuelGain);
      refuelGain.connect(master);
      refuelOsc.start();

      this.refuelOsc = refuelOsc;
      this.refuelGain = refuelGain;

      this.initialized = true;
    } catch {
      // Ignore Web Audio errors on restricted devices
    }
  }

  public updateContinuous(params: {
    thrusting: boolean;
    throttle: number;
    stage: 0 | 1 | 2;
    atmoHeat: number;
    maxQ?: number;
    rcsActive?: boolean;
    lesActive?: boolean;
    refueling?: boolean;
    refuelPct?: number;
    paused: boolean;
  }): void {
    if (
      !this.initialized ||
      !this.ctx ||
      !this.thrustGain ||
      !this.thrustFilter ||
      !this.atmoGain ||
      !this.atmoFilter
    ) {
      return;
    }
    const now = this.ctx.currentTime;
    if (params.paused || this.muted) {
      this.thrustGain.gain.setTargetAtTime(0, now, 0.05);
      this.atmoGain.gain.setTargetAtTime(0, now, 0.05);
      this.rcsGain?.gain.setTargetAtTime(0, now, 0.03);
      this.refuelGain?.gain.setTargetAtTime(0, now, 0.04);
      return;
    }

    const stageFreq = params.lesActive ? 680 : params.stage === 0 ? 190 : params.stage === 1 ? 260 : 480;
    const stageVol = params.lesActive ? 0.62 : params.stage === 0 ? 0.55 : params.stage === 1 ? 0.42 : 0.22;
    const targetThrust = params.lesActive
      ? stageVol
      : params.thrusting
      ? stageVol * (0.25 + 0.75 * params.throttle)
      : 0;

    this.thrustFilter.frequency.setTargetAtTime(stageFreq + params.throttle * 180, now, 0.06);
    this.thrustGain.gain.setTargetAtTime(targetThrust, now, 0.04);

    // Combine reentry plasma hiss and Max-Q aerodynamic buffet
    const qLevel = Math.min(1.4, params.maxQ ?? 0);
    const targetAtmo = Math.min(0.34, params.atmoHeat * 0.14 + qLevel * 0.16);
    this.atmoFilter.frequency.setTargetAtTime(240 + params.atmoHeat * 520 + qLevel * 180, now, 0.08);
    this.atmoGain.gain.setTargetAtTime(targetAtmo, now, 0.08);

    // Crisp cold-gas RCS puff
    if (this.rcsGain && this.rcsFilter) {
      const targetRcs = params.rcsActive ? 0.085 : 0;
      this.rcsFilter.frequency.setTargetAtTime(2400, now, 0.04);
      this.rcsGain.gain.setTargetAtTime(targetRcs, now, 0.025);
    }

    // Rising pitch cryo fuel transfer hum while docked & pumping
    if (this.refuelGain && this.refuelOsc) {
      const fillFrac = Math.max(0, Math.min(1, (params.refuelPct ?? 0) / 100));
      this.refuelOsc.frequency.setTargetAtTime(140 + fillFrac * 120, now, 0.08);
      this.refuelGain.gain.setTargetAtTime(params.refueling ? 0.11 : 0, now, 0.05);
    }
  }

  public playCautionBeep(critical = false): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const minInterval = critical ? 1.15 : 2.0;
    if (now - this.lastCautionAt < minInterval) return;
    this.lastCautionAt = now;

    const pulses = critical ? [980, 740] : [720];
    pulses.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      const t = now + idx * 0.12;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(critical ? 0.11 : 0.075, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.095);
    });
  }

  public playAbortRoar(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.45);
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.52);

    // Master abort klaxon double-chirp
    const chirp = this.ctx.createOscillator();
    const cGain = this.ctx.createGain();
    chirp.type = 'triangle';
    chirp.frequency.setValueAtTime(1120, now);
    chirp.frequency.setValueAtTime(840, now + 0.12);
    cGain.gain.setValueAtTime(0.18, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    chirp.connect(cGain);
    cGain.connect(this.masterGain);
    chirp.start(now);
    chirp.stop(now + 0.3);
  }

  public playGearClunk(extended: boolean): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(extended ? 130 : 190, now);
    osc.frequency.exponentialRampToValueAtTime(extended ? 62 : 95, now + 0.14);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playStageSeparation(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.22);
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playStageEmptyAlert(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const tones = [880, 660, 880];
    tones.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.11;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.24, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.1);
    });
  }

  public playChuteDeploy(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.18);
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playMilestoneChime(notes: number[] = [523.25, 659.25, 783.99]): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.09;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  public playDockingLock(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Mechanical latch clunk
    const clunk = this.ctx.createOscillator();
    const clunkGain = this.ctx.createGain();
    clunk.type = 'triangle';
    clunk.frequency.setValueAtTime(145, now);
    clunk.frequency.exponentialRampToValueAtTime(52, now + 0.14);
    clunkGain.gain.setValueAtTime(0.32, now);
    clunkGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    clunk.connect(clunkGain);
    clunkGain.connect(this.masterGain);
    clunk.start(now);
    clunk.stop(now + 0.17);

    // Crisp confirmation ping
    const ping = this.ctx.createOscillator();
    const pingGain = this.ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(660, now + 0.09);
    ping.frequency.setValueAtTime(880, now + 0.19);
    pingGain.gain.setValueAtTime(0.001, now + 0.09);
    pingGain.gain.linearRampToValueAtTime(0.16, now + 0.11);
    pingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    ping.connect(pingGain);
    pingGain.connect(this.masterGain);
    ping.start(now + 0.09);
    ping.stop(now + 0.38);
  }

  public playTankFullChime(): void {
    this.playMilestoneChime([587.33, 739.99, 880.0, 1174.66]);
  }

  public playClueDecodedChime(): void {
    this.playMilestoneChime([440.0, 554.37, 659.25, 880.0]);
  }

  public playClueRetryBuzz(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [220, 175].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.085;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.08);
    });
  }

  public playRadarPing(strengthPct: number): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const clamped = Math.max(0, Math.min(100, strengthPct)) / 100;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760 + clamped * 460, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055 + clamped * 0.07, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playAlienHailChime(): void {
    this.playMilestoneChime([392.0, 523.25, 659.25]);
  }

  public playAlienMoodTone(delta: number, convinced: boolean): void {
    if (convinced) {
      this.playClueDecodedChime();
      return;
    }
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = delta >= 20 ? [523.25, 659.25] : delta > 0 ? [440, 523.25] : [230, 175];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = delta > 0 ? 'sine' : 'triangle';
      const t = now + idx * 0.08;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  public playDiscoveryFanfare(): void {
    this.playMilestoneChime([523.25, 659.25, 783.99, 1046.5, 1318.5]);
  }

  public playFireworkPop(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastFireworkPopAt < 0.14) return;
    this.lastFireworkPopAt = now;

    // Distant celebratory airburst thump
    const thump = this.ctx.createOscillator();
    const thumpGain = this.ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(135 + Math.random() * 45, now);
    thump.frequency.exponentialRampToValueAtTime(42, now + 0.13);
    thumpGain.gain.setValueAtTime(0.14, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    thump.connect(thumpGain);
    thumpGain.connect(this.masterGain);
    thump.start(now);
    thump.stop(now + 0.16);

    // Sparkling crackle burst using cached white noise
    if (this.whiteBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.whiteBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1350 + Math.random() * 950, now);
      filter.Q.value = 1.1;

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.13, now + 0.012);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.masterGain);
      noise.start(now, Math.random() * 0.4, 0.26);
    }
  }

  public playExplosion(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(22, now + 0.65);
    gain.gain.setValueAtTime(0.55, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.72);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.initialized = false;
    }
  }
}
