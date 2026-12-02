class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
    endFreq?: number
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** Crisp wooden clack when packing a block into the Bento tray */
  playPack() {
    this.tone(240, 0.06, 'triangle', 0.14, 0, 140);
    this.tone(480, 0.04, 'sine', 0.07, 0.015, 320);
  }

  /** Gentle muffled thud when tray is full */
  playShake() {
    this.tone(130, 0.1, 'triangle', 0.16, 0, 80);
    this.tone(100, 0.1, 'triangle', 0.12, 0.09, 70);
  }

  /** Soft airy whoosh when sliding to Pantry */
  playWhoosh() {
    this.tone(420, 0.12, 'sine', 0.08, 0, 190);
  }

  /** Satisfying harmonic pop-chime when sealing a block */
  playSeal() {
    this.tone(523.25, 0.14, 'sine', 0.13, 0); // C5
    this.tone(659.25, 0.18, 'sine', 0.14, 0.065); // E5
    this.tone(783.99, 0.24, 'triangle', 0.1, 0.12); // G5
  }

  /** Warm 3-note bell when a focus timer finishes */
  playTimerDone() {
    this.tone(587.33, 0.25, 'sine', 0.14, 0); // D5
    this.tone(739.99, 0.25, 'sine', 0.13, 0.15); // F#5
    this.tone(880, 0.45, 'sine', 0.15, 0.3); // A5
  }

  /** Subtle UI tap */
  playTap() {
    this.tone(620, 0.025, 'sine', 0.045, 0, 480);
  }
}

export const soundEngine = new SoundEngine();
