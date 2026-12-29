# Apex Fire · Monster Rift
Original session-only solo PvE mode, independent of BR/CS and online rank/inventory/account state. A volcanic 3D ruin uses textured original architecture, a lava moat, ancient carved stone rings, six collision-aligned pillars, actual CC0 rock-face scenery and an original animated field-operator rig. Five escalating levels feature 14 monsters across five original elemental silhouettes; attacks are visibly marked before impact, with fire, chain-lightning and dodge abilities. Clearing levels awards +24% base spell power, +10 max HP and up to +35 HP healing. Character spell gestures use the existing rig and original procedural motion; no weapon behavior or copyrighted music is reproduced.

## Controls
Desktop: WASD/arrows, Q/1 fire, E/2 chain lightning, Space dodge, Escape pause. Mobile: on-screen joystick and direct fire/lightning/dodge buttons. Spell targeting automatically selects the nearest available monster within range. Keep moving, leave hostile telegraph circles before impact, and use both spells. The Rift ends after five levels; restart is explicit.

## Reused assets and notice
- Player: existing original procedural `/web-assets/phantom-studio-07c3fe85b3ed8e65.glb` (the original studio operator, not a guaranteed match to the lobby-selected outfit). Six embedded clips, four skinned meshes; idle/stride and custom upper-body spell gestures.
- Red Sandstone Wall CC0, Amal Kumar, Poly Haven: `fort-stone-diff-a0850353c69b7868.jpg`, `fort-stone-normal-eef2387b3956c2d1.jpg`, `fort-stone-rough-f4dd3817ad144142.jpg`, already bundled in Apex Fire. <https://polyhaven.com/a/red_sandstone_wall>
- Rock Face 02 CC0, Dario Barresi and Rico Cilliers, Poly Haven: existing `ph-rock-face-lod-2a3bc71889a831a9.glb`, photogrammetric outer cliffs beyond collision boundary. <https://polyhaven.com/a/rock_face_02>
- All new monster models, effects and arena architecture are original procedural code. No new external assets or music.
- Renderer and importer: Three.js 0.187.0, MIT; existing `graphics-lab-three-MIT.txt` is identical to package license. Retain that notice and project `ASSET_CREDITS.md`.

## Build and validation
Source: `monster-rift-source.mjs` and `rift-rules.mjs`; standalone page `monster-rift.html`; prebundled runtime `web-assets/monster-rift.mjs`. These are all same-origin resources, with no CDN at runtime.
Build with Three.js 0.187.0 / esbuild 0.27.0:
```sh
NODE_PATH=/path/to/node_modules /path/to/node_modules/esbuild/bin/esbuild monster-rift-source.mjs --bundle --minify --format=esm --outfile=web-assets/monster-rift.mjs
```
Tests:
```sh
node rift-rules-test.mjs
APEX_THREE_ROOT=/path/to/node_modules/three node rift-visual-test.mjs
node --check web-assets/monster-rift.mjs
```
Simulation cleared all five levels/14 monsters in 58.6 seconds using ordinary combat/movement input. Separate real Three CPU fixture checked desktop/touch input mapping, 341 environment meshes, five distinct monster assemblies, telegraphs, dynamic particle/spell geometry, cleanup and the real GLB skin/animation. Physical browser WebGL rendering and mobile FPS have not been independently measured (browser installer CDN returned HTTP 403).

Live navigation QA: main title link opened Monster Rift. The cloud browser has WebGL disabled; a visible Back to Apex Fire action was added inside the overlay so users can leave start/pause/failure screens without relying on the obscured header.

### V8.8 input hotfix
Fixed a reproduced input-adapter regression: tap press/release within one simulation frame now registers once, additional fingers cannot steal the joystick or cancel another finger's held spell, and cancellation/blur discards pending input. A browser back/forward-cache restore no longer disposes the live scene; active or reward phases pause safely when hidden. Extended automated event fixtures pass; no physical touch or GPU result is implied.
