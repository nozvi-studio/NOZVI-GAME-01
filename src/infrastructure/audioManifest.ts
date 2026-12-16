/**
 * Music only.
 *
 * Sound effects are not here: see src/content/audio/sfxFiles.ts and NOTICE.md.
 * The tracks below live in public/audio/; which level plays which is in
 * src/presentation/audio/tracks.ts.
 */

export type TrackId = 'music-sky' | 'music-stele' | 'music-ch1';
export const TRACK_IDS: readonly TrackId[] = ['music-sky', 'music-stele', 'music-ch1'];

export type AudioLicense = 'CC0-1.0' | 'Pixabay' | 'Suno-Pro-Commercial';
export const AUDIO_LICENSES: readonly AudioLicense[] = ['CC0-1.0', 'Pixabay', 'Suno-Pro-Commercial'];

export type MusicAsset = {
  id: TrackId;
  files: readonly string[];
  source: { title: string; author: string; url: string; license: AudioLicense };
};

/**
 * Fill both rows from what the reviewer supplies (index stop point 2):
 * the real title, author, page URL and licence, and the file names they
 * placed in public/audio/. Tracks ship as .m4a (AAC), which plays in
 * Chrome, Safari/iOS and the Android WebView.
 * The source fields are intentionally blank until Task 9b supplies them.
 */
export const MUSIC_ASSETS: readonly MusicAsset[] = [
  {
    id: 'music-sky',
    files: ['music-sky.m4a'],
    source: {
      title: 'Starry Arpeggio',
      author: 'Suno AI',
      url: 'https://suno.com',
      license: 'Suno-Pro-Commercial',
    },
  },
  {
    id: 'music-stele',
    files: ['music-stele.m4a'],
    source: {
      title: 'Meditative Silence',
      author: 'Suno AI',
      url: 'https://suno.com',
      license: 'Suno-Pro-Commercial',
    },
  },
  {
    // Chapter I. E♭ major / C minor, 4:13 (measured 2026-12-16, docs/design/music-suno-plan.md).
    id: 'music-ch1',
    files: ['music-ch1.m4a'],
    source: {
      title: 'Observatory at Dawn',
      author: 'Suno AI',
      url: 'https://suno.com',
      license: 'Suno-Pro-Commercial',
    },
  },
];

export function musicUrls(id: TrackId): string[] {
  const asset = MUSIC_ASSETS.find((a) => a.id === id);
  return asset ? asset.files.map((file) => `audio/${file}`) : [];
}
