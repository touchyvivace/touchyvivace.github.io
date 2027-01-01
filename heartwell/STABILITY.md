# Heartwell version 10: the VR freeze

## Root cause
1. An Ember brazier fires a homing fireball. If its target died in the same step, before the fireball had moved, the code set only one of its three speeds. The other two were undefined, so the next step gave it an invalid position.
2. The 3D sound that follows each shot passed that position to the browser's audio engine, which throws "The provided float value is non-finite".
3. three.js r170 runs the game's frame and only then requests the next one. An uncaught error therefore ends the loop for good. In a headset that is a frozen picture.

It needs a kill at exactly the wrong moment, so it became likelier with more braziers and more foes: "after playing for a while".

Reproduced on version 9 in an emulated Quest 3, in two realms. In an ordinary run it drew 3 frames in 12 seconds after the error.

## What was ruled out
Memory did not grow without limit in version 9: about 105 MB, level, over 60 simulated minutes. Event listeners, shots, zones, foes and particles were also steady. One small leak was real: each change of character looks kept its old textures.

## Fixes
| Area | Change |
|---|---|
| The bug | The fireball always gets a full direction. Shots, sounds, particles and beams refuse invalid numbers |
| Frame loop | Battle, effects, view, figures, sound, panels and drawing each run in their own guard. Repeated faults clear shots and effects, never towers, gold or life |
| WebXR loop | An error anywhere in a headset frame still requests the next frame |
| Interruptions | The battle pauses when the headset menu opens or the headset comes off. Sound stops and returns |
| Tracking loss | The black fade between views no longer waits for ever for tracking |
| Lost graphics context | Progress is saved, a message is shown, and the picture is restored without a reload |
| Checkpoints | The battle is saved between waves. "Continue it" appears in the menu after a crash or reload |
| Stutter | All 45 tower shapes and their shaders are prepared before battle. Hidden boards are not drawn, visible ones less often. Only the used part of each buffer is uploaded |
| Memory | Bone textures and materials are released when looks change |
| Adaptive quality | Six steps: picture scale 100% to 70%, then fewer effects and plants, then 72 Hz |
| Record | Settings, Health report: one row a headset minute, plus every fault, stall and interruption. Kept in the browser only |

Enemies, shots, particles and effects were already pooled and drawn as instances, so that part needed no rewrite.

## Results
Simulated: emulated Quest 3 in desktop Chrome with a software graphics driver, 60 game minutes at 72 steps a second, run faster than real time. Most frames ran all game code without drawing.

| 60 simulated minutes | Version 9 | Version 10 |
|---|---|---|
| Frames that threw an error | 1,299 (the first would freeze a real headset) | 0 |
| Memory, minute 16 to 60 | 100 to 105 MB (to minute 53) | 104 to 107 MB |
| Textures | 20 to 21 | 21 |
| View switches, spells cast | 150, 3,000 (to minute 53) | 169, 3,371 |

- Fault injection: 17 of 17 checks pass (invalid shot, errors in sound, effects, battle data and drawing, lost context in the headset, look away and return, second session, reload mid battle).
- 120 look changes: mesh and texture counts identical before and after.
- Drawing: 98 to 136 draw calls, 450,000 to 590,000 triangles for both eyes in a busy battle.

## Not tested
Nothing here ran on a real Meta Quest 3. Frame rate, heat, real graphics memory and the 60-minute wear test still need the headset. The health report is there to record exactly that.

## Version 11 (30 December 2026)

- Fifteen towers and fixed building sites. Simulated headset soak: 60 minutes, 0 errors, memory level at about 133 MB (version 10: 106 MB, the rest is the new tower models and sounds). The final build ran a further 20 minutes with 0 guarded faults.
- All 17 fault-injection checks pass.
- Fixed: the last boss could be pulled back for ever a few steps short of the Heartwell, calling sorcerers without end.
- Fixed: a healer held by summoned guards could stall a wave for ever. Held foes now push past after 15 seconds.
- Battles saved by version 10 load: towers move to the nearest free sites, and any left over are paid back in gold.

## Version 12 (1 January 2027)

- Tower control: a third mode beside command and hero. Simulated headset soak (emulated headset, software rendering) of 60 minutes on a near-final build, and 20 minutes on the final build, cycling all three modes: 0 errors, 0 guarded faults, memory level at about 138 MB (version 11: 133 MB).
- All 17 earlier fault-injection checks pass. Of 16 new ones for tower control, 15 pass; the other, which counts frames just after the headset comes off, reports a failure because the test machine draws only about 2 frames a second. A separate run showed the picture does keep drawing. Covered: a failing weapon puts the player back on the ground and the battle goes on, as do a vanished tower, a headset taken off inside a tower, and a victory from inside one.
- 44 entries and exits leave no meshes behind.
- Draw calls inside a tower: about 160, against about 150 over the table and 130 on foot.


- 1 January 2027, fix: pointing at a tower card in the build panel made the row jump and flicker. Details now sit above the cards, which stay still. Checked with real mouse movement at three window sizes and by touch on a phone layout.

## Version 13 (1 January 2027)

- PixiJS 8.24 draws a flat-screen layer on desktop and phone: field chart, damage numbers, coins, threat arrows, hit marks, embers. It shares the 3D picture's WebGL context and frame, so there is no second canvas or loop. All moving pieces come from two fixed pools (440 particles) on one 512 by 256 texture. Add `?pixi=0` to the address to compare without it.
- Measured on software rendering, before and after: script time per frame 1.5 ms and 1.8 to 2.1 ms, memory 12.6 and 14.7 MB, draw calls about the same. On an Apple M4 at 2048 by 1536, a whole frame went from 16.2 to 16.9 ms in command and 11.8 to 12.8 ms as a hero (the test waits for the GPU, so these read higher than normal play). This is a visual gain at a small cost, not a speed gain. 30 simulated minutes: 0 faults, memory level.
- Not used in headsets. A trial that painted the headset boards with PixiJS cut script time per repaint from 7.8 to 1.8 ms, but the first repaint took 64 ms against 16 ms and total time on software rendering was over three times higher, so the boards stay as they were. Quest Browser does not download PixiJS.
- If PixiJS fails to load or draw, or the graphics are reset, the layer leaves, the battle goes on and the 3D numbers return. All of these were tested.
