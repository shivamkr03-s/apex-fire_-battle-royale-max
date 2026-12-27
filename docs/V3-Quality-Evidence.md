# Apex Fire V3 development evidence

This is an incremental browser-game upgrade, not a claim of AAA completion.

## Actual visual and performance validation (Dec 27, 2026)

- Target: Suryagarh Island, 50 local participants, High preset in the Windows in-app browser at 1280x720. Original first telemetry sample 2 FPS / 639.7 ms (shader startup and map load); later flight samples 82–86 FPS. Revised loading/warm-up build 56–59 FPS in flight and 60 FPS in freefall; foliage build 66 FPS (15.1 ms, 785 draws, 728386 triangles) and 72 FPS in flight. These were separate randomized flight routes, not a controlled average or proof of improved peak FPS.
- The live browser used AMD Radeon 660M via ANGLE D3D11 despite a high-performance WebGL request. The laptop has an NVIDIA RTX 3050 6 GB, but `nvidia-smi` showed 0 MiB/0% at that check. No RTX/CUDA, WebGPU or DLSS claim. Device/browser adapter selection is controlled by the OS/browser.
- Original Coastal Command 3D lobby, photo-derived PBR terrain, real scanned cliff and photographic tree foliage have been rendered in browser. Flat geometry still exists. The new optional Field Operator Mk I is a genuinely skinned 14,907-triangle MIT Rocketbox model with four materials, 8 textures and 80-plus joints. Actual vault equip, lobby render, training launch and crouch were checked. The existing movement/combat rig is retained; full animation QA and all-operator upgrades are pending. No console errors in the inspected lobby/training run. 34 tests and TypeScript/build passed after adding the asset integrity check.

## Remaining V3 gates

1. Replace remaining stylized characters and scenery with properly licensed, game-budgeted assets; validate retargeting, hands, foot contact and all gameplay actions.
2. Benchmark BR/CS on desktop and physical mobile, with reproducible map seed/settings, GPU adapter, frame-time distribution and load times; avoid quality regressions.
3. Preserve original gameplay, inventory, rank and collection functionality; test every screen and mode, not just simulation.
4. Evaluate WebGPU, optimized physics and asset compression with WebGL fallback; avoid expensive engine migration without measured benefit.
5. Original or licensed sound and music; genuine online arena service and separate-player verification. The static Vercel build is local bot play, not full online BR. No purchases or proprietary assets without authorization.
6. Final screenshots/recording, tested source and playable deployment. Do not label final release AAA before meeting actual quality criteria.

## Facade and landscape verification

- 24 instanced photographic/PBR window modules loaded in the exact standalone browser build, with no browser console errors. Two optimized CC0 modules from Poly Haven Modular Urban Apartments Facade, 256540-byte GLB. CS Ranked Saltwind Village buy menu, round launch and return to lobby tested. Scanned perimeter rocks reduced and distant ridges use textured surfaces. 35 tests, lint and portable build passed. This is an incremental environment upgrade, not a fully replaced map.

- Fresh profile now defaults to the licensed Field Operator, visible immediately in the lobby. Existing profile selection remains unchanged and the prior outfits are retained; Vault prioritizes the realistic option. Lightweight control rig avoids preparing the full old sculpt underneath the external skin. Fresh browser lobby and BR flight-to-freefall transition rendered successfully, no console errors. 36 tests, type-check and portable build passed.

## Animated aircraft visual

- Added CC0 tevy transport LOD1, 25,040 triangles, independent propeller visual joints, 807276-byte locally repacked GLB with three PNG texture maps and meshopt geometry. Low preset uses original lightweight aircraft. Candidate transparent glass produced 7-8 FPS in an uncontrolled browser flight sample, prior build 12 FPS during that check. Disabled costly visual refraction; final High preset sample 68/54/62 FPS, 14.8/18.4/16.0 ms, 50 actors at 1280x720 on AMD Radeon 660M. Random routes and device load differ, so not a controlled benchmark or universal FPS promise. Actual cc0-pbr asset loaded, freefall after jump checked, no console errors. 37 tests, type-check and portable build pass. No weapon functionality modified.

## Natural island terrain and flight LOD

- World-space deterministic biome noise replaces repetitive periodic terrain tint, clusters existing tree budget into woodland groups and reduces haze. No new per-frame noise calculation. Full terrain remains the same elevation function; only while aboard the plane a separate 192x96 ring replaces the 512x250 ring (about 86% fewer ground mesh triangles). Actual rendered screenshot and canvas diagnostic confirmed flight LOD, then restored full LOD on jump; no console errors. 32 and 38 FPS samples (31.6/26.5ms, ~500k/433k visible triangles) on laptop High, 50 actors, versus earlier 18 FPS natural terrain pre-LOD randomized route; device load and route vary, no controlled universal gain. 38 tests, type-check and portable build pass.

## Existing Ranger and female tactical models

- Existing coast_ranger outfit ID now displays licensed real human geometry automatically without a saved profile migration; Field Operator remains available. Rocketbox male 02 (8,231 triangles) and female 01 (13,015 triangles) verified embedded MIT and 80-bone rigs. Female Kira tactical variants retain distinct rig. Actual 390x844 browser vault selection and full-screen lobby renders confirmed both. 844x390 landscape Low/Touch Training Ground loaded female model, crouch/jump inputs accepted, no console errors or horizontal/vertical overflow; sample 144 FPS on laptop, not a physical-phone benchmark. 39 tests, lint, portable passed. Other outfits remain stylized and ongoing.

## Split website loading

- Website uses deterministic content-hashed split assets with static offline bot configuration, not a 17.5 MB inline HTML. Standalone offline HTML remains available in source release. Actual private browser first desktop lobby fetched 4,555,789 uncompressed bytes total, including selected operator/transport and texture atlas, vs previous 17,516,879-byte inline response (74% fewer uncompressed bytes for initial lobby). Other variants requested only when selected; subsequent phone-size reload requested just 1,369-byte HTML using cached assets. Actual 390x844 Ranger selection and reload rendered real model; 844x390 Low Touch BR launch and jump restored full terrain; no errors. Not a mobile network timing prediction. 39 tests/lint/portable and split build passed.

- Default Mochi Kitsune companion now uses licensed CC0 tevy Red Fox LOD1 (4,500 triangles, skin and idle clip, 770268-byte packed GLB), with original procedural fallback. Actual split website browser rendered new fox in lobby with its imported idle clip and no console errors. 40 tests, lint, portable and split build passed. Other pets retain existing art.

- Civilian CC0 pickup visuals replace boxy Jeep-class meshes: measured 10,098 and 3,159-triangle detail and budget versions, 495900/119636-byte packed GLBs, four visual wheel nodes and no scene refraction. Actual split browser Training Ground screenshot shows upgraded vehicle; normal avatar movement and respawn observed, no console errors. Driving itself not verified in UI (bot match respawn interrupted approach); existing drive/collision simulation unchanged. Motorcycle visual remains pending. 41 tests, lint, both builds passed.

- Central solid HQ and hangar now show two distinct CC0 tevy building exteriors, 438-triangle corner shop block and 9,196-triangle workshop, packed 877592/763668-byte GLBs. Fit to existing obstacle extents, no refraction, procedural fallback preserved and overlapping generic facade modules excluded. Actual split Training Ground screenshot shows both distinct models, player movement and active local match, no console errors. 42 tests, lint and both builds passed. Buildings still solid cover; no interiors or full island remake claimed.

- Coastal command lobby adds weathered CC0 cargo containers, floodlight masts and tiled PBR pavement seams. The same container asset replaces seven existing cargo covers without changing their collision geometry. Container and floodlight GLBs are 664/1,858 triangles and 287540/188284 bytes respectively. Actual split browser lobby and Mill & Factory Yard duel showed the new geometry. Standalone portable asset deduplication verified in browser lobby and duel launch; no console errors. 43 tests, lint, portable and split build pass. This is a limited environment improvement, not full map reconstruction.

## Overnight: ranked canopy, civilian motorcycle and original coastal audio

- Replaced the stylized hemispherical parachute with an original fictional panelled fabric visual: closed canopy geometry, colored stitched panels, seams and suspension lines, inflation and gentle steering-responsive visual sway, cinematic framing. Descent mechanics and control simulation preserved. Two geometry/animation regressions passed.
- Licensed tevy CC0 sport motorcycle with independent wheel visuals, detail 20,412 triangles/1,765,820 bytes and budget 5,704 triangles/504,324 bytes. Existing drive/collision unchanged. Asset and wheel geometry test passed.
- Original procedural 8-bar coastal score and layered ambience, independent music/SFX volume, mobile gesture unlock, scheduler cleanup for background/mute. Three audio regression tests passed. No third-party music used.
- Full existing plus canopy/motorcycle suite 46/46 passed, separate audio tests 3/3 passed, combined type-check and portable/split builds passed. Cloud localhost browser preview timed out; new rendered canopy, motorcycle driving, actual audible output, physical phone and RTX performance remain unverified. No commercial-game visual parity claim.

- Public overnight build exact asset hashes and Vercel success verified. Cloud Chrome received HTTP 200 but has WebGL disabled, so the 3D renderer threw during startup and blanked the page. Added an accessible React recovery boundary with clear WebGL 2 requirement, retry, and opt-in Low graphics preferences that preserve player progress and settings. Two focused regression tests, lint, and portable/split builds passed. Rendering the 3D game on a supported GPU remains a separate check.

## Overnight city, collection, renderer lifecycle and online ratings

- Suryagarh City and Ashfall City four solid towers each now use two distinct licensed CC0 urban apartment/mixed-tenant meshes (836/976 triangles; 308384/330116 bytes), photograph-textured PBR surfaces, street and pavement visual improvements. Fit original AABBs; no overlap with facade overlay. Meshopt decode and district bounds tests passed. No interior/surface traversal changes or full map remake claimed.
- Vault now supports non-destructive operator preview, explicit equip/reset and equipped-only saved kits; mobile portrait and landscape layouts, pinch zoom, search count/empty state, original Heart/Salute and distinct emote progress/stop, smooth idle blend. Background lobby rendering suspends during vault preview and resumes afterward. Three emote regression tests passed.
- Cached valid graphics adapter probe eliminates repeated transient WebGL context creation; all owned scene renderers now dispose, release context and detach canvas on unmount, with four lifecycle tests. No measured FPS claim on unsupported cloud browser.
- Server-authoritative ranked quick 1v1 duel rating uses persistent SQLite migration, atomic idempotent match records and rank divisions; private/casual rooms never change ratings. Actual two-client websocket test included casual play/reconnect, rejected direct joining of ranked queue, quick matchmaking and rated result 1012/988; rating and migration tests passed. Public static Vercel remains bot-only and clearly labels online unavailable; no external backend provisioned.
- Combined lint, 63/63 tests including real loopback WebSocket duel and full portable/split builds passed. Cloud browser WebGL disabled; new city/emote renders, physical device FPS and audibility pending. User may use supported WebGL2 device to play current public bot release.

## Overnight: operators, accessible cottage interiors, all companions and Flux shield art

- Tactical Field Operator now uses a distinct licensed Microsoft Rocketbox model for each of the five heroes; the female Ranger also has a distinct variant. Four added models total 6,286,716 bytes with 80-bone rigs, 15,517/7,510/15,387/12,957 triangles. Actual Meshopt geometry decoded and headless GLTF skeleton retarget tests check independent movement joints (textures excluded from headless parser). Existing outfit IDs and fantasy cosmetics retained. Active nearby tactical bot external visual budget 0 Low/software, 1 Medium, 3 High, 4 Ultra, within 30 m / 38 m hysteresis, no flight loading; fallbacks remain and async selections are canceled on scene/LOD teardown. No actual browser FPS measurement for this iteration.
- Six existing walk-in cottages use licensed CC0 oak floor panels, cabinet, bed and detailed paneled doors, four assets 303,220 bytes. Shared fixtures use instancing (96 floor panels, 12 cabinets, 6 central doors and 6 beds in Suryagarh only). Original door/rear path/furniture/stair colliders retained; all 96 stair tops and original walk-in route verified. No inaccessible solid shell opened.
- All three existing companion categories now have licensed real models. New Volt Shiba utility robot (2,976 triangles, 247,624 bytes) with original articulated idle; Horus falcon (4,559 triangles, 367,116 bytes) actual CC0 geometry and original 2-bone perched idle, checked in Blender render. Existing IDs and fallback art preserved. No game browser rendering or physical phone verification.
- Original fictional Flux shield cosmetic has three merged beveled geometry and PBR material batches, distinct team accents, opaque panels and bounded dimensions matching previous game collision. Existing simulation unchanged and expired visuals dispose GPU resources. Geometry/bounds test passed.
- Map selection previews only the selected world, not every map in a background loop; capped preview pixel density, status/fallback and bounded refresh after assets load. Background lobby drawing suspends during map, collection, and armory previews. No measured actual FPS claim.
- Combined 74/74 tests, TypeScript lint, portable and split web builds passed. Current portable 35,722,294-byte self-contained release; public keeps lazy split assets. Laptop unavailable and cloud WebGL disabled, so new visuals' in-game appearance, audible quality, RTX and actual phone FPS still pending.
