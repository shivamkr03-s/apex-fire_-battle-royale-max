# Apex Fire V4 — visual upgrade, first integrated release

The supplied screenshots describe the desired visual quality, not source assets or claims that the current game matches a commercial engine. The release starts from verified V3 `77b5b1962cde11d5eb211a3e1dddc0e7aa255166` and retains its existing gameplay and profile behavior.

## Reference-driven changes
| Visual reference | Actual implementation in this release |
|---|---|
| Monumental pale-stone arch, studio-lit full figure | Original 3D Meridian Atrium, actual depth-separated radial portals, tiled physical materials, stage contact plane and cinematic lights. Native Medium/High/Ultra. |
| Futuristic teal character-selection layout, large interactive person | Real field-uniform portrait gallery on the left, live 3D inspected figure on the right, separate preview and Equip, character identity and role details. Phone layouts maintain scrolling and input. |
| Weathered armored operators | Upgraded the existing seven MIT Rocketbox rigs with independently derived material response maps, while retaining original geometry, animations, UVs, albedo and normals. |
| Tropical coastal industrial environment | Weathered 6/14/22 houses across the three original BR island maps; actual roof corrugation and trim, physical texture scale, unchanged collision/loot routes. |
| Custom HUD reference | Three independent saved slots for the existing six movable controls; live in-editor preview, Apply/Restore, strict versioned JSON import/export and persisted normalized settings. |
| Fantasy skins and effects | Existing armory and original Flux shield from V3 remain available. Entirely new fantasy collections are **not** part of this first V4 patch. |
| Commercial third-person reference footage | No side-by-side native commercial game benchmark or equivalent performance/quality claim; existing local BR and CS remain the functional baseline. |

The bundled operator portraits are actual Blender CPU renders of the same five source GLB variants in the field uniform; not generated concept art or gameplay screenshots. The hero remains interactive and 3D. Clicking a portrait previews that field uniform without changing player profile unless explicitly equipped. The atlas is a single compressed image and requested only when needed in the browser.

## Further master-prompt work, actual boundaries
- V4 sections 3, 6–8, 13, 20: stage, PBR materials, retained animation and new coastal exterior work are delivered as an incremental visual patch; no claim that face motion, professional mocap, fully realistic 3D geometry, new five-map world, ray tracing, WebGPU, full day/night, SSR or complete character-fashion layering are finished.
- Sections 4–5, 9–12, 14–19, 21–24: retain existing V3 functional features, documented in [V3 master-prompt coverage](MasterPromptCoverage.md). More adjustable controls and per-control opacity/advanced HUD editing, emote and cosmetic gallery, new maps and gameplay variants, full store categories and audio remain next-stage improvements.
- Section 25: licensed/derived assets used in this build. The connected Meshy account currently has 100 credits but zero available exports on the Free plan; no paid generation was initiated. Proprietary reference assets were not copied into the game.
- Sections 26–29: code tests, model geometry/byte verification and CPU renders are separate from actual GPU game snapshots. Latest physical phone, RTX 3050 and public multiplayer are not verified; public deployment stays local-bot capable. No fake server/FPS.

Rebuild `npm ci`, `npm run lint`, regression command in README, `npm run portable`, `node scripts/web-release.mjs`, `npm run verify:release`. See [Meridian Atrium](V4-Meridian-Atrium.md), [Coastal cottages](CoastalCottageArt.md), and the character materials report for measurable implementation evidence. Browser runtime quality needs direct device evaluation, not estimates.

## Integrated build evidence

223/223 full automated regressions and TypeScript lint passed with all four visual changes and the HUD slots combined. Both portable and split build verification passed for 50 source assets and 2 embedded operator models; 59 release file entries, including index aliases, metadata and license. Portable size before source stamp: 35,710,200 bytes. Real current GPU performance is still separate from these tests.
