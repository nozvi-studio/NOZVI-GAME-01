import type { Level, PuzzleState } from '../../domain/model.ts';
import type { SfxKey } from '../../content/audio/index.ts';
import type { AudioCue, SfxPort } from '../../engine/core/audio/sfx.ts';
import type { AudioServices } from '../audio/audioServices.ts';
import { AUDIO_TOKENS } from '../designTokens.ts';
import type { FeedbackEvent } from './feedbackEvents.ts';

/**
 * Semitones above C5 handed to the pieces in turn: C minor pentatonic over one octave
 * (C, E♭, F, G, B♭, C). The level music is in C minor, and these five notes cannot clash with it
 * or with each other, whatever order the pieces are handled in. One octave keeps every piano take
 * close to its recorded pitch.
 */
export const PIECE_NOTES: readonly number[] = [0, 3, 5, 7, 10, 12];

const rateOf = (semitones: number) => 2 ** (semitones / 12);

/** Semitones of the note a piece plays everywhere: lift, set down, lock in, hand back. */
export function pieceSemitones(level: Level, pieceId: string): number {
  const index = Math.max(0, level.pieces.findIndex((p) => p.id === pieceId));
  return PIECE_NOTES[index % PIECE_NOTES.length];
}

/** Pieces resting on the board (anchor or grid point), right or not. Not what the match bar counts. */
export function snappedCount(state: PuzzleState): number {
  return Object.values(state.pieces).filter((p) => p.kind === 'snapped' || p.kind === 'placed').length;
}

const cue = (key: SfxKey, volume: number, rate = 1, delayMs = 0): AudioCue => ({ key, rate, volume, delayMs });

/**
 * One transition's events → sound cues (spec G §3.3). Every piece sound is the kalimba at that piece's own note:
 * a light touch when it is lifted, a short note when set down short of its target, a ringing note
 * and a soft echo of it when it locks onto the target, the note an octave below when it is handed back. A `reset` swallows the
 * per-piece `return`s, and linked rotation (several `rotate` events in one press) ticks once.
 */
export function audioCues(events: readonly FeedbackEvent[], ctx: { level: Level }): AudioCue[] {
  const c = AUDIO_TOKENS.cues;
  const reset = events.some((e) => e.type === 'reset');
  const note = (pieceId: string) => rateOf(pieceSemitones(ctx.level, pieceId));
  const out: AudioCue[] = [];
  let rotateTicked = false;
  for (const event of events) {
    switch (event.type) {
      case 'lift':
        out.push(cue('kalimba', c.lift, note(event.pieceId)));
        break;
      case 'snap':
        if (event.onTarget) {
          out.push(cue('kalimba-ring', c.snap, note(event.pieceId)));
          out.push(cue('kalimba-ring', c.snap * c.echo, note(event.pieceId), AUDIO_TOKENS.echoDelayMs));
        } else {
          out.push(cue('kalimba', c.place, note(event.pieceId)));
        }
        break;
      case 'settle-temporary':
        out.push(cue('kalimba', c.settle, note(event.pieceId)));
        break;
      case 'return':
        if (!reset) out.push(cue('kalimba', c.return, note(event.pieceId) / 2));
        break;
      case 'rotate':
        if (!rotateTicked) out.push(cue('tick', c.rotate, c.rotateRate));
        rotateTicked = true;
        break;
      case 'rotate-blocked':
        out.push(cue('thud', c.rotateBlocked));
        break;
      case 'overlap-hollow':
        out.push(cue('hollow', c.overlap, 1, AUDIO_TOKENS.overlapDelayMs));
        break;
      case 'overlap-revive':
        out.push(cue('shimmer', c.overlap, 1, AUDIO_TOKENS.overlapDelayMs));
        break;
      case 'reset':
        out.push(cue('swish', c.reset));
        break;
      case 'won':
        // The chord belongs to the victory timeline (playVictoryAudio)
        break;
    }
  }
  return out;
}

/**
 * Victory: a short soft piano phrase that only gets quieter, closing on a rolled C–G–B♭–D chord
 * (AUDIO_TOKENS.victoryOutros). Each note is the ringing piano at its own pitch; `variant` picks
 * one of the phrases, so endings do not repeat level after level.
 */
export function victoryCues(variant = 0): AudioCue[] {
  const outros = AUDIO_TOKENS.victoryOutros;
  const outro = outros[((variant % outros.length) + outros.length) % outros.length];
  return [...outro.phrase, ...outro.chord].map(([semitones, atMs, gain]) => ({
    ...cue('kalimba-ring', AUDIO_TOKENS.cues.victory * gain, rateOf(semitones), atMs),
    phrase: true,
  }));
}

export function playFeedbackAudio(sfx: SfxPort, events: readonly FeedbackEvent[], level: Level): void {
  sfx.play(audioCues(events, { level }));
}

/** The music only steps aside for a victory sound that plays: with effects off it carries on at full level. */
let outroTurn = 0;

export function playVictoryAudio(audio: AudioServices): void {
  if (!audio.sfx.isEnabled()) return;
  audio.music.duck(AUDIO_TOKENS.duck.level, AUDIO_TOKENS.duck.holdMs);
  audio.sfx.play(victoryCues(outroTurn++));
}
