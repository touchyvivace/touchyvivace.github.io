# Yang 108 for Quest

Life-size Yang-style 108 form teacher for Meta Quest 3, in mixed reality or VR, in English and Thai. Plain WebXR, no build step.

- `main.js` session, placement of the teachers, timing, hand matching
- `sifu.js`, `sifu/` the human teacher: skinned mesh, textures, and how the bones follow the choreography
- `figure.js` the glow and solid bodies
- `scene.js` courtyard and floor guide
- `panel.js`, `strings.js` control panel and its text
- `engine-en.js`, `engine-th.js` choreography and skeleton solver, extracted from the web trainer
- `vendor/` three.js r186 (MIT), `fonts/` Sarabun and Noto Sans TC (SIL Open Font License)
- The teacher's body and skin are built from MakeHuman data released as CC0; clothes, hair and beard were made for this app
