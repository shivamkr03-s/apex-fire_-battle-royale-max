# Apex Fire V8 · Breakwater

This is a private WebGL2 prototype built from the supplied V7 client, models and maps. The Windows launcher uses a local Node.js server. You can play offline without Node.js using the separate ApexV8.html download.

## Start on Windows

1. Extract the entire ZIP and open the ApexV8 folder. With Node.js 24 or newer installed, double-click **Start-Online.cmd**. Keep its window open. There is no npm install step. On another OS, run `node server/start.mjs` and open http://127.0.0.1:3077/ in a modern browser.
2. Press Enter or tap through the title. Choose **Play online**. Continue as a guest or select **Create account instead**. Use a fresh game handle, 3–20 letters, digits or underscores, and a unique 10–128 character password. There is no email recovery or Google login.
3. Choose **Duel** and **Create private room**. Copy the six-character room code. For a two-player test on one PC, open the same address in a second browser profile or private window. Use another account or guest. Enter the code, choose **Join** and then **Ready**.
4. The host chooses **Start round**. Play to two wins. The host can request a rematch after the result. **Quick duel** needs another player searching on the same server. Only signed-in quick wins count on the leaderboard.

## Playing on different devices

The launcher listens on this computer only. A room code works on the server that issued it. For internet play the host needs a reachable HTTPS origin with a TLS reverse proxy forwarding HTTP and WebSocket upgrades for /arena to 127.0.0.1 on PORT (default 3077). Preserve Host, set APEX_ORIGIN to the exact HTTPS origin, then run `node server/start.mjs` directly. Everyone must open that same HTTPS address. Keep the source and database private. No internet server has been deployed. Public use still needs independent security, reliability and capacity review.

## Modes and controls

| Private mode | Players | Rules |
| --- | --- | --- |
| Duel | 2–8, even | Alternating teams, first to two |
| CS 4v4 | 8 | Nine seconds to buy, three-second countdown, first to four |
| BR Solo | 2–50 | Last surviving team on Kestrel Key |
| BR Duo | 4–50, even | Teams of two in join order |
| BR Squad | 8–48, multiples of four | Teams of four in join order |

The server runs at 25 Hz and checks movement, ammo, firing, cover, damage and score. Private matches have no ranked rewards. In CS, buy equipment before the shop closes. In BR, jump from the transport, deploy your chute, look for supplies near buildings and stay in the shrinking circle. Use the contextual action for loot, trucks and reviving a downed teammate. Stay nearby for three seconds during a revive. BR has a three-minute time limit. The compact online Kestrel Key is a separate map from the larger Suryagarh practice island.

- Touch in landscape. Move on the left, look on the right, hold and drag the cartridge button to fire and aim. Tap for each pistol shot. Hold for automatic rifle fire.
- Open **Play online → Custom HUD** to choose a 2–5 finger layout. Select a control and drag or nudge it, change size and opacity, mirror, undo or redo, store three layouts and export or import JSON. **Save** applies the layout. Local matches also have a four-arrow layout editor.
- Mouse and keyboard use WASD, Shift to sprint, Space to jump or drop, C to crouch, R to reload, 1 and 2 to swap weapons, 4 to heal, Q or G for cover, F to interact and X to change shoulder online. Fire with left click, aim with right click. Wall preview uses a second press to place. Escape cancels the preview.
- For offline play open ApexV8.html from disk in a WebGL2 browser. Choose the mode tile, then **CS Ranked → Deploy → Ready now** for College against bots, or **Battle Royale** for the island. The online service requires the launcher. Local and server origins each keep their own browser preferences.
- Start with Medium graphics. High and Ultra use wet-surface reflections with GPU acceleration. In local practice F7 exports a still, F8 displays renderer information and F9 starts capture on supported browsers. Actual frame rates depend on your device.

## Accounts and rollback

The host retains the V7 database directory at `.apex-fire-v7` under its home directory for compatibility. APEX_DATA overrides the location. Server sessions and handles use SQLite. Guests and live rooms are temporary. Browser progress and cosmetics stay on this device. Stop the server before backing up the entire data directory. Keep the previous V7 download and its browser profile. To roll back, stop V8 and use V7 with the saved database backup on the same port. Never run two hosts against one database.

## Build and tests

The ready-to-run page at `server/public/index.html` also contains the artwork. Keep it intact during the first build. The recovery script uses asset-index.json to recover the shared source assets and validate each SHA-256 digest. Run the following from this folder with Python 3.10+ and Node.js 24+.

```text
python build.py
python validate.py
node server/test.mjs
node server/modes-test.mjs
node server/load-test.mjs
node charge-test.cjs
node placement-test.cjs
node stairs-test.cjs
node pool-test.cjs
python package_v7.py
```

The build creates ApexV8.html, server/public/index.html and the shared server/rules.mjs. Gameplay modules include room8.js, pad8.js, scene8.js, land8.js, patch8.py, v8.css and server/{arena,field,start}.mjs. The kit includes editable additions and the compiled client from V7. Original project TypeScript and art-authoring files were unavailable.

Optional browser checks use Python Playwright and a local Chromium binary named by CHROMIUM. Run `python browser_qa.py mirror`, then `bash run8.sh` for the two-account check. Install the Python websockets package for `bash run8.sh extra` (BR) and `bash run8.sh extra cs`. Run these in sequence with port 3077 free. The load test uses simulated WebSocket players. The optional `python profile.py` runs three 60-second College samples with desktop Chrome. Neither this script nor automated mobile viewports certify a physical GPU or phone.

## Credits and scope

Apex Fire V6/V7 art, scene modules and bundled client come from the supplied game kit. V8 adds game logic, an original touch layout and new online scenes. The inherited client uses Three.js and React. The WebSocket implementation is ws with its license in server/vendor/ws. Retain all bundled notices and verify rights to inherited assets before distribution. Visual goals such as full-body inverse kinematics, photoreal materials across every map and detailed vehicle suspension remain unfinished. Local practice and online simulation differ in detail and effects.
