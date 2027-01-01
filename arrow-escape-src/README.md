# Arrow Escape (source)

Play: https://touchyvivace.github.io/arrow-escape/

An installable puzzle game with 1,500 levels that plays offline. This folder is the source. `npm run build` writes the site to `../arrow-escape`, which GitHub Pages serves, so commit both.

## Work on it

```
npm install
npm run dev          # http://localhost:5173/arrow-escape/
npm test             # levels, palettes, saves
npm run build        # type-check and write ../arrow-escape
npm run e2e          # browser tests against the build
npm run check        # all of the above
```

Set `CHROME=/path/to/chrome` to use an installed browser; otherwise run `npx playwright install chromium` once.

## Release

1. Raise `version` in `package.json`.
2. `npm run check`
3. Commit both folders and push to `main`.

Players get the new version in the background and choose when to switch. A puzzle in progress is never reloaded.

## Where things are

| File | What it does |
| --- | --- |
| `src/engine.ts` | Rules, level generator, solver, difficulty measure |
| `src/levels.ts` | The generator seed chosen for each level |
| `src/palette.ts` | Arrow palettes, outlines, colour assignment |
| `src/stage.ts` | Canvas drawing, animation, automatic quality |
| `src/app.ts` | Screens, input, scoring, progression |
| `src/save.ts` | IndexedDB (Dexie), migrations, merge, backup files |
| `src/awards.ts` | Achievements |
| `src/extras.ts` | Settings, awards, backup and install cards, loaded on demand |
| `src/pwa.ts` | Service worker, updates, installation |
| `src/audio.ts` | Synthesised sounds |

## Changing saved data

- New shape: raise `SAVE_VERSION` in `save.ts` and add a step to `MIGRATIONS`. Old backups go through the same steps.
- New table or index: add `this.version(2).stores(...).upgrade(...)` in `GameDB` and keep version 1.

## Changing the generator

`npm run search` picks new seeds. This changes the levels players see, and `tests/levels.test.ts` fails on purpose until its fingerprint is updated.

Font: Overpass, SIL Open Font License 1.1 (`public/overpass-LICENSE.txt`).
