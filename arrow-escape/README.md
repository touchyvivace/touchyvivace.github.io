# Arrow Escape

A puzzle game with 1,500 levels. Tap an arrow to send it off the sign; it only leaves if the way ahead is clear.

Play: https://touchyvivace.github.io/arrow-escape/

Plain JavaScript modules and Canvas 2D. There is no build step: serve this folder with any static server.

| File | What it does |
| --- | --- |
| `src/engine.js` | Rules, level generator, solver, difficulty measure |
| `src/levels.js` | The generator seed chosen for each level |
| `src/palette.js` | Arrow palettes, outlines, colour assignment |
| `src/stage.js` | Drawing and animation |
| `src/app.js` | Screens, input, scoring, progression |
| `src/save.js` | Saved progress (in the browser) |
| `src/audio.js` | Synthesised sounds |

## Checking the levels

`npm run check` rebuilds every level and tests that it is solvable, unique and the same each time, that average difficulty rises by route, and that touching arrows never share a colour.

`npm run search` picks new seeds. Run it after changing the generator, then run the check. It changes the levels players see.

Font: Overpass, SIL Open Font License 1.1 (`src/overpass-LICENSE.txt`).
