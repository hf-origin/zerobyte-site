/** 纯 WebAudio 合成的打击音效，无外部音频资源。 */
export class GameAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private volume = 0.8;
  private muted = false;

  ensure(): void {
    try {
      if (!this.ctx) {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : this.volume;
        this.master.connect(this.ctx.destination);
        const len = this.ctx.sampleRate;
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      // 音频不可用时静默继续
    }
  }

  setVolume(value: number): void {
    this.volume = Math.min(1, Math.max(0, value));
    if (this.master && this.ctx) {
      this.master.gain.setValueAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime);
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setValueAtTime(muted ? 0 : this.volume, this.ctx.currentTime);
    }
  }

  private tone(freq: number, endFreq: number, dur: number, type: OscillatorType, vol: number, delay = 0): void {
    if (!this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private noise(dur: number, vol: number, freqFrom: number, freqTo: number, type: BiquadFilterType = 'lowpass', delay = 0): void {
    if (!this.ctx || !this.master || !this.noiseBuffer) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freqFrom, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqTo), t0 + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  punchSwing(): void {
    this.noise(0.12, 0.12, 1800, 500, 'bandpass');
  }

  punchHit(heavy = false): void {
    this.tone(heavy ? 200 : 260, 60, 0.1, 'square', heavy ? 0.5 : 0.35);
    this.noise(0.08, 0.3, 1200, 300);
  }

  kickHit(): void {
    this.tone(150, 40, 0.2, 'sine', 0.65);
    this.noise(0.14, 0.35, 900, 200);
  }

  blockHit(): void {
    this.tone(720, 500, 0.08, 'square', 0.18);
    this.tone(1180, 900, 0.12, 'sine', 0.14, 0.02);
  }

  hurt(): void {
    this.tone(320, 130, 0.14, 'sawtooth', 0.28);
  }

  jump(): void {
    this.tone(280, 560, 0.14, 'sine', 0.15);
  }

  land(): void {
    this.noise(0.08, 0.15, 500, 150);
  }

  dash(): void {
    this.noise(0.2, 0.22, 600, 3200, 'bandpass');
  }

  ko(): void {
    this.noise(0.4, 0.6, 2400, 120);
    this.tone(420, 40, 0.55, 'sawtooth', 0.4);
    this.tone(90, 35, 0.5, 'sine', 0.6, 0.05);
  }

  ult(): void {
    this.tone(180, 900, 0.35, 'sawtooth', 0.3);
    this.noise(0.5, 0.5, 3000, 200, 'lowpass', 0.08);
    this.tone(140, 40, 0.5, 'sine', 0.7, 0.1);
  }

  countBeep(final = false): void {
    this.tone(final ? 990 : 620, final ? 990 : 620, final ? 0.3 : 0.12, 'sine', 0.3);
  }

  uiClick(): void {
    this.tone(660, 880, 0.06, 'sine', 0.12);
  }

  dispose(): void {
    try {
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.master = null;
  }
}
