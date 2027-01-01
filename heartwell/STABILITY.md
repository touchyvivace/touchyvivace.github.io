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
