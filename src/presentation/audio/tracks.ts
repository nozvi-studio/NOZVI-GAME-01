import { chapterOfLevelId } from '../../content/chapters.ts';
import type { TrackId } from '../../infrastructure/audioManifest.ts';
import type { SceneKey } from '../transitions/director.ts';

/**
 * Track per chapter (docs/design/music-suno-plan.md); chapters not listed play music-stele.
 * Owner, 2026-12-16: two tracks for three chapters for now — I and II share "Observatory at Dawn",
 * III keeps music-stele. Every track is in a key that holds the piano effects' notes (C D E♭ F G B♭).
 */
export const CHAPTER_TRACKS: Readonly<Partial<Record<number, TrackId>>> = { 1: 'music-ch1', 2: 'music-ch1' };

/** Spec G §3.6: Menu and Map share the sky track; a level plays its chapter's track. */
export function trackFor(scene: SceneKey, data?: object): TrackId {
  if (scene !== 'PlayScene') return 'music-sky';
  const level = (data ?? {}) as { levelId?: unknown; chapter?: unknown };
  const chapter =
    typeof level.chapter === 'number'
      ? level.chapter
      : typeof level.levelId === 'string'
        ? chapterOfLevelId(level.levelId)
        : undefined;
  return (chapter !== undefined && CHAPTER_TRACKS[chapter]) || 'music-stele';
}
