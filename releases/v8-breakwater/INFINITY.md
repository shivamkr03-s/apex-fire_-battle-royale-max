# Apex Fire · V8 Infinity

## Play

Open `ApexInfinity.html` in a recent desktop browser with hardware acceleration enabled. Keep the page open during loading. Local Battle Royale and Clash Squad work from the download. The online button connects to the hosted game. Monster Rift uses the hosted page when opening this single file. The full ZIP includes a local copy of Rift.

For the complete local website, extract the ZIP first. With Node.js 24 or newer, double-click `Start-Online.cmd` on Windows or run `node server/start.mjs` in the extracted folder. Visit http://127.0.0.1:3077/ and enter the lobby. Use separate browser profiles to join a private room as two guests. Local profiles are separate from live accounts. Keep the server window open. Windows users can use Command Prompt for the .cmd commands.

In a local match, use WASD, mouse look, left and right mouse, Shift, Space, R, number keys and the displayed interaction hints. On phones, use landscape, drag the joystick and drag from Fire to steer your aim. Use Settings to adjust HUD positions, sizes and opacity. In online island matches, open the tactical map with M or tap the minimap. Pick a destination, follow the shrinking circle and watch for supply drops. Z cycles 1×, 2× and 4×. V changes the vehicle camera. Online rooms require other human clients. The offline local matches include bots.

## Rebuild

Use Python 3.11+ in this folder. The packaged source contains the versioned release inputs, patches and original new modules. This is a release source snapshot, not the full history of the upstream monorepo.

```sh
python build.py
python validate.py
python server/prepare-host.py
python publish_static.py ../static
node server/infinity-test.mjs
node server/host-test.mjs
node server/reconnect-test.mjs
node server/load-test.mjs
```

The outputs are `ApexV8.html` for single-file use, `server/public` for the Node host and `../static` for deployment at the root of a web origin. Serve the static directory over HTTP. Keep all the files together. The single file is renamed ApexInfinity.html for distribution. The web version loads assets on demand. The backend includes its WebSocket dependency. Optional Google login requires the configured provider and `npm ci --prefix server`. See the hosting notes and server configuration for secure production deployment. Never add secrets to the client or the ZIP.

## Scope

This release continues the existing V8.8 client, original island and college arenas. The live lobby and island renderer, bot matches, online room simulation and standalone Rift have distinct assets and feature sets. Some advanced art, map, replay, social and ranked systems in the project brief remain incomplete. Graphics depend heavily on the device. Real Android and iOS performance needs physical device testing. See ASSET_CREDITS.md and the release QA report.
