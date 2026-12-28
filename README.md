# Apex Fire

**Play the current public V4 Visual Preview web release at [apex-fire-v2.vercel.app](https://apex-fire-v2.vercel.app/).** For the latest standalone offline game, use the current HTML supplied in the owner's chat/Library, or build it from this branch with `npm ci && npm run portable`. The historical HTML committed in `release/` is an earlier snapshot, not the current release. Open the freshly generated file in a WebGL 2 browser, enter the lobby, choose Solo, Duo or Squad and start. Local bot matches need no backend. The public static deployment does not provide live online arena rooms; see the separate server instructions below. Check Settings → release information for the actual payload build identifier and published source commit. See [V4 visual upgrade](docs/V4-Visual-Upgrade.md) for the new render and asset work and the remaining master-prompt scope.

# Play on Windows

The tested toolchain is Node.js 26.15.0 with npm 11.21.3. The online server uses Node’s built-in SQLite module.

From PowerShell in the project folder, run `npm.cmd run dev` and leave the window open. The `.cmd` launcher works with PowerShell’s script restrictions. On a fresh checkout, install the locked dependencies with `npm.cmd ci` first.

```powershell
npm.cmd run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000) in a WebGL 2 browser. Use Enter or Space to enter the lobby. To start directly in the lobby, use [the lobby URL](http://127.0.0.1:3000/?autostart=1). Drag to turn the operator and scroll over the model to zoom. Select the lower-right mode tile and choose the training ground to try controls without a ranked result.

Local battle royale runs one player and 49 bots. Choose solo, duo or squad and the 2.5 km Suryagarh Island, Ember Coast or Emerald Atoll. Jump from the plane with Space. A second press opens your canopy. A low-altitude automatic opening protects late jumpers. The cyan ring marks the current zone and the dashed ring shows the next one. Move toward the next circle, loot weapons, and eliminate the remaining squads.

## V2 preview

Select Suryagarh Island in the mode menu. Drag to orbit the map and select a district to move the camera. Changing the preview location does not change your spawn. Use Vault to equip Suryagarh Ranger and select Portrait. Save up to three kits locally. In the armory, drag to rotate, scroll to zoom and double click to reset. The render scale control is under Settings.

F8 saves the game's WebGL canvas during a local match. F9 starts or stops a silent capture of up to 20 seconds in browsers with MediaRecorder and canvas capture support. Neither includes the separate HTML HUD. The HTML build has local bot play. Browser storage may be separate between the portable file and localhost.

## Local controls

Press **M** or tap the radar to open the tactical map. Escape closes it. Press **F8** during a local match or use Save scene in the pause menu to capture the rendered 3D view without HUD elements. Settings includes key rebinding, bot difficulty, frame limit, camera shake, field of view, touch opacity and performance statistics.

| Action | Default control |
| --- | --- |
| Move or sprint | WASD or Shift + W |
| Fire and aim | Left and right mouse buttons |
| Jump, vault or deploy parachute | Space |
| Shoulder, crouch and reload | X, C and R |
| Change weapon | 1, 2 or 3 |
| Heal or bandage | 4 or H for a medkit, V for a bandage |
| Interact, including doors and vehicles | F |
| Character ability or barrier | E for ability, Q or G for cover |
| Inventory and pause | Tab or B for inventory, P or Escape for pause |

For the touch test, use landscape mode. Use the left thumbstick, drag right to look and press the labeled action buttons. Push fully forward to sprint. In the online arena, drag on each half for movement and aim. A mouse click captures the cursor where supported. Press Escape to release it.

# Test an online room

Choose Online arena. Quick duel waits for a second guest. Alternatively, choose Create private room and give another player on this server the six-character room code. The host starts with 2–8 participants, assigned to the teams in join order. Use separate devices, browser profiles, or a private window when testing because guest credentials persist per browser. Keep the same browser profile to reconnect during the 15-second grace period. Both teams have a rifle, pistol and two medkits. The first to win two rounds takes the match.

The server processes inputs at 25 Hz. It calculates movement, firing cadence, cover, hits, reloads, inventory, round scores and leaderboard results. Local bot history, equipment and currency stay in that browser. Optional one-time legacy profile import requires `APEX_IMPORT_LEGACY_PROFILE=1` on a private development loopback server; production never reads the legacy file. The original settings key is retained. Guest records, wins and kills use a separate SQLite file. Clearing browser storage removes access to the saved guest and local career.

# Build and deploy

```powershell
npm.cmd run lint
npm.cmd test
npm.cmd run build
npm.cmd start
```

Stop the development server before starting the production server on the same port. `npm.cmd start` serves `dist` and WebSockets. Keep the project, server.ts, src and node_modules on the Node host. A static-only host cannot serve the online arena without an explicitly configured, separately verified WSS server. See `docs/Online-Deployment.md` for the loopback container and production requirements. The client stops after bounded connection attempts and offers a return to the lobby; local bot modes remain playable.

Run `npm.cmd run portable` to recreate `release/Apex-Fire-V2.html` from the production bundle. `npm.cmd run bake` regenerates the two character models. Only bake the generated assets. Keep original artist files in separate staging paths. Run `node scripts/web-release.mjs` and `npm run verify:release` to validate both production packages against the exact local build. After publishing an official source commit, set `APEX_SOURCE_COMMIT` to its full verified Git SHA and run both packers against the same tested dist output. `npm run verify:release -- --live https://apex-fire-v2.vercel.app/` additionally checks exact hosted bytes, source identity, and cache headers. This is release integrity, not a GPU rendering benchmark.

The local development listener is 127.0.0.1 on port 3000. Use HOST and PORT to change the bind address and APEX_DATA to select a persistent data directory outside the web root. Use a TLS reverse proxy that preserves Host and supports WebSocket upgrades on /arena. Forward normal requests including /api/health to the same process. Keep development middleware private. Production always disables legacy profile import, avoiding proxy loopback ambiguity. Back up the SQLite database and restrict file access to the service account. Rooms are in process memory. A restart clears active rooms. Multi-instance deployment, recovery of guest credentials, moderation, DDoS protection, full account authentication and production load testing remain open.

## Dependencies and limits

React and TypeScript drive the interface. Three.js renders models and world geometry. Tailwind CSS and Lucide supply styling and icons. Vite builds the client. Node.js, Express, tsx, ws and node:sqlite run the server. The lockfile pins the package versions. The original project includes optional libraries such as Google GenAI. No API key or paid account is required to play.

Apex Fire is a development build. The 50-participant modes run locally. Network play is limited to the 2–8 player arena with guest identities and SQLite persistence. PostgreSQL, Redis and online battle royale remain unimplemented. Advanced inventory, abilities and vehicles are local-mode features. Geometry-based collision, local grid pathfinding and procedural animations have limits. Trees outside central settlements and distant structures use simplified models. Some buildings are scenery. The two working vehicle classes are the off-road vehicle and motorcycle. There is no full swimming system, cinematic motion capture, traffic simulation or full day/night weather cycle. The bot modes and offline inventory remain separate from the arena. Additional art and render testing on target hardware are required before release.

## Additional files

See `ASSET_CREDITS.md` for licenses, `docs/V3-Quality-Evidence.md` for verified overnight changes, `docs/MasterPromptCoverage.md` for completion/limitations and release/rollback steps, and `PERFORMANCE.md` for historical V2 checks. Actual current device GPU/frame-time validation remains open.
