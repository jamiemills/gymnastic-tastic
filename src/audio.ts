type SoundName =
  | 'click'
  | 'tick'
  | 'correct'
  | 'wrong'
  | 'whoosh'
  | 'bar'
  | 'beam'
  | 'trampoline'
  | 'vault'
  | 'cheer'
  | 'sigh'
  | 'judge'
  | 'fanfare'
  | 'style';

const MUTE_KEY = 'gymnastic-tastic-muted';
const VOLUME_KEY = 'gymnastic-tastic-volume';

export class SoundEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private ambientBus: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private musicOn = false;
  private nextStepTime = 0;
  private step = 0;
  private intensity = 0.4;
  private ambientSource: AudioBufferSourceNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientLfo: OscillatorNode | null = null;
  private muted = false;
  private volume = 0.8;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
      const stored = Number(localStorage.getItem(VOLUME_KEY));
      if (Number.isFinite(stored) && stored > 0) {
        this.volume = Math.max(0, Math.min(1, stored / 100));
      }
    } catch {
      this.muted = false;
    }
  }

  get isMuted(): boolean {
    return this.muted;
  }

  get volumePercent(): number {
    return Math.round(this.volume * 100);
  }

  ensure(): AudioContext | null {
    if (this.muted) return this.context;
    if (!this.context) {
      const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      const nav = navigator as Navigator & { audioSession?: { type: string } };
      if (nav.audioSession) {
        try {
          nav.audioSession.type = 'playback';
        } catch {
          // Not supported everywhere.
        }
      }
      this.context = new AudioCtor();
      this.compressor = this.context.createDynamicsCompressor();
      this.compressor.threshold.value = -18;
      this.compressor.knee.value = 8;
      this.compressor.ratio.value = 10;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.24;

      this.master = this.context.createGain();
      this.master.gain.value = this.muted ? 0.0001 : Math.max(0.0001, this.volume);
      this.compressor.connect(this.master);
      this.master.connect(this.context.destination);

      this.sfxBus = this.context.createGain();
      this.sfxBus.gain.value = 0.8;
      this.sfxBus.connect(this.compressor);

      this.musicBus = this.context.createGain();
      this.musicBus.gain.value = 0.24;
      this.musicBus.connect(this.compressor);

      this.ambientBus = this.context.createGain();
      this.ambientBus.gain.value = 0.13;
      this.ambientBus.connect(this.compressor);

      const length = Math.floor(this.context.sampleRate * 2);
      this.noise = this.context.createBuffer(1, length, this.context.sampleRate);
      const data = this.noise.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        last = last * 0.9 + white * 0.1;
        data[i] = last * 1.5;
      }
    }
    if (this.context.state === 'suspended') void this.context.resume();
    return this.context;
  }

  unlock(): void {
    this.ensure();
    this.startAmbient();
  }

  toggle(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // ignore
    }
    const ctx = this.ensure();
    if (ctx && this.master) {
      this.master.gain.cancelScheduledValues(ctx.currentTime);
      this.master.gain.setTargetAtTime(this.muted ? 0.0001 : Math.max(0.0001, this.volume), ctx.currentTime, 0.04);
    }
    if (!this.muted) this.play('click');
    return this.muted;
  }

  setMuted(muted: boolean): void {
    if (muted !== this.muted) this.toggle();
  }

  setVolume(percent: number): void {
    const value = Math.max(0, Math.min(100, Number(percent) || 0));
    this.volume = value / 100;
    try {
      localStorage.setItem(VOLUME_KEY, String(Math.round(value)));
    } catch {
      // ignore
    }
    const ctx = this.ensure();
    if (ctx && this.master) {
      this.master.gain.setTargetAtTime(this.muted ? 0.0001 : Math.max(0.0001, this.volume), ctx.currentTime, 0.04);
    }
  }

  play(name: SoundName): void {
    const ctx = this.ensure();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    switch (name) {
      case 'click':
        this.tone(660, 880, 0.06, 'triangle', 0.05);
        break;
      case 'tick':
        this.tone(1300, 1100, 0.04, 'square', 0.022);
        break;
      case 'correct':
        [523.25, 659.25, 783.99].forEach((hz, index) => this.tone(hz, hz * 1.02, 0.2, 'triangle', 0.07, index * 0.07));
        break;
      case 'wrong':
        this.tone(196, 130, 0.28, 'sawtooth', 0.05);
        this.tone(155, 110, 0.3, 'square', 0.025, 0.02);
        break;
      case 'whoosh':
        this.burst(0.24, 'bandpass', 600, 0.06, 0.8);
        break;
      case 'bar':
        this.tone(180, 90, 0.18, 'sine', 0.12);
        this.burst(0.12, 'bandpass', 1400, 0.05, 0.7);
        break;
      case 'beam':
        this.tone(140, 70, 0.22, 'sine', 0.1);
        this.burst(0.16, 'lowpass', 700, 0.06);
        break;
      case 'trampoline':
        this.tone(120, 340, 0.2, 'sine', 0.08);
        this.tone(440, 700, 0.12, 'triangle', 0.035, 0.02);
        break;
      case 'vault':
        this.tone(120, 55, 0.24, 'sine', 0.13);
        this.burst(0.2, 'lowpass', 500, 0.09);
        break;
      case 'cheer':
        this.crowdCheer(1);
        break;
      case 'sigh':
        this.crowdSigh();
        break;
      case 'judge':
        this.tone(880, 880, 0.08, 'triangle', 0.05);
        this.tone(1320, 1320, 0.12, 'sine', 0.04, 0.08);
        break;
      case 'fanfare':
        [392, 523.25, 659.25, 783.99, 1046.5].forEach((hz, index) =>
          this.tone(hz, hz, 0.45, 'triangle', 0.08, index * 0.13),
        );
        this.crowdCheer(1.3);
        break;
      case 'style':
        this.tone(440, 660, 0.16, 'triangle', 0.05);
        break;
    }
    void now;
  }

  startMusic(): void {
    const ctx = this.ensure();
    if (!ctx || this.musicOn) return;
    this.musicOn = true;
    this.step = 0;
    this.nextStepTime = ctx.currentTime + 0.08;
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), 40);
    this.scheduleMusic();
  }

  stopMusic(): void {
    this.musicOn = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  setIntensity(value: number): void {
    this.intensity = Math.max(0, Math.min(1, value));
    const ctx = this.ensure();
    if (ctx && this.musicBus) {
      this.musicBus.gain.setTargetAtTime(0.18 + this.intensity * 0.12, ctx.currentTime, 0.4);
    }
  }

  private scheduleMusic(): void {
    const ctx = this.context;
    if (!ctx || !this.musicOn) return;
    const stepDuration = 60 / 108 / 2;
    while (this.nextStepTime < ctx.currentTime + 0.2) {
      this.musicStep(this.nextStepTime, stepDuration);
      this.nextStepTime += stepDuration;
      this.step += 1;
    }
  }

  private musicStep(when: number, stepDuration: number): void {
    const melody = [0, null, 4, null, 2, null, 4, 5, null, 4, null, 2, 0, null, 2, null];
    const bass = [0, null, 0, null, 5, null, 5, null, 3, null, 3, null, 4, null, 4, null];
    const scale = [0, 2, 4, 7, 9, 12, 14, 16];
    const base = 55;
    const melodyIndex = melody[this.step % melody.length];
    if (melodyIndex !== null && this.musicBus) {
      const midi = base + 24 + scale[melodyIndex % scale.length];
      this.toneAt(this.musicBus, this.midi(midi), when, stepDuration * 1.5, 'sine', 0.026 + this.intensity * 0.012);
    }
    const bassIndex = bass[this.step % bass.length];
    if (bassIndex !== null && this.musicBus) {
      const midi = base + scale[bassIndex % scale.length];
      this.toneAt(this.musicBus, this.midi(midi), when, stepDuration * 2.2, 'triangle', 0.05);
    }
    if (this.step % 8 === 0 && this.musicBus) {
      this.toneAt(this.musicBus, 90, when, 0.16, 'sine', 0.08, 45);
      this.noiseAt(this.musicBus, when, 0.08, 0.03, 'lowpass', 1000);
    }
    if (this.step % 8 === 4 && this.musicBus) {
      this.noiseAt(this.musicBus, when, 0.1, 0.035, 'bandpass', 1800);
    }
    if (this.step % 2 === 1 && this.intensity > 0.5 && this.musicBus) {
      this.noiseAt(this.musicBus, when, 0.035, 0.012, 'highpass', 6000);
    }
  }

  private startAmbient(): void {
    const ctx = this.context;
    if (!ctx || !this.noise || !this.ambientBus || this.ambientSource) return;
    this.ambientSource = ctx.createBufferSource();
    this.ambientSource.buffer = this.noise;
    this.ambientSource.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.4;
    this.ambientGain = ctx.createGain();
    this.ambientGain.gain.value = 0.035;
    this.ambientLfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    this.ambientLfo.frequency.value = 0.15;
    lfoGain.gain.value = 0.012;
    this.ambientLfo.connect(lfoGain);
    lfoGain.connect(this.ambientGain.gain);
    this.ambientSource.connect(filter);
    filter.connect(this.ambientGain);
    this.ambientGain.connect(this.ambientBus);
    this.ambientSource.start();
    this.ambientLfo.start();
  }

  private midi(note: number): number {
    return 440 * 2 ** ((note - 69) / 12);
  }

  private tone(
    from: number,
    to: number,
    duration: number,
    type: OscillatorType,
    gain: number,
    delay = 0,
  ): void {
    if (!this.sfxBus) return;
    this.toneAt(this.sfxBus, from, (this.context?.currentTime ?? 0) + delay, duration, type, gain, to);
  }

  private toneAt(
    bus: GainNode,
    from: number,
    when: number,
    duration: number,
    type: OscillatorType,
    gain: number,
    to?: number,
  ): void {
    const ctx = this.context;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const envelope = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, from), when);
    if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), when + duration);
    envelope.gain.setValueAtTime(0.0001, when);
    envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), when + 0.008);
    envelope.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    osc.connect(envelope);
    envelope.connect(bus);
    osc.start(when);
    osc.stop(when + duration + 0.03);
  }

  private burst(
    duration: number,
    filterType: BiquadFilterType,
    frequency: number,
    gain: number,
    q = 0.8,
    delay = 0,
  ): void {
    if (!this.sfxBus) return;
    this.noiseAt(this.sfxBus, (this.context?.currentTime ?? 0) + delay, duration, gain, filterType, frequency, q);
  }

  private noiseAt(
    bus: GainNode,
    when: number,
    duration: number,
    gain: number,
    filterType: BiquadFilterType,
    frequency: number,
    q = 0.8,
  ): void {
    const ctx = this.context;
    if (!ctx || !this.noise) return;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(frequency, when);
    filter.Q.value = q;
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0.0001, when);
    envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), when + 0.01);
    envelope.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(bus);
    source.start(when);
    source.stop(when + duration + 0.04);
  }

  private crowdCheer(strength: number): void {
    const ctx = this.context;
    if (!ctx || !this.ambientBus) return;
    const when = ctx.currentTime;
    for (let i = 0; i < 4; i += 1) {
      this.noiseAt(this.ambientBus, when + i * 0.12, 0.8 + i * 0.12, 0.07 * strength, 'bandpass', 900 + i * 380);
    }
    this.noiseAt(this.ambientBus, when, 1.2, 0.045 * strength, 'highpass', 1800);
  }

  private crowdSigh(): void {
    const ctx = this.context;
    if (!ctx || !this.ambientBus) return;
    const when = ctx.currentTime;
    const source = ctx.createBufferSource();
    if (!this.noise) return;
    source.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1000, when);
    filter.frequency.exponentialRampToValueAtTime(360, when + 1);
    filter.Q.value = 0.9;
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0.0001, when);
    envelope.gain.exponentialRampToValueAtTime(0.07, when + 0.18);
    envelope.gain.exponentialRampToValueAtTime(0.0001, when + 1.1);
    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(this.ambientBus);
    source.start(when);
    source.stop(when + 1.2);
  }
}
