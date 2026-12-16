import { describe, expect, test } from 'vitest';
import { loadSampleBank, pickTake, sampleSfxDriver } from '../src/engine/core/audio/sampleSfxDriver.ts';
import type { SampleBank } from '../src/engine/core/audio/sampleSfxDriver.ts';

const buffer = (seconds: number) => ({ duration: seconds }) as AudioBuffer;

function fakeContext(state: AudioContextState = 'running') {
  const started: Array<{ buffer: AudioBuffer | null; rate: number; gain: number }> = [];
  const disconnected: string[] = [];
  let lastGain = { gain: { value: 1 } };
  const ctx = {
    state,
    destination: { id: 'destination' },
    createGain() {
      const node = { gain: { value: 1 }, connect() {}, disconnect() { disconnected.push('gain'); } };
      lastGain = node;
      return node;
    },
    createDynamicsCompressor() {
      const param = () => ({ value: 0 });
      return { threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), connect() {} };
    },
    createBufferSource() {
      const node = {
        buffer: null as AudioBuffer | null,
        playbackRate: { value: 1 },
        onended: null as null | (() => void),
        connect() {},
        disconnect() { disconnected.push('source'); },
        start() {
          started.push({ buffer: node.buffer, rate: node.playbackRate.value, gain: lastGain.gain.value });
        },
      };
      return node;
    },
  };
  return { ctx: ctx as unknown as AudioContext, started, disconnected };
}

const C5 = 523.25;
const pitched = (anchors: number[]) => ({
  rootHz: C5,
  jitterCents: 0,
  takes: anchors.map((anchorHz) => ({ buffer: buffer(2), anchorHz })),
});

describe('pickTake', () => {
  test('pitched: chooses the anchor nearest the target and plays it at the exact pitch', () => {
    const entry = pitched([349.23, 698.46, 783.99]);
    const rate = 2 ** (7 / 12); // G5 above the C5 root
    const { index, playbackRate } = pickTake(entry, rate, undefined, () => 0.5);
    expect(index).toBe(2);
    expect(C5 * rate).toBeCloseTo(783.99 * playbackRate, 1);
  });

  test('pitched: never shifts further than needed (C4 from F4 is 5 semitones down)', () => {
    const entry = pitched([349.23, 698.46]);
    const { index, playbackRate } = pickTake(entry, 0.5, undefined, () => 0.5);
    expect(index).toBe(0);
    expect(12 * Math.log2(playbackRate)).toBeCloseTo(-5, 1);
  });

  test('pitched: takes on the same anchor rotate and never repeat back to back', () => {
    const entry = pitched([349.23, 349.23, 349.23]);
    let last: number | undefined;
    for (let i = 0; i < 20; i++) {
      const { index } = pickTake(entry, 349.23 / C5, last, Math.random);
      expect(index).not.toBe(last);
      last = index;
    }
  });

  test('pitched: no pitch jitter even when the rng is at its extremes', () => {
    const entry = { ...pitched([523.25]), jitterCents: 40 };
    expect(pickTake(entry, 1, undefined, () => 0).playbackRate).toBeCloseTo(1, 6);
    expect(pickTake(entry, 1, undefined, () => 0.999).playbackRate).toBeCloseTo(1, 6);
  });

  test('unpitched: rate is kept, with pitch jitter inside the stated cents', () => {
    const entry = { jitterCents: 40, takes: [{ buffer: buffer(0.2) }, { buffer: buffer(0.2) }] };
    for (const r of [0, 0.25, 0.5, 0.999]) {
      const { playbackRate } = pickTake(entry, 1.05, 0, () => r);
      expect(Math.abs(1200 * Math.log2(playbackRate / 1.05))).toBeLessThanOrEqual(40.001);
    }
    expect(pickTake(entry, 1, 0, () => 0.5).index).toBe(1);
  });
});

describe('sampleSfxDriver', () => {
  const bank = (): SampleBank => ({ tick: { jitterCents: 0, takes: [{ buffer: buffer(0.1) }] } });

  test('has() covers loaded keys and synth fallback keys', () => {
    const { ctx } = fakeContext();
    const driver = sampleSfxDriver(ctx, bank(), { thud: buffer(0.3) });
    expect(driver.has('tick')).toBe(true);
    expect(driver.has('thud')).toBe(true);
    expect(driver.has('bell')).toBe(false);
  });

  test('a key loaded later replaces its fallback (the bank is read on every play)', () => {
    const { ctx, started } = fakeContext();
    const live: SampleBank = {};
    const fallback = buffer(0.3);
    const driver = sampleSfxDriver(ctx, live, { tick: fallback });
    driver.play('tick', { rate: 1, volume: 1 });
    expect(started[0].buffer).toBe(fallback);
    Object.assign(live, bank());
    driver.play('tick', { rate: 1, volume: 1 });
    expect(started[1].buffer).not.toBe(fallback);
  });

  test('play() returns the length in ms for the chosen rate; gain jitter stays within ±1 dB', () => {
    const { ctx, started } = fakeContext();
    const driver = sampleSfxDriver(ctx, bank(), {}, { gainJitterDb: 1, rng: () => 0 });
    expect(driver.play('tick', { rate: 2, volume: 0.5 })).toBeCloseTo(50, 3);
    expect(20 * Math.log10(started[0].gain / 0.5)).toBeCloseTo(-1, 3);
  });

  test('isLocked() follows the context state; nodes are released when a sound ends', () => {
    expect(sampleSfxDriver(fakeContext('suspended').ctx, {}, {}).isLocked()).toBe(true);
    const { ctx, disconnected } = fakeContext();
    const sources: Array<{ onended: null | (() => void) }> = [];
    const create = ctx.createBufferSource.bind(ctx);
    (ctx as unknown as { createBufferSource: () => unknown }).createBufferSource = () => {
      const s = create() as unknown as { onended: null | (() => void) };
      sources.push(s);
      return s;
    };
    sampleSfxDriver(ctx, bank(), {}).play('tick', { rate: 1, volume: 1 });
    sources[0].onended?.();
    expect(disconnected).toEqual(['source', 'gain']);
  });
});

describe('loadSampleBank', () => {
  test('reports each key as soon as it is ready, so a slow file does not hold back the others', async () => {
    let release: () => void = () => {};
    const slow = new Promise<void>((r) => { release = r; });
    const fetchFn = async (url: string) => {
      if (url.endsWith('slow.wav')) await slow;
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(2) };
    };
    const ready: string[] = [];
    const done = loadSampleBank(
      { decodeAudioData: async () => buffer(1) } as unknown as BaseAudioContext,
      { tick: { jitterCents: 0, takes: [{ file: 'fast.wav' }] }, thud: { jitterCents: 0, takes: [{ file: 'slow.wav' }] } },
      '',
      fetchFn,
      (key) => ready.push(key),
    );
    await new Promise((r) => setTimeout(r, 0));
    expect(ready).toEqual(['tick']);
    release();
    await done;
    expect(ready).toEqual(['tick', 'thud']);
  });

  test('a decoder that answers through callbacks only (old Safari) still works; an empty result is skipped', async () => {
    const callbackOnly = {
      decodeAudioData(data: ArrayBuffer, ok: (b: AudioBuffer) => void) {
        ok(data.byteLength > 0 ? buffer(1) : (undefined as unknown as AudioBuffer));
        return undefined;
      },
    } as unknown as BaseAudioContext;
    const fetchFn = async (url: string) => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(url === 'a.wav' ? 2 : 0) });
    const out = await loadSampleBank(callbackOnly, { tick: { jitterCents: 0, takes: [{ file: 'a.wav' }, { file: 'b.wav' }] } }, '', fetchFn);
    expect(out.tick.takes).toHaveLength(1);
  });

  const ctx = {
    decodeAudioData: async (data: ArrayBuffer) => {
      if (data.byteLength === 0) throw new Error('bad file');
      return buffer(data.byteLength);
    },
  } as unknown as BaseAudioContext;

  test('loads every take, keeps anchors, and skips files that fail', async () => {
    const fetchFn = async (url: string) => {
      if (url.endsWith('missing.wav')) return { ok: false, arrayBuffer: async () => new ArrayBuffer(0) };
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(url.endsWith('bad.wav') ? 0 : 3) };
    };
    const out = await loadSampleBank(
      ctx,
      {
        kalimba: { rootHz: C5, jitterCents: 0, takes: [{ file: 'k1.wav', anchorHz: 349.23 }, { file: 'bad.wav', anchorHz: 1 }] },
        thud: { jitterCents: 40, takes: [{ file: 'missing.wav' }] },
      },
      'audio/sfx/',
      fetchFn,
    );
    expect(Object.keys(out)).toEqual(['kalimba']);
    expect(out.kalimba.takes).toHaveLength(1);
    expect(out.kalimba.takes[0].anchorHz).toBe(349.23);
    expect(out.kalimba.rootHz).toBe(C5);
  });
});
