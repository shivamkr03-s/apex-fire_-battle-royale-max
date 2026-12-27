# Original fantasy costume art pass
Four original existing collection looks now use a bespoke costume mesh rather than a generic tactical vest/pouches recolor. The catalog IDs, rarity, owned items and equipped profile are unchanged.

| Existing look | Previous high triangles | New high triangles | New low triangles |
|---|---:|---:|---:|
| Elite Way of the Bushido (golden_oni) | 91,088 | 20,832 | 14,572 |
| Frosted Samurai (frosted_samurai) | 91,088 | 20,832 | 14,572 |
| Indigo Sorcerer (indigo_sorcerer) | 87,188 | 24,820 | 11,622 |
| Desert Pharaoh Sentinel (royal_sentinel) | 88,096 | 28,216 | 13,990 |

- The gold and ice armor share an original layered-lame shape, but have separately shaded metal/inlay/cloth palettes and distinct helmet accent colors. Split waist/leg panels, crossed lapels and sculpted shoulder/forearm ornaments follow the existing bones.
- The Indigo look is a tailored indigo robe/coat with silver piping, asymmetric shoulder cloth, clasp, and split coat-tail panels. The Sentinel is gilded metal over linen with a segmented turquoise/gold collar, headdress and pleated skirt panels.
- Runtime material detail adds a shared deterministic brushed-patina roughness/bump texture for metallic hardware and preserves the existing woven fabric texture. High preset has 4 skinned draw batches; low has 3. Covered samurai faces use a compact face mesh; the visible high-preset fantasy faces use moderate topology instead of the old 112×92 face grid.
- Golden Oni's studio and field GLBs were rebaked using the existing animation workflow, so the selected external asset matches the procedural fallback and retains idle/stride/sprint/crouch/reload/heal clips. No third-party meshes or textures were used. No collision, control, weapon or profile behavior was changed.
- Verified three targeted tests: catalog/bone continuity, mesh budgets/weights and unique palettes, baked GLB geometry and original clips, and idle/cosmetic pose values. TypeScript lint, portable and split builds passed (source candidate standalone 31,640,899 bytes, split index 1369 bytes). Blender CPU geometry/material stills rendered; runtime weave/patina are applied in browser and not part of those untextured GLB stills. No physical mobile, live-browser or photoreal AAA claim.
