# V4 Tactical character surface response

The original licensed Microsoft Rocketbox military-adult skinned assets now
have dedicated texture response, instead of one roughness scalar for the
entire head, garment or helmet. This is a **material upgrade**, not a new
body or proof of native AAA quality. The real 1K authored albedo and tangent
normal maps, all meshopt geometric bytes, topology, UVs, skins, bone names,
inverse binds and existing gameplay retargeting remain unchanged.

## Implemented

- 24 lossless WebP packed textures across the seven existing tactical
  variants. Red: subtle seam-derived occlusion; green: varied dielectric
  roughness based on local original albedo and normal detail; blue: zero
  (never misclassify dark fabric as metal). These are artistic, approximate
  estimates; no claim of measured or artist-authored reflectance scans.
- Keep each original color texture and original normal texture intact.
  Muted, independently chosen slate/olive/charcoal garment, helmet and
  equipment tints make the tactical variant palettes less uniform while
  retaining printed fabric/camo and stitching detail. Face colors and any
  carried prop material are unchanged.
- Standard glTF PBR metallic-roughness and occlusion texture references; the
  same map is used for all three channels, not three extra GPU textures.
  Longest edge of each new map is 256px; the original 1024px normals still
  describe finer features. No extra URL or request; bytes travel inside the
  same lazy-loaded GLB files and original near-player LOD is preserved.

## Evidence (verified against source 77b5b1962cde11d5eb211a3e1dddc0e7aa255166)

| Variant | Added bytes | Preserved triangles |
| --- | ---: | ---: |
| Field operator | 137,792 | 14,907 |
| Coast Ranger | 91,760 | 8,231 |
| Female operator | 150,244 | 13,015 |
| Female Ranger | 149,524 | 12,957 |
| Breacher | 134,236 | 15,517 |
| Scout | 89,196 | 7,510 |
| Commander | 136,204 | 15,387 |
| Total | 888,956 | 87,524 |

The actual WebP images were decoded: green response ranges vary (at least
20 intensity levels per map), red occlusion remains subtle, every blue
pixel is zero. All original glTF binary prefixes remain **byte-identical**.
The old nodes, meshes, accessors, buffer views, source textures, images,
skin data, animation and license notice remain exact. Actual GLTFLoader and
meshopt parsing exercises all seven assets; the Node test emulates only
browser bitmap objects, verifies image headers and actual material link
assignments, AO/rough/metal map reuse and linear/sRGB distinction. This is
not a GPU render or FPS result.

Reproduce the build on the original V3 files with Python 3, Pillow and NumPy:
`python scripts/upgrade-operator-materials.py`. It marks revisions and
will not double-append to an already upgraded asset. Validate with
`python scripts/upgrade-operator-materials.py --audit-base 77b5b1962cde11d5eb211a3e1dddc0e7aa255166`,
`npm run lint` and
`node --import tsx --test src/game/three/fieldOperator.test.ts`.

## Credits

Microsoft Rocketbox original characters (Microsoft, 2020, MIT,
[official source](https://github.com/microsoft/Microsoft-Rocketbox)); the
existing converted GLB paths and adjacent full MIT license are unchanged.
Material response maps and palette choices are original derivatives of
these permitted source textures. No third-party visual reference image is
included or reproduced as a character texture or model. No Meshy generation
or paid download was used. No weapon/prop materials were modified.
