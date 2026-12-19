# Third-party notices

The proprietary license in `LICENSE` covers only code and assets created by or for Nozvi. The components below keep their own licenses.

| Component | Use | License |
| --- | --- | --- |
| [Phaser](https://phaser.io) 3.90.0 | Game engine (bundled in the web build) | MIT |
| [Capacitor](https://capacitorjs.com) (`@capacitor/*`) | Android shell | MIT |
| Baloo 2, Be Vietnam Pro, Cormorant Garamond, Unbounded (`public/fonts/`); Outfit (`src/engine/core/boot/studioIntro/fonts/`) | UI and display fonts | SIL Open Font License 1.1 |
| Sound effects (`public/audio/sfx/`) | Gameplay and UI sounds, generated with ElevenLabs Sound Effects on a paid plan (2026-12-15), edited and tuned by Nozvi; prompts and settings in `docs/testing/audio/elevenlabs-*/manifest.json` | ElevenLabs terms for paid-plan outputs: use inside the game; not redistributable as standalone files |

Full license texts are available in each package under `node_modules/<package>/LICENSE` and from the font authors' distributions. Keep this file up to date when adding dependencies or bundled assets.
