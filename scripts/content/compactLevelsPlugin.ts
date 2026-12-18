import type { Plugin } from 'vite';
import { compactLevelDocument } from '../../src/content/cellRuns.ts';

/** Authored campaign level documents (not the studio's or other JSON). */
const LEVEL_JSON = /[\\/]src[\\/]content[\\/]levels[\\/][^\\/]+\.json$/;

/**
 * Ships the level documents with their cell lists as row runs (`src/content/cellRuns.ts`):
 * about 2.6 MB less in the boot chunk. Runs before Vite's JSON plugin and hands it JSON, so the
 * module is still a plain JSON module. Dev server, build and tests all see the compact form;
 * `loadLevel` expands it.
 */
export function compactLevelsPlugin(): Plugin {
  return {
    name: 'nozvi:compact-levels',
    enforce: 'pre',
    transform(code, id) {
      if (!LEVEL_JSON.test(id.split('?')[0])) return null;
      return { code: JSON.stringify(compactLevelDocument(JSON.parse(code))), map: null };
    },
  };
}
