# V4 original road surface art

The three island maps retain the exact old road centerlines, lengths, widths,
world-space PBR UV scale and terrain. Original asphalt art now has continuously
interpolated cross-section / longitudinal tint: dirty shoulders, alternating
subtle tire-wear bands and patches of newer pavement. Repair seams and faded
pedestrian bars are baked into the same two existing mesh batches. The lane
markings are weathered with varying color and occasional chipped sections. All
geometry stays within the previous road footprint and under the established
surface/marking height envelope. The existing PBR normal map also gives the
paint subtle micro-normal response.

Existing central concrete forecourts now vary in damp/dry material response.
Flush segmented kerb tops, with dark joints and retained grated drainage, make
the original shoulder easier to read in a ground-level scene. These are
decorative thin surfaces (under 0.03 world units), **not** new curbs the player
can collide with. No external textures, unlicensed assets, scene lights,
navigation, movement, raycasting or terrain modifications.

Measured from actual generated Three.js CPU geometry:

| Map | Asphalt triangles (including repairs) | Paint triangles | Original repairs | Pedestrian bars |
| --- | ---: | ---: | ---: | ---: |
| Emerald Atoll | 788 | 270 | 17 | 36 |
| Ember Coast | 4,560 | 3,864 | 110 | 36 |
| Suryagarh | 8,236 | 7,330 | 199 | 36 |

Each map's road still renders with **two batch meshes**. Central service
pavement has 232 existing slabs, 216 new segmented kerb caps and 2,152 total
triangles in the original two batch meshes. The mesh triangle count is higher,
but no new texture downloads or draw batches are required; a hardware
performance comparison has not yet been performed.

Validation: TypeScript passes; 4 focused tests pass. Tested actual three island
and coastal worlds, deterministic geometry/colors, original projected road area
and footprint, world-space UVs, upward normals, grounded bounded heights and
mesh budgets. A native device/game-render visual acceptance check is separate.

Integrated stage-eight regression: 266/266 tests and TypeScript lint passed.
