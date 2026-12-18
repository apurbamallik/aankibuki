import { safeLocalGet, safeLocalSet } from '../utils/safeStorage';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = safeLocalGet('aankibuki_sfx') !== 'off';

  isEnabled(): boolean {
    return this.enabled;
  }

  setEnabled(val: boolean): void {
    this.enabled = val;
    safeLocalSet('aankibuki_sfx', val ? 'on' : 'off');
  }

  private getCtx(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtor) {
        this.ctx = new AudioCtor();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private playTone(freq: number, durationMs: number, type: OscillatorType = 'sine', gainVal = 0.08, delayMs = 0): void {
    const ctx = this.getCtx();
    if (!ctx) return;

    const startAt = ctx.currentTime + delayMs / 1000;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startAt);
    gain.gain.setValueAtTime(gainVal, startAt);
    gain.gain.exponentialRampToValueAtTime(0.001, startAt + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startAt);
    osc.stop(startAt + durationMs / 1000 + 0.02);
  }

  playCorrectGuess(): void {
    this.playTone(587.33, 120, 'triangle', 0.1, 0);
    this.playTone(880, 220, 'triangle', 0.12, 95);
  }

  playRoundStart(): void {
    this.playTone(440, 110, 'sine', 0.08, 0);
    this.playTone(554.37, 130, 'sine', 0.08, 90);
    this.playTone(659.25, 180, 'sine', 0.09, 180);
  }

  playTick(): void {
    this.playTone(760, 45, 'square', 0.035, 0);
  }

  playVictory(): void {
    this.playTone(523.25, 140, 'triangle', 0.1, 0);
    this.playTone(659.25, 140, 'triangle', 0.1, 130);
    this.playTone(783.99, 160, 'triangle', 0.11, 260);
    this.playTone(1046.5, 320, 'triangle', 0.12, 410);
  }
}

export const soundEngine = new SoundEngine();
