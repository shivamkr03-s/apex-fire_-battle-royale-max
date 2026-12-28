# Apex Fire V4 · Modular architecture

This is a behavior-preserving restructuring of the existing browser game, not a new engine or a game-balance change. Keep all current save keys, selected IDs, local-match semantics, rendering presets and mobile inputs compatible.

## Code ownership

| Feature | Source of truth | Consumer |
| --- | --- | --- |
| Character and outfit collection | `src/game/catalog/characters.ts`, `outfits.ts` | `three/characterBuilder.ts`, `three/fieldOperator.ts`, Vault |
| Fictional weapon collection | `src/game/catalog/weapons.ts` | Existing visual builder, Armory, inventory records |
| Cosmetic pets/emotes and party list | `src/game/catalog/lobby.ts` | Lobby/Vault |
| Map and mode metadata | `src/game/catalog/maps.ts` | Mode selection and existing world builder |
| Map geometry and district art | `src/game/three/worldBuilder.ts`, `coast.ts`, district/terrain modules | Map renderer |
| Map visual asset lifecycle | `src/game/three/worldVisualLifecycle.ts` | CombatEngine preparation |
| Inventory state/stacking/healing | `src/game/rules/inventory.ts`, `attachments.ts`, `types.ts` | HUD and local match |
| Existing fictional combat system | `src/game/rules/combat.ts`, `rounds.ts`, `movement.ts`, `battleRoyale.ts` | CombatEngine orchestration |
| Match data contracts | `src/game/combat/contracts.ts`, `actorState.ts` | Engine/HUD/round and results screens |
| Progression and rewards | `src/game/rules/progression.ts`, `src/game/profile.ts`, `missionBoard.ts` | Career and store |
| Lobby route and saved presets | `src/game/lobby/route.ts`, `loadoutPresets.ts` | App/Vault |
| Frame pacing and visual quality | `src/game/rendering/` | Existing renderer |
| User-facing screens | `src/components/` | React App |

The former `catalog.ts`, `rules.ts`, and CombatEngine type exports remain stable compatibility façades. All old static game records are moved unchanged, not duplicated. Domain modules depend on pure/shared types rather than importing their parent facade; the HUD consumes type-only match contracts rather than requiring the renderer to describe its state. The large CombatEngine intentionally remains the orchestrator of the existing simulation and input loop; optional scenic GLB loading now has its own tested lifecycle.

## Save compatibility

- Profile: `apex_fire_offline_v2` (the same stored JSON schema and normalization).
- Mode/map route: `apex.route` with the same `mode/map` string.
- Loadout presets: `apex.presets` with the same three slot object.
- Settings/HUD layout keys: unchanged.
- Old catalog IDs, fictional values and profile defaults: unchanged by this refactor.

## Verification

`npm test` recursively discovers all `src/**/*.test.ts`, `*.test.tsx`, and `*.test.mjs` files, including future nested domain tests. `npm test -- --list` prints the exact files. Tests cover direct/façade export identity, saved route compatibility, loadout validation, the profile key/default, optional world assets, quality policies and cleanup of late asset loads. The older full regression suite remains in discovery.

Use `npm run lint` for TypeScript validation and `npm run build` for the browser production build. Portable and split web packaging still use the existing release verifier and content-addressed assets. The refactor is reversible independently of the preceding original art update.

## Future work

Further refactoring of the main engine into distinct scene/simulation adapters should be incremental and guarded by the existing simulation tests. Do not change gameplay solely to reorganize files. New features should extend a relevant module and add its test in that module; avoid adding monolithic global state or new duplicate catalog definitions.
