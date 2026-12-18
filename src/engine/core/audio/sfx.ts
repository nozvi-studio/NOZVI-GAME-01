export type AudioCue = {
  key: string;
  rate: number;
  volume: number;
  delayMs: number;
  /** Part of a composed phrase (e.g. the victory outro): never dropped by the repeat gap. */
  phrase?: boolean;
};

export type SfxPlayConfig = {
  rate: number;
  volume: number;
  /** True for composed phrase / scheduled cues that cancelScheduled() should fade out. */
  phrase?: boolean;
};

export type SfxDriver = {
  isLocked(): boolean;
  has(key: string): boolean;
  /** Starts the sound and returns its length in ms (0 if unknown) */
  play(key: string, config: SfxPlayConfig): number;
  /** Fades out already-started phrase voices over `fadeMs` ms, leaving ordinary cues untouched. */
  fadeOutPhrases?(fadeMs: number): void;
};

export type SfxEnv = {
  now(): number;
  setTimeout(cb: () => void, ms: number): number;
  clearTimeout(id: number): void;
  warn(msg: string): void;
};

export type SfxOptions = { volume: number; maxVoices: number; repeatGapMs: number };

export interface SfxPort {
  play(cues: readonly AudioCue[]): void;
  setEnabled(on: boolean): void;
  /** Drops every cue still waiting on its delay (e.g. the outro of a level the player has left). */
  cancelScheduled(): void;
  /** True when a played cue would actually be heard: the setting is on and there is a driver to play it. */
  isEnabled(): boolean;
}

/** How long cancelScheduled() takes to fade out phrase voices that already started. */
const CANCEL_FADE_MS = 120;

/** Sound effects are decoration: every failure is swallowed (spec G §2.2, §6). */
export function createSfx(driver: SfxDriver | null, env: SfxEnv, opts: SfxOptions): SfxPort {
  let enabled = true;
  const voiceEnds: number[] = [];
  const lastStart = new Map<string, number>();
  const pending = new Set<number>();
  const warned = new Set<string>();

  const warnOnce = (key: string, why: string) => {
    if (warned.has(key)) return;
    warned.add(key);
    env.warn(`[sfx] ${key}: ${why}`);
  };

  /**
   * The repeat gap guards against bursts of player input. Cues scheduled with a delay, and phrase
   * cues, are composed on purpose: the gap neither drops them nor is restarted by them.
   */
  function fire(cue: AudioCue, scheduled = false): void {
    const composed = scheduled || cue.phrase === true;
    if (!enabled || !driver) return;
    try {
      if (driver.isLocked()) return;
      if (!driver.has(cue.key)) {
        warnOnce(cue.key, 'not loaded');
        return;
      }
      const now = env.now();
      for (let i = voiceEnds.length - 1; i >= 0; i--) if (voiceEnds[i] <= now) voiceEnds.splice(i, 1);
      const last = lastStart.get(cue.key);
      if (!composed && last !== undefined && now - last < opts.repeatGapMs) return;
      if (voiceEnds.length >= opts.maxVoices) return;
      const config: SfxPlayConfig = composed
        ? { rate: cue.rate, volume: cue.volume * opts.volume, phrase: true }
        : { rate: cue.rate, volume: cue.volume * opts.volume };
      const lengthMs = driver.play(cue.key, config);
      if (!composed) lastStart.set(cue.key, now);
      voiceEnds.push(now + Math.max(0, lengthMs));
    } catch {
      warnOnce(cue.key, 'play failed');
    }
  }

  return {
    play(cues) {
      if (!enabled) return;
      for (const cue of cues) {
        if (cue.delayMs > 0) {
          const id = env.setTimeout(() => {
            pending.delete(id);
            fire(cue, true);
          }, cue.delayMs);
          pending.add(id);
        } else {
          fire(cue);
        }
      }
    },

    isEnabled() {
      return enabled && driver !== null;
    },

    cancelScheduled() {
      for (const id of pending) env.clearTimeout(id);
      pending.clear();
      try {
        driver?.fadeOutPhrases?.(CANCEL_FADE_MS);
      } catch {
        // Sound effects are decoration: never throw.
      }
    },

    setEnabled(on) {
      enabled = on;
      if (on) return;
      for (const id of pending) env.clearTimeout(id);
      pending.clear();
    },
  };
}
