# V4 Flux Collection — original fictional cosmetic art

A separately accessible **Flux Walls** lobby collection now previews the exact same model builder that local matches use. The existing Flux Vanguard/default visual and game behavior are unchanged. All 3 styles are free, cosmetic-only and saved locally. No new assets, downloads, APIs or currency changes.

- **Glacial Crest:** opaque crystal-style sculpted plates, non-coplanar triangular facets and cyan fracture inlays, darker structural shell and worn metallic trim.
- **Solar Obsidian:** dark faceted plates, sculpted bronze ribs and warm inlays. These are original fictional artwork, not copied game models.
- Both are real layered mesh geometry with distinct physical roughness/metalness, actual bevels and narrow colour pulses on the constructed surface. No refractive/transmission passes. Separate recognizable team badge on both sides. Shape remains continuously opaque, no new gameplay holes, cover rules, stats, collision, placement, health, inventory or reward changes.
- Actual model extents stay within the prior visual AABB. Five bounded material batches each, 1,238/1,874 budget/detail triangles for Glacial Crest and 1,644/2,576 for Solar Obsidian, versus the existing 2,796-triangle default. Low/software uses reduced geometry and quiet light. Cosmetic inlays animate only on supported graphics presets.
- Live rotatable interactive 3D gallery (drag, pinch/scroll, front/angle/rear, zoom/reset and optional auto rotation) with responsive UI and an explicit preview-unavailable status when WebGL cannot start. Selection is preview-only until **Equip for local matches**, and a normalized profile field preserves the choice across sessions. No new backend or public network synchronization. Bot appearance remains existing; online arena is unchanged.
- Actual render-free local training test verifies the selected model is really spawned by the existing local-game action; previous inventory/geometry envelope and duplicate-placement behavior are preserved. Geometry, reduced detail, opaque material, team badge, pulse, preview disposal, portrait/landscape view, local profile and markup checks pass.

The live browser view and actual mobile/laptop FPS still require a WebGL-capable test; a Blender geometry/asset composition audit is not a browser game screenshot or measured FPS.
