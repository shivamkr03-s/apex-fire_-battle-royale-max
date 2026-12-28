# V4 Meridian Atrium (native Medium / High / Ultra)

The lobby and vault character preview now mount an original 3D exhibition environment, replacing the photographic panorama at native Medium/High/Ultra. The former coastal deck remains a low/software fallback. The reference images inform composition and materials, not copied art or static screen backgrounds.

- Original volumetric architecture: chamfered curved stone arch pieces, recessed curved metal supports, concentric trim and a second portal several metres deeper.
- A physically textured, wet-look PBR floor and circular stone/metal stage. Floor is within 12 mm of the existing avatar origin, and all geometry near hero/pet/squad positions stays beneath the original contact-shadow plane.
- Actual 3D near/far city architecture with tapered crowns, offset bodies, small lit windows, atmospheric fog and a vertex-coloured sky dome. Depth/parallax is genuine; no new image texture, reflection camera or frame buffer.
- Existing CC0 Poly Haven Concrete and Asphalt atlas tiles supply diffuse, normal and roughness; medium+ stage decodes six cells, 3,145,728 cached CPU RGBA bytes, versus the previous lobby scope's four cells. Three atlas requests remain, no foliage or water, atlas cache bounded as before. No new asset downloads. Existing fog and MeshStandardMaterial use physically based shading, not ray-traced reflections.
- Rebalanced warm directional key, cool fill/rim, and existing studio IBL/key shadow. Lobby orbit, zoom, emotes, pets, squad state and suspend/restoration remain the existing logic. No geometry behind the player enters the dynamic shadow pass.
- Exact static geometry budget measured by traversing the built Three.js stage: eight meshes/batches, 14,558 triangles at Medium and 20,686 at High/Ultra (including sky), excluding animated models and existing particle overlays. These are geometry/draw submission counts, not FPS.

The unit regressions validate actual generated geometry, two deep radial arches, unobstructed avatar area/sight line, real photo texture bindings, texture cache and software fallback. TypeScript lint passed. Live rendered browser and actual device FPS require an available WebGL adapter; a CPU asset render is not equivalent to gameplay.
