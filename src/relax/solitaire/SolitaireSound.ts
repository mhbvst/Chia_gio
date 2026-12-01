class SolitaireSoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  public setEnabled(next: boolean): void {
    this.enabled = next;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private playTone(params: {
    freq: number;
    endFreq?: number;
    duration: number;
    type?: OscillatorType;
    gain?: number;
    delay?: number;
  }): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const start = ctx.currentTime + (params.delay ?? 0);
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      osc.type = params.type ?? 'triangle';
      osc.frequency.setValueAtTime(params.freq, start);
      if (params.endFreq) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(40, params.endFreq),
          start + params.duration
        );
      }
      const peak = params.gain ?? 0.05;
      gainNode.gain.setValueAtTime(0.0001, start);
      gainNode.gain.linearRampToValueAtTime(peak, start + 0.006);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, start + params.duration);
      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + params.duration + 0.02);
    } catch {
      // Ignore Web Audio errors
    }
  }

  public playCardSelect(): void {
    this.playTone({ freq: 520, endFreq: 660, duration: 0.04, type: 'sine', gain: 0.03 });
  }

  public playCardFlip(): void {
    this.playTone({ freq: 380, endFreq: 240, duration: 0.055, type: 'triangle', gain: 0.045 });
  }

  public playCardPlace(): void {
    this.playTone({ freq: 300, endFreq: 170, duration: 0.065, type: 'triangle', gain: 0.06 });
  }

  public playFoundation(): void {
    this.playTone({ freq: 587.33, endFreq: 783.99, duration: 0.09, type: 'sine', gain: 0.05 });
  }

  public playInvalid(): void {
    this.playTone({ freq: 210, endFreq: 145, duration: 0.11, type: 'sawtooth', gain: 0.035 });
  }

  public playUndo(): void {
    this.playTone({ freq: 440, endFreq: 330, duration: 0.07, type: 'sine', gain: 0.035 });
  }

  public playHint(): void {
    this.playTone({ freq: 659.25, endFreq: 880, duration: 0.11, type: 'sine', gain: 0.04 });
  }

  public playWinFanfare(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      this.playTone({
        freq,
        duration: idx === 3 ? 0.42 : 0.13,
        type: 'triangle',
        gain: 0.07,
        delay: idx * 0.09,
      });
    });
  }
}

export const solitaireSound = new SolitaireSoundEngine();
