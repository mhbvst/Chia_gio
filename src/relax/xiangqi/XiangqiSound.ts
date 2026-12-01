class XiangqiSoundEngine {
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
      const peak = params.gain ?? 0.06;
      gainNode.gain.setValueAtTime(0.0001, start);
      gainNode.gain.linearRampToValueAtTime(peak, start + 0.008);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, start + params.duration);
      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + params.duration + 0.02);
    } catch {
      // Ignore audio errors
    }
  }

  public playSelect(): void {
    this.playTone({ freq: 540, endFreq: 640, duration: 0.045, type: 'sine', gain: 0.035 });
  }

  public playMove(): void {
    // Crisp wooden piece clack
    this.playTone({ freq: 340, endFreq: 165, duration: 0.07, type: 'triangle', gain: 0.085 });
  }

  public playCapture(): void {
    this.playTone({ freq: 420, endFreq: 130, duration: 0.1, type: 'sawtooth', gain: 0.075 });
    this.playTone({ freq: 240, endFreq: 95, duration: 0.11, type: 'triangle', gain: 0.07, delay: 0.02 });
  }

  public playCheck(): void {
    this.playTone({ freq: 620, endFreq: 860, duration: 0.14, type: 'triangle', gain: 0.07 });
    this.playTone({ freq: 860, duration: 0.18, type: 'sine', gain: 0.06, delay: 0.11 });
  }

  public playCheckmate(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      this.playTone({
        freq,
        duration: idx === 3 ? 0.38 : 0.12,
        type: 'triangle',
        gain: 0.075,
        delay: idx * 0.09,
      });
    });
  }

  public playLose(): void {
    [392, 349.23, 293.66].forEach((freq, idx) => {
      this.playTone({
        freq,
        duration: idx === 2 ? 0.35 : 0.14,
        type: 'triangle',
        gain: 0.06,
        delay: idx * 0.12,
      });
    });
  }

  public playTimeout(): void {
    this.playTone({ freq: 320, endFreq: 180, duration: 0.25, type: 'sawtooth', gain: 0.055 });
  }

  public playNotify(): void {
    this.playTone({ freq: 698.46, duration: 0.08, type: 'sine', gain: 0.045 });
  }
}

export const xiangqiSound = new XiangqiSoundEngine();
