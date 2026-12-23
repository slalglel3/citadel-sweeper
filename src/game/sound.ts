// Web Audio API 기반 중세 판타지 오프라인 사운드 신디사이저 (외부 음원 0%)
class MedievalSoundSynth {
  private ctx: AudioContext | null = null;
  private enabled = true;

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(freqEnd, 20), now + duration);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, volume: number, cutoffHz: number, delay = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffHz, ctx.currentTime + delay);
    filter.frequency.exponentialRampToValueAtTime(120, ctx.currentTime + delay + duration);

    const gain = ctx.createGain();
    const now = ctx.currentTime + delay;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
    source.stop(now + duration + 0.02);
  }

  /** Stone chisel tap / reveal */
  public playReveal(clearedCount = 1): void {
    if (clearedCount >= 6) {
      // Opening cascade: soft stone crumble + warm harp chord
      this.playNoise(0.14, 0.12, 950);
      this.playTone(329.63, 329.63, 0.22, 'triangle', 0.14, 0);
      this.playTone(392.0, 392.0, 0.24, 'triangle', 0.12, 0.05);
      this.playTone(493.88, 493.88, 0.26, 'sine', 0.12, 0.1);
    } else if (clearedCount > 1) {
      this.playNoise(0.09, 0.09, 1100);
      this.playTone(370, 260, 0.08, 'triangle', 0.14);
    } else {
      this.playNoise(0.045, 0.08, 1300);
      this.playTone(420, 220, 0.055, 'triangle', 0.12);
    }
  }

  /** Royal banner planted */
  public playFlag(isRemoving = false): void {
    if (isRemoving) {
      this.playTone(360, 220, 0.07, 'sine', 0.12);
      return;
    }
    this.playTone(220, 140, 0.07, 'square', 0.09);
    this.playTone(587.33, 659.25, 0.09, 'triangle', 0.13, 0.025);
  }

  /** Paladin shield deflects a cursed bomb */
  public playShieldDeflect(): void {
    this.playTone(620, 980, 0.12, 'triangle', 0.2);
    this.playTone(880, 440, 0.32, 'sine', 0.22, 0.04);
    this.playTone(1318.5, 1174.66, 0.38, 'sine', 0.12, 0.08);
    this.playNoise(0.12, 0.12, 2200);
  }

  /** Black-powder mine detonation */
  public playExplosion(): void {
    this.playNoise(0.55, 0.42, 680);
    this.playTone(130, 32, 0.5, 'sawtooth', 0.26);
    this.playTone(90, 28, 0.62, 'triangle', 0.3, 0.04);
  }

  /** Medieval royal fanfare on victory */
  public playVictory(): void {
    const notes: Array<[number, number, number]> = [
      [392.0, 0.0, 0.18],   // G4
      [523.25, 0.12, 0.18], // C5
      [659.25, 0.24, 0.18], // E5
      [783.99, 0.38, 0.45], // G5
      [659.25, 0.56, 0.2],  // E5
      [1046.5, 0.72, 0.65], // C6
    ];
    for (const [freq, delay, dur] of notes) {
      this.playTone(freq, freq * 1.002, dur, 'triangle', 0.18, delay);
      this.playTone(freq * 0.5, freq * 0.5, dur * 0.9, 'sine', 0.09, delay);
    }
  }

  /** Subtle UI stone button click */
  public playClick(): void {
    this.playTone(500, 300, 0.04, 'sine', 0.1);
  }
}

export const sound = new MedievalSoundSynth();

export function triggerHaptic(pattern: number | number[], enabled: boolean): void {
  if (!enabled || typeof navigator === 'undefined') return;
  try {
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore on unsupported webviews
  }
}
