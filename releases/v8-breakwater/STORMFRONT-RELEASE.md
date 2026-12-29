# Apex Fire V8.2 · Stormfront
Incremental release based on V8.1 Forged Breakwater (1441da2). Reference direction: interactive decorative physics (Aftershock), weathered urban surfaces (Black Rain), responsive mobile controls (Starglade). No reference assets or proprietary code copied.

## What changed
- Original Blender GLBs for detailed concrete cover surfaces and a field pack, PBR materials, instanced environmental batching and asphalt wear. Existing world and gameplay bounds retained.
- Real isolated Rapier WASM decorative rigid bodies; bounded local crate/canister pool with gravity/contact, fixed substeps, and fallback on software rendering or engine failure.
- Responsive custom HUD projection with safe-area bounds, fit action, draggable editor, saved layout preserved; polished touch HUD and distinct lower-body walking/running/crouching gait. Existing controls and game rules retained.
- Map-aware two-layer movement foley with alternating stereo, original audio mixer and mute gate preserved.
- Local authoritative match service: connected waiting queue recovery; reconnect, duplicate-token and grace-expiry regression coverage.
- /graphics-lab.html: separate interactive WebGPU / WebGL2 renderer comparison using the actual rigged operator and CC0 HDR, with animation selection and measured browser FPS. Main playable game remains on established WebGL renderer; no claim of full WebGPU migration.

## Validation commands
Run from this directory: python build.py && python validate.py; node hud8-test.cjs, node audio-test.mjs, node decor-physics-test.mjs, existing charge/placement/pool/stairs tests, and node server/test.mjs, node server/reconnect-test.mjs, node server/modes-test.mjs. Environment asset test: node forged-environment-test.mjs /path/to/three/build/three.module.js. See actual test output when checking a build.

## Graphics lab reproducibility
graphics-lab-source.mjs is bundled with esbuild ESM using pinned Three.js 0.188.0 and esbuild 0.28.2. Install in a temporary directory, copy the source there, then run npx esbuild graphics-lab-source.mjs --bundle --minify --format=esm --target=es2022 --outfile=graphics-lab.mjs. The generated bundle ships in web-assets/.

## Scope
Existing modes, user settings, character rig, original licensed models, local bots and gameplay preserved. A full engine migration, full character IK/cloth simulation, universal stable 60 FPS, full multiplayer internet hosting, and exhaustive physical-device playthroughs are not represented as complete. No paid assets or credits used.

