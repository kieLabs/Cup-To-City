const MUTE_STORAGE_KEY = 'brew_empire_muted_v1';

class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;

  // Cooldowns & combo state so rapid pickups sound crisp without clipping
  private lastCashMs = 0;
  private cashStreak = 0;
  private lastTickMs = 0;

  public initMuteFromStorage(): boolean {
    if (typeof window === 'undefined') return false;
    try {
      this.muted = window.localStorage.getItem(MUTE_STORAGE_KEY) === '1';
    } catch {
      this.muted = false;
    }
    return this.muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(nextMuted: boolean): boolean {
    this.muted = nextMuted;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(MUTE_STORAGE_KEY, nextMuted ? '1' : '0');
      } catch {
        // Ignore storage errors in private browsing
      }
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(nextMuted ? 0 : 0.35, this.ctx.currentTime, 0.015);
    }
    return this.muted;
  }

  public toggleMute(): boolean {
    const next = this.setMuted(!this.muted);
    if (!next) {
      this.unlock();
      this.playTone(660, 880, 0.08, 'sine', 0.25);
    }
    return next;
  }

  // Call on first pointerdown/keydown to unlock mobile Safari/Chrome Web Audio
  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.35;
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private getReadyContext(): { ctx: AudioContext; out: GainNode } | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx || !this.masterGain) {
      this.unlock();
    }
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return null;
    return { ctx: this.ctx, out: this.masterGain };
  }

  private playTone(
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ) {
    const ready = this.getReadyContext();
    if (!ready) return;
    const { ctx, out } = ready;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, startFreq), now);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.012, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(out);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  // 1. Brew Pop — pitch climbs slightly with taller cup stacks
  public playBrewPop(stackLevel = 1): void {
    const pitchBoost = Math.pow(1.045, Math.min(stackLevel, 16));
    const base = 340 * pitchBoost;
    this.playTone(base, base * 1.65, 0.085, 'sine', 0.42);
    this.playTone(base * 2, base * 2.2, 0.045, 'triangle', 0.14, 0.015);
  }

  // 2. Serve Swoosh — light arc pop when cup flies to counter
  public playServeSwoosh(): void {
    this.playTone(520, 290, 0.09, 'triangle', 0.24);
  }

  // 3. Cash Collect Chime — rising combo shimmer when magnetizing cash stacks
  public playCashChime(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastCashMs < 45) return; // Prevent audio flood

    if (nowMs - this.lastCashMs < 360) {
      this.cashStreak = Math.min(10, this.cashStreak + 1);
    } else {
      this.cashStreak = 0;
    }
    this.lastCashMs = nowMs;

    const mult = Math.pow(1.055, this.cashStreak);
    this.playTone(987.77 * mult, 987.77 * mult, 0.08, 'sine', 0.32, 0);
    this.playTone(1318.51 * mult, 1318.51 * mult, 0.16, 'triangle', 0.35, 0.045);
  }

  // 4. Pad Drain Tick — soft rhythmic click while paying into a BUY pad
  public playPadTick(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastTickMs < 110) return;
    this.lastTickMs = nowMs;
    this.playTone(620, 740, 0.045, 'triangle', 0.18);
  }

  // 5. Upgrade & Staff Hire Chime — crisp ascending major arpeggio
  public playUpgradeChime(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
    notes.forEach((freq, i) => {
      this.playTone(freq, freq, 0.16, 'triangle', 0.32, i * 0.055);
    });
  }

  // 6. Building Unlock Fanfare — extra grand chord for Downtown & City Hall landmarks
  public playUnlockFanfare(isLandmark = false): void {
    const notes = isLandmark
      ? [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.51] // G4 C5 E5 G5 C6 E6
      : [440.0, 554.37, 659.25, 880.0]; // A4 C#5 E5 A5

    notes.forEach((freq, i) => {
      const delay = i * (isLandmark ? 0.07 : 0.06);
      const dur = i === notes.length - 1 ? 0.42 : 0.16;
      this.playTone(freq, freq, dur, 'triangle', 0.36, delay);
      this.playTone(freq * 0.5, freq * 0.5, dur, 'sine', 0.22, delay);
    });
  }

  // 7. Table Clean Sparkle
  public playCleanPop(): void {
    this.playTone(720, 1180, 0.11, 'sine', 0.28);
  }

  // 8. VIP Critic Arrival Ding
  public playVipArrival(): void {
    this.playTone(880, 880, 0.12, 'sine', 0.3, 0);
    this.playTone(1174.66, 1174.66, 0.24, 'triangle', 0.32, 0.1);
  }

  // 9. Insufficient Cash Soft Thud
  public playError(): void {
    this.playTone(210, 150, 0.12, 'sawtooth', 0.14);
  }
}

export const audio = new AudioManager();
