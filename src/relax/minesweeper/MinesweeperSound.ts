class MinesweeperSoundEngine {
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
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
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
      gainNode.gain.linearRampToValueAtTime(peak, start + 0.01);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, start + params.duration);
      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + params.duration + 0.02);
    } catch {
      // Ignore blocked audio contexts
    }
  }

  public playReveal(): void {
    this.playTone({ freq: 520, endFreq: 610, duration: 0.045, type: 'sine', gain: 0.045 });
  }

  public playFloodReveal(): void {
    this.playTone({ freq: 440, endFreq: 660, duration: 0.09, type: 'triangle', gain: 0.055, delay: 0 });
    this.playTone({ freq: 660, endFreq: 880, duration: 0.11, type: 'sine', gain: 0.045, delay: 0.04 });
  }

  public playFlag(): void {
    this.playTone({ freq: 680, endFreq: 760, duration: 0.055, type: 'triangle', gain: 0.055 });
  }

  public playUnflag(): void {
    this.playTone({ freq: 460, endFreq: 350, duration: 0.05, type: 'sine', gain: 0.045 });
  }

  public playQuestion(): void {
    this.playTone({ freq: 540, endFreq: 640, duration: 0.06, type: 'sine', gain: 0.04 });
  }

  public playHint(): void {
    this.playTone({ freq: 659.25, duration: 0.075, type: 'sine', gain: 0.055, delay: 0 });
    this.playTone({ freq: 880, duration: 0.13, type: 'sine', gain: 0.055, delay: 0.065 });
  }

  public playWin(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this.playTone({
        freq,
        duration: idx === notes.length - 1 ? 0.32 : 0.1,
        type: 'triangle',
        gain: 0.07,
        delay: idx * 0.09,
      });
    });
  }

  public playDailyWin(): void {
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
    notes.forEach((freq, idx) => {
      this.playTone({
        freq,
        duration: idx === notes.length - 1 ? 0.38 : 0.1,
        type: 'triangle',
        gain: 0.075,
        delay: idx * 0.085,
      });
    });
  }

  public playLose(): void {
    this.playTone({ freq: 190, endFreq: 58, duration: 0.28, type: 'sawtooth', gain: 0.065, delay: 0 });
    this.playTone({ freq: 130, endFreq: 48, duration: 0.34, type: 'triangle', gain: 0.07, delay: 0.08 });
  }
}

export const minesweeperSound = new MinesweeperSoundEngine();
