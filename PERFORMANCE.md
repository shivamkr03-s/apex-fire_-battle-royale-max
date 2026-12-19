# Performance and verification

TypeScript checks and the production build passed. All 22 tests passed, including two independent WebSocket guests joining, moving, reconnecting and finishing a duel with a 2–0 server score. The production HTTP test returned 200 for the game, health check, both operator models and both textures from the server process. The in-app browser timed out reaching the local server from outside that process.

Test environment was Windows with Node 26.15.0. The timings below came from the render-free simulation tests. The measured intervals exclude browser startup, WebGL compilation and GPU rendering.

| Sample | World setup | Simulated match time | CPU-side elapsed time for simulation | Result |
| --- | ---: | ---: | ---: | --- |
| Emerald Atoll | 296 ms | 13.17 s | 270 ms | One terminal result |
| Ember Coast | 200 ms | 45.75 s | 332 ms | One terminal result |

Both runs used 50 combatants. The test player jumped, deployed a parachute and was eliminated. Each sample represents one run with a randomized flight path and a different match length. They do not establish a win rate, frame rate or sustained device performance.

The default operator GLB uses 71,980 triangles for the lobby and 14,508 for the field. The model test imports both files and checks joint presence, clip count and physical bounds. The remaining outfitted characters are built from local meshes. The package contains no remote model dependency.

The production bundle contains 1,176.66 kB of JavaScript (324.97 kB gzip) and 58.58 kB of CSS (11.59 kB gzip). Vite still warns about the main JavaScript chunk size. The offline file embeds the assets and totals 15,397,067 bytes.

The three 1280 × 720 PNG previews are software renders of the operator and two simulated gameplay views. They use the game meshes and simplified lighting without the browser HUD. WebGL rendering, mobile touch, GPU memory and frame rates still need browser testing. Enable performance statistics in Settings and compare the same resolution and preset during drop, close combat, indoor movement and repeated matches.
