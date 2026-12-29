# V6 scope and test notes

Playable development build. Each row corresponds to one target quadrant.

| Target | Implemented and checked | Still open |
|---|---|---|
| Arctic lobby | Real terrain meshes, ocean plane and gantries. Detailed operator load verified. | Reflected character, convincing wet runway and cinematic lighting. |
| Operator | Existing animated Phantom with body-mounted pack and cloth/hardware differentiation. | New faces, six new rigs, expanded animation set and hand/foot IK. |
| College | Active CS match, greenery, masonry, paving, side classrooms and roofs. Node test exercised both stairs with three movement increments. | Full round, bot traversal, manual rooftop firefight and interior polish. |
| Island | Aircraft view and revised terrain and water colors. | Playable campus remains a CS map. Connected island route and full landing run pending. |
| Cobalt weapon | Procedural blue receiver panels, layered metal and inlays in the weapon renderer. | Distinct inventory collection, seven evolution levels and full grip validation. |
| Ice barrier | 3D shell and crest, health-linked cracks. Gallery captured during development, before final edge closure. Standard and Glacial share this shape. | Detailed refraction, individual chip simulation and new shatter audio. |
| Rainy harbor | Lone Wolf loaded with moving rain, cranes, cool atmosphere and revised surface. | Heavier rainfall, localized splash response and detailed reflections. |
| Vehicle | Chase camera offset and speed-based wheel dust integrated. | No live driving test, new off-road mesh or new suspension system. |

The evidence directory includes actual captures, including earlier V5 comparison shots. They are separate runs. Camera, opponent placement and flight heading may differ. The local smoke tests cover selected paths. No multiplayer backend, new soundtrack, full progression overhaul, new graphics preset menu, laptop GPU benchmark or complete 24-section release is claimed.

The software renderer shares CPU with recording and other test instances. Its cadence is unsuitable for playing and does not predict RTX or phone performance. Use F8 on the target computer. No graphics quality or FPS guarantee.

## Final CS test sample

Chromium SwiftShader, offline, 800×450 viewport with active capture. End sample at 520×292 internal render resolution gave 0.6 median FPS, 4780.7 ms p95, 231 draw calls and 203017 triangles. This short in-engine sample includes stalls during loading. The silent, uncut browser test includes the startup and waiting periods. It stops after deploying cover and sending reload and movement input.
