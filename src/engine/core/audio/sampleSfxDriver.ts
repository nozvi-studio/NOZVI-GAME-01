/**
 * An SfxDriver that plays recorded takes (audio files) instead of synth renders.
 *
 * - Several takes per key; the same take never plays twice in a row.
 * - Pitched keys: each take carries the note it is tuned to (anchorHz). A cue's rate is read as a
 *   pitch relative to the key's rootHz; the driver picks among the takes whose anchors are nearest
 *   (within ROUND_ROBIN_SPREAD_SEMITONES of the closest) and plays it at exactly the asked pitch, so no
 *   take is stretched far and one note does not always sound the same. Pitched keys get no pitch jitter.
 * - Unpitched keys: the cue's rate is kept, with a small random pitch jitter (jitterCents).
 * - Every sound gets a small random gain jitter, and all of them go through one bus with a
 *   compressor acting as a safety limiter, so stacked voices do not clip.
 * - Keys missing from the bank play their fallback buffer (the synth render), as before.
 *
 * The bank is read on every play, so filling it after start-up upgrades the sounds in place.
 * Imports nothing outside engine/core.
 */
import type { SfxDriver } from './sfx.ts';

export type SampleKeySpec = {
  /** Pitch a cue rate of 1 means; present only for pitched keys. */
  rootHz?: number;
  jitterCents: number;
  takes: ReadonlyArray<{ file: string; anchorHz?: number }>;
};

export type SampleTake = { buffer: AudioBuffer; anchorHz?: number };
export type SampleEntry = { rootHz?: number; jitterCents: number; takes: SampleTake[] };
export type SampleBank = Record<string, SampleEntry>;

export type SampleDriverOptions = {
  /** Random gain variation per play, ± this many dB. */
  gainJitterDb?: number;
  rng?: () => number;
};

/**
 * Pitched keys rotate through every take whose anchor lies within this many semitones of the nearest one,
 * so a note with a single exact take (most piece notes) still varies between plays. The asked pitch is
 * always exact; only the take changes. Kept small so a take is never stretched far from its recording.
 */
export const ROUND_ROBIN_SPREAD_SEMITONES = 3;
/** Round-robin never stretches a take further than this, unless no take is closer (then only the nearest plays). */
export const MAX_ROUND_ROBIN_STRETCH_SEMITONES = 5;

/** Pure choice of take and playback rate (exported for tests). */
export function pickTake(
  entry: SampleEntry,
  rate: number,
  last: number | undefined,
  rng: () => number,
): { index: number; playbackRate: number } {
  const all = entry.takes.map((_, i) => i);
  let candidates = all;
  let target = 0;
  if (entry.rootHz !== undefined) {
    target = entry.rootHz * rate;
    const dist = (i: number) => Math.abs(Math.log2(target / (entry.takes[i].anchorHz ?? entry.rootHz!)));
    const best = Math.min(...all.map(dist));
    const reach = Math.max(best, MAX_ROUND_ROBIN_STRETCH_SEMITONES / 12) + 1e-6;
    candidates = all.filter((i) => dist(i) - best <= ROUND_ROBIN_SPREAD_SEMITONES / 12 + 1e-6 && dist(i) <= reach);
  }
  const fresh = candidates.filter((i) => i !== last);
  const pool = fresh.length > 0 ? fresh : candidates;
  const index = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
  if (entry.rootHz !== undefined) {
    return { index, playbackRate: target / (entry.takes[index].anchorHz ?? entry.rootHz) };
  }
  const cents = entry.jitterCents * (2 * rng() - 1);
  return { index, playbackRate: rate * 2 ** (cents / 1200) };
}

export function sampleSfxDriver(
  ctx: AudioContext,
  bank: SampleBank,
  fallback: Partial<Record<string, AudioBuffer>>,
  options: SampleDriverOptions = {},
): SfxDriver {
  const rng = options.rng ?? Math.random;
  const gainJitterDb = options.gainJitterDb ?? 0;
  const lastTake = new Map<string, number>();
  const phraseVoices = new Set<{ source: AudioBufferSourceNode; gain: GainNode }>();
  let bus: AudioNode | undefined;

  const output = (): AudioNode => {
    if (bus) return bus;
    const input = ctx.createGain();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.knee.value = 6;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.25;
    input.connect(limiter);
    limiter.connect(ctx.destination);
    bus = input;
    return bus;
  };

  const start = (buffer: AudioBuffer, playbackRate: number, volume: number, phrase = false): number => {
    const out = output();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = playbackRate;
    const gain = ctx.createGain();
    gain.gain.value = volume * 10 ** ((gainJitterDb * (2 * rng() - 1)) / 20);
    source.connect(gain);
    gain.connect(out);
    const voice = { source, gain };
    if (phrase) phraseVoices.add(voice);
    source.onended = () => {
      phraseVoices.delete(voice);
      source.disconnect();
      gain.disconnect();
    };
    try {
      source.start();
    } catch (err) {
      phraseVoices.delete(voice);
      source.disconnect();
      gain.disconnect();
      throw err;
    }
    return (buffer.duration * 1000) / Math.max(0.01, playbackRate);
  };

  return {
    isLocked: () => ctx.state !== 'running',
    has: (key) => (bank[key]?.takes.length ?? 0) > 0 || fallback[key] !== undefined,
    play: (key, config) => {
      const phrase = config.phrase === true;
      const entry = bank[key];
      if (entry && entry.takes.length > 0) {
        const { index, playbackRate } = pickTake(entry, config.rate, lastTake.get(key), rng);
        lastTake.set(key, index);
        return start(entry.takes[index].buffer, playbackRate, config.volume, phrase);
      }
      const buffer = fallback[key];
      return buffer ? start(buffer, config.rate, config.volume, phrase) : 0;
    },
    fadeOutPhrases: (fadeMs) => {
      if (phraseVoices.size === 0) return;
      const now = ctx.currentTime ?? 0;
      const fadeSec = Math.max(0, fadeMs) / 1000;
      const end = now + fadeSec;
      const voices = [...phraseVoices];
      phraseVoices.clear();
      for (const { source, gain } of voices) {
        const param = gain.gain;
        const cur = param.value;
        param.cancelScheduledValues?.(now);
        param.setValueAtTime?.(cur, now);
        if (fadeSec > 0 && typeof param.linearRampToValueAtTime === 'function') {
          param.linearRampToValueAtTime(0, end);
        } else {
          param.value = 0;
        }
        try {
          source.stop?.(end);
        } catch {
          // Voice may already have stopped.
        }
      }
    },
  };
}

/** decodeAudioData in both its promise and its callback form (older Safari); rejects an empty result. */
function decode(ctx: BaseAudioContext, data: ArrayBuffer): Promise<AudioBuffer> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const ok = (b: AudioBuffer | null | undefined) => {
      if (settled) return;
      settled = true;
      if (b && typeof b.duration === 'number') resolve(b);
      else reject(new Error('empty audio buffer'));
    };
    const fail = (err: unknown) => {
      if (settled) return;
      settled = true;
      reject(err);
    };
    try {
      const p = ctx.decodeAudioData(data, ok, fail) as Promise<AudioBuffer> | undefined;
      if (p && typeof p.then === 'function') p.then(ok, fail);
    } catch (err) {
      fail(err);
    }
  });
}

type FetchLike = (url: string) => Promise<{ ok: boolean; arrayBuffer(): Promise<ArrayBuffer> }>;

/**
 * Fetches and decodes every take; a file that fails is skipped, a key with no take left is left out.
 * `onKey` hears about each key as soon as its takes are ready, so one slow file holds back only its key.
 */
export async function loadSampleBank(
  ctx: BaseAudioContext,
  specs: Partial<Record<string, SampleKeySpec>>,
  baseUrl: string,
  fetchFn: FetchLike,
  onKey?: (key: string, entry: SampleEntry) => void,
): Promise<SampleBank> {
  const out: SampleBank = {};
  await Promise.all(
    Object.entries(specs).map(async ([key, spec]) => {
      if (!spec) return;
      const takes = await Promise.all(
        spec.takes.map(async (t): Promise<SampleTake | null> => {
          try {
            const res = await fetchFn(baseUrl + t.file);
            if (!res.ok) return null;
            const buffer = await decode(ctx, await res.arrayBuffer());
            return t.anchorHz !== undefined ? { buffer, anchorHz: t.anchorHz } : { buffer };
          } catch {
            return null;
          }
        }),
      );
      const ok = takes.filter((t): t is SampleTake => t !== null);
      if (ok.length > 0) {
        out[key] = { ...(spec.rootHz !== undefined ? { rootHz: spec.rootHz } : {}), jitterCents: spec.jitterCents, takes: ok };
        onKey?.(key, out[key]);
      }
    }),
  );
  return Object.fromEntries(Object.keys(specs).filter((k) => out[k]).map((k) => [k, out[k]]));
}
