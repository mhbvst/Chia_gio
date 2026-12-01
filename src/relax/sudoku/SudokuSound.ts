class SudokuSoundEngine {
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
      osc.type = params.type ?? 'sine';
      osc.frequency.setValueAtTime(params.freq, start);
      if (params.endFreq) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(40, params.endFreq),
          start + params.duration
        );
      }
      const peak = params.gain ?? 0.05;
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

  public playSelect(): void {
    this.playTone({ freq: 480, endFreq: 540, duration: 0.04, type: 'sine', gain: 0.035 });
  }

  public playPlace(): void {
    this.playTone({ freq: 580, endFreq: 690, duration: 0.06, type: 'triangle', gain: 0.05 });
  }

  public playNote(): void {
    this.playTone({ freq: 720, duration: 0.035, type: 'sine', gain: 0.03 });
  }

  public playErase(): void {
    this.playTone({ freq: 410, endFreq: 310, duration: 0.055, type: 'sine', gain: 0.04 });
  }

  public playConflict(): void {
    this.playTone({ freq: 210, endFreq: 160, duration: 0.14, type: 'triangle', gain: 0.06 });
  }

  public playUndo(): void {
    this.playTone({ freq: 520, endFreq: 420, duration: 0.06, type: 'sine', gain: 0.04 });
  }

  public playRedo(): void {
    this.playTone({ freq: 440, endFreq: 560, duration: 0.06, type: 'sine', gain: 0.04 });
  }

  public playHint(): void {
    this.playTone({ freq: 659.25, duration: 0.08, type: 'sine', gain: 0.05, delay: 0 });
    this.playTone({ freq: 880, duration: 0.14, type: 'sine', gain: 0.055, delay: 0.065 });
  }

  public playWin(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this.playTone({
        freq,
        duration: idx === notes.length - 1 ? 0.36 : 0.11,
        type: 'triangle',
        gain: 0.07,
        delay: idx * 0.095,
      });
    });
  }
}

export const sudokuSound = new SudokuSoundEngine();
