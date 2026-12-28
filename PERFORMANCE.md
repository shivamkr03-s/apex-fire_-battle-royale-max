# Historical V2 verification

For overnight V3 results and their specific test scope, see [V3 quality evidence](docs/V3-Quality-Evidence.md). The historical measurements below are not a current physical-device GPU benchmark.

Windows, Node 26.15.0. TypeScript passed. All 23 tests passed. The production server served all seven dist files byte-for-byte and the health endpoint returned 200 in a same-process HTTP test. The portable packer verified two embedded binary model lengths and inline code and texture references. The offline build measured 17,219,029 bytes. Vite flagged a large main bundle. The project deliberately keeps the client together for offline packaging.

## One simulation run without rendering

| Map | Setup | Simulated time until player result | Simulation wall time |
| --- | ---: | ---: | ---: |
| Emerald Atoll | 928 ms | 9.73 s | 306 ms |
| Ember Coast | 388 ms | 40.78 s | 598 ms |
| Suryagarh Island | 297 ms | 182.63 s | 1217 ms |

The first setup also builds shared templates. Bot actions and drops vary. Each 50-participant match reached exactly one local result after landing and weapon input. A result can occur before the last bot dies. Training tests covered weapon switching, sling visibility, overlapping barrier rejection and respawn. Two WebSocket clients finished a scored arena duel including reconnection. Geometry tests check all six map bounds, vehicles, doors, loot and the fort. The studio and field operator files contain 91,088 and 18,556 triangles respectively.

## Still unverified

The in-app browser timed out reaching localhost. No WebGL screenshots, real-time recording, FPS, GPU timings, mobile gestures, UI flow, browser audio or visual quality were verified here. Check title to lobby, map changes, vault and armory, match return, consecutive matches and F8/F9 in Chrome or Edge on target hardware. Enable telemetry in settings. Test low and native resolution and record draw calls, frame time, heap and texture counts after each match.

## Reference scope

The video service did not authorize the uploaded reference videos for viewing and the linked stream could not be inspected. These cues come from the supplied written brief. At 09:38 the focus is indoor loot, furnishings, carried weapons and unnecessary healing. V2 adds beds, visible slung primaries and health feedback. At 17:00 the focus is moving between residential cover and slopes as the zone closes. V2 adds more accessible houses, terrain-aware vehicle tilt and barrier clearance. At 18:09 the focus is late-game repositioning. Bots now evaluate nearby cover when wounded. These are implementation notes, not frame-by-frame observations.

The 25 districts use shared layouts. Some places currently use generic structures, including the dam and bridge sites. The metro is at surface level. Atmospheric variation changes sunlight and haze. Full weather, professional motion capture, photoreal human assets, a full production collection economy and 50-player online battle royale are unfinished.

## 2026-12-27 release candidate
Separate local-source candidate, not the interrupted cloud build. TypeScript and all 23 gameplay tests passed, plus 8 adaptive quality tests. Original terrain/backdrop replaced the prior images with unknown redistribution rights. RTX 3050 detected but browser FPS has not yet been verified. Manual resolution and Ultra remain unchanged. Do not claim a final graphical performance gain from unit tests alone.

## Cinematic art pass — Dec 27
Original ImageGen coast backdrop and 2x2 surface atlas are encoded as compact JPEGs, with 1535x864 and 1024x1024 dimensions. Both decode and are embedded byte-for-byte in the standalone HTML; the package is 9,047,247 bytes (47% smaller than the original 17,219,029-byte V2 baseline). TypeScript passed, 28 non-network tests passed in cloud; the previous Windows candidate passed all 31 (including WebSocket). The browser smoke script is provided for a supported Chromium installation, but execution was blocked here because the cloud Chromium binary is missing and its official download returned 403. No GPU FPS or mobile real-device claim is made. This is a release candidate, not the previously interrupted enhanced cloud build.
