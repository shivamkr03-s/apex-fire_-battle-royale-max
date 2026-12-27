# Compact realistic companion upgrades
Existing catalog and profile IDs remain unchanged. Both replacements are lobby/collection cosmetics only; no gameplay or weapon functionality.

| Existing pet | Local visual asset | Geometry | Local bytes |
|---|---|---:|---:|
| Volt Shiba (cyber_pup) | tevy CC0 Quadruped Robot v1 LOD2 | 2,976 triangles | 247,624 |
| Horus Falcon (desert_falcon) | Mint CC0 Peregrine Falcon, Blender-adapted | 4,559 triangles | 367,116 |

- The utility-companion model retains the original articulated head and leg nodes and locally authored looping stationary head pose animation. Ornament/lens refraction was removed; the existing compact meshopt geometry is preserved. Source: https://tevy.dev/models/quadruped-robot (v1/lod2.glb). Source SHA256 b879654add6095d35d0d99fedb5ee04034288578781b3189dbac712bb6bf696e.
- The falcon uses licensed textured geometry, reduced from 18,998 triangles. A visible gap in the original detached-tail island was corrected before decimation. A two-bone body/head rig with a local five-second head-look idle keeps feet stationary on an original studio perch. Original source https://mint.gg/free-3d-models/peregrine-falcon, SHA256 a4925745dfd89c073c382fbe6893a320d20de8112e6b4cf3b4c8cb637504f7ed. Texture cap 512 px; reproducible Blender script in scripts/prepare-cc0-falcon.py.
- Verified local Blender CPU render shows a recognizable perched raptor at the mid-idle pose with corrected tail placement. No animated flight is claimed. Three.js uses an actual skin/clip for falcon and the original stationary look clip for utility robot. Procedural fallback remains if loading fails. Selection-based lazy asset loads, split content-hash URLs and portable embedded GLBs preserve the established browser workflow.
- Verified: three companion regression tests, TypeScript lint, production/portable build and split build pass. Offline output 26,927,953 bytes; split index 1,369 bytes, client 1,254,780 bytes. Physical phone/browser visual performance is not claimed.
