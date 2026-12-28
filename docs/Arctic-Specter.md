# Arctic Specter · Full Armor

An original selectable V4 full-body sealed cosmetic suit fitted to the existing
licensed Microsoft Rocketbox Scout rig (MIT; see existing adjacent license).
This suit keeps the selected hero and ability; its sealed shared armor
silhouette is visually the same regardless of hero. The old default Field
Operator, other outfits, saved loadouts, currency and gameplay are unchanged.

The asset retains the actual human base geometry, existing skin and skeleton,
source albedo/normal/response maps, weights and rest transforms. A new
bone-attached kit adds individually curved, stepped and beveled ceramic armor
panels, dark polymer seam backing, brushed steel edge insets, short textile
collar, full smoked visor and restrained cyan highlights. The front, sides,
back, arms and legs use shaped solid surfaces, not flat artwork or primitive
replacement bodies. The model is visually original and does not recreate
one of the supplied copyrighted character designs.

## Technical envelope

- 7,510 original source triangles + 7,160 new fitted armor triangles =
  14,670 triangles total.
- 12 merged rigid armor groups on real head, spine, pelvis, shoulder,
  forearm, thigh and calf bones, with one shared new material (12 new render
  primitives). Underlying human mesh remains skinned for motion; rigid shells
  follow the same independent bone transforms, not the gameplay hit boxes.
- One 512×256 original eight-region albedo, packed metallic/roughness/AO,
  normal, and low-emission texture atlas (four WebP textures). The atlas
  includes directional textile weave, finish noise, weathered ceramic and
  brushed metal; blue sensor regions are not overblown emissive.
- 1,483,620-byte self-contained GLB. No new requests for individual textures.
  Same real-operator loading, shared geometry, near visual LOD and low-device
  fallback boundaries as the existing tactical assets.
- Binary prefix identical to the existing Scout GLB. Original texture and
  geometry views/accessors/skin/rest transforms remain exact. Only original
  garment palette adjusted to muted dark slate. No combat values change.

## Reproduce and test

`python scripts/build-arctic-specter.py` regenerates the asset deterministically
from the upgraded `scout-operator.glb` (Pillow + NumPy).

`npm run lint`

`node --import tsx --test src/game/three/arcticSpecter.test.ts src/game/three/fieldOperator.test.ts`

These tests parse real asset geometry, verify original binary prefix and
licensed skin, check twelve original armor attachments, one shared material
and bounded triangle count, profile compatibility, bone-driven movement,
independent clone transforms and actual loaded PBR textures. The test emulates
bitmap objects in Node, not a hardware browser renderer.

CPU verification of the actual generated model:
`node scripts/unpack-portrait-glb.mjs public/assets/characters/arctic-specter.glb /tmp/arctic-specter.glb`
then
`blender -b -t 2 -P scripts/render-arctic-specter.py -- /tmp/arctic-specter.glb /tmp/arctic-proof`.
The temporary unpacker decodes the compressed source geometry for Blender only;
the actual release GLB is untouched. These are neutral studio asset renders,
not actual gameplay footage or proof of measured device FPS. Physical game
visuals and all extreme motion combinations still require target-device QA.

Credits: Microsoft (2020), Microsoft Rocketbox official MIT
[repository](https://github.com/microsoft/Microsoft-Rocketbox), converted Scout
GLB already documented at https://models.codelove.in/models/military-male-05/.
The new armor mesh design and procedural material maps are original work
distributed with this project; source notices remain intact. No paid model,
third-party game artwork or externally copied texture is used.
