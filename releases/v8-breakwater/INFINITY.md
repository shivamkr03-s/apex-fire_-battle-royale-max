# Apex Fire · V9 Hyper Realism

## Play

Open `ApexFireV9.html` in a recent desktop browser with hardware acceleration enabled. Keep the page open during loading. Local Battle Royale and Clash Squad work from the download. The online button connects to the hosted game. Monster Rift is also embedded for offline play in V9. For live matchmaking use Play Online. It needs a network connection.

For the complete local website, extract the ZIP first. With Node.js 24 or newer, double-click `Start-Online.cmd` on Windows or run `node server/start.mjs` in the extracted folder. Visit http://127.0.0.1:3077/ and enter the lobby. Use separate browser profiles to join a private room as two guests. Local profiles are separate from live accounts. Keep the server window open. Windows users can use Command Prompt for the .cmd commands.

In a local match, use WASD, mouse look, left and right mouse, Shift, Space, R, number keys and the displayed interaction hints. On phones, use landscape, drag the joystick and drag from Fire to steer your aim. Use Settings to adjust HUD positions, sizes and opacity. In online island matches, open the tactical map with M or tap the minimap. Pick a destination, follow the shrinking circle and watch for supply drops. Z cycles 1×, 2× and 4×. V changes the vehicle camera. Online rooms require other human clients. The offline local matches include bots.

## V9 gameplay

The engine picks Smooth on devices reporting up to four CPU threads, Balanced on other touch devices and Cinematic on other desktops. An existing manual quality choice wins. In the graphics panel choose Cinematic for maximum detail or disable BR hit particles. Fire drag remains independent of the movement stick. For BR only, base damage is now scaled to 66% before armor in both local and server rules. CS keeps the previous damage.

For a ride, select local Suryagarh Island BR, jump, land and look around for the HORSE distance marker. Stand nearby and use F or the touch interaction button. Steer with WASD or the stick and use the same action to dismount. A clear patch of ground is needed. The trail horse is local. Real online rooms retain shared server vehicles and decorative wildlife.

Open Monster Rift from the title or lobby. Move with WASD or a touch stick. Q fires, E chains lightning, Space dodges and R activates a 2.25-second shield with an 8.5-second cooldown. Time a block to send out a short-range shockwave. It gains power at level 3. The Sovereign guards at 65% and 28% health. Choose Combat audio at launch or pause.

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

The outputs are `ApexV8.html` for single-file use, `server/public` for the Node host and `../static` for deployment at the root of a web origin. Serve the static directory over HTTP. Keep all the files together. The single file is renamed ApexFireV9.html for distribution. The web version loads assets on demand. The backend includes its WebSocket dependency. Optional Google login requires the configured provider and `npm ci --prefix server`. See the hosting notes and server configuration for secure production deployment. Never add secrets to the client or the ZIP.

## Scope

This release continues the existing V8.8 client, original island and college arenas. The live lobby and island renderer, bot matches, online room simulation and standalone Rift have distinct assets and feature sets. Some advanced art, map, replay, social and ranked systems in the project brief remain incomplete. Graphics depend heavily on the device. Real Android and iOS performance needs physical device testing. See ASSET_CREDITS.md and the release QA report.

## Monster Rift rebuild

To rebundle the modified Rift engine, use Three.js 0.187.0 and esbuild. From this directory run the following before the Python build. These developer dependencies are unnecessary for playing the included build.

```sh
npm install --no-save --package-lock=false three@0.187.0 esbuild
npx esbuild monster-rift-source.mjs --bundle --minify --format=esm --outfile=web-assets/monster-rift.mjs
node field9-test.mjs
node rift-rules-test.mjs
```

The original V8 folder name and internal build filenames are retained for compatibility with existing hosting. The V9 field update builds on the V8 Infinity checkpoint.

### V9 WebGPU skeleton compatibility hotfix
The RTX 3050 Windows device test exposed a WebGPU validation error: the 50-joint horse's WebGL bone texture pads the matrix array to 4096 bytes, but Three r187's uniform buffer is only 3200 bytes. GPU presentation temporarily exposes exactly 50 matrices through a shared typed-array view during each draw, then restores the full legacy texture backing array, including on errors. The real horse GLB and actual Three binding upload helper reproduce the old failure and pass the corrected 50-draw regression. This fixes the identified interop issue without changing model poses, gameplay state or saved preferences.

### V9 movement and transport correction
Local BR/training transport now checks swept body separation against other vehicles (including the ridable trail horse) and nearby visible wildlife before committing each movement. Online shared vehicles use the same authoritative contact check; online decorative horses avoid the current server vehicle snapshots visually without becoming network mounts. Spawning avoids existing vehicles, and hidden wildlife does not leave an invisible collision proxy. The regression exercises forward/reverse, long frame intervals, moving pairs, terrain contact, seated rider synchronization and local/server integration.
The new locomotion pass keeps the existing rig and movement rules, with speed-linked stance/swing, heel-to-toe foot lift, support-driven pelvic shift and counterrotation, less exaggerated sprint lean and smoother start/stop. The compiled pose regression uses the actual field GLB in four movement directions, with/without held items and through aim and acceleration transitions; 15,360 frames passed. This is original procedural skeletal animation, not motion capture, and does not establish visual fidelity on every phone.

### V9.2 gameplay presentation stability
Visible slow online frames longer than 500 ms were incorrectly discarded as suspension events, preventing automatic resolution reduction in severely overloaded matches. Repeated slow visible frames now count, while hidden tabs and isolated resume gaps still reset or skip sampling. The performance meter reports sustained sub-2 FPS rather than retaining an older faster window. When planar reflections repeatedly exceed the frame budget, the environmental reflection remains and the extra planar pass is temporarily suspended; the pass recovers once rendering is stable. The user's quality preference, manual resolution, movement simulation, input and match state are not changed.
The compact landscape lobby also reserves a distinct vertical band for all seven navigation buttons between the profile and operator footer. This fixes the visible overlap with the profile's XP panel at 844 × 390.
Ground-only bag, wall, healing, skill and equipment-slot widgets are hidden during BR transport, free-fall and glide (but remain in the HUD studio and reappear when landed). Drop, steering, map, health and pause remain available.

### V9.3 exact terrain frustum culling
The large island's high-resolution ring formerly submitted all 256,000 triangles whenever a portion was visible. Spatial tiles partition the existing triangle index list without decimation. Tiles share the original vertex attributes and material, have bounds covering every referenced vertex, and preserve the original ring object for ground sampling and raycasts. The flight LOD and terrain/vehicle collision remain unchanged. On an actual local Suryagarh browser scene, the 96 tiles reduced total submitted scene triangles from 574,650 to 452,630; 394,854 to 185,742; 401,456 to 211,564; and 797,582 to 777,852 at four fixed cameras. Draw calls increase by 23–77; these are geometry counts, not a hardware FPS guarantee. The separate Three.js geometry fixture checks the exact triangle multiset and 32 viewing angles (48.4% median reduction in terrain triangles alone).
When rendering is sustainedly overloaded and auto resolution is selected, the existing near decorative foliage LOD selects the Balanced budget until stable frames return. The user's actual setting, terrain, collisions, character motion, vehicles and items remain intact. Explicit resolution overrides retain the selected foliage tier.

### V9.4 WebGPU submission backpressure
The optional WebGPU renderer previously encoded and submitted a new frame on each render callback, without checking outstanding GPU work after initial validation. A slow GPU could accumulate stale frames. The renderer now permits at most two outstanding submissions; when busy it leaves the last GPU canvas visible and renders the newest world/camera on the next free callback. No gameplay simulation or inputs are dropped by this coalescing. Queue completion promises are shared with startup validation, errors retain the existing WebGL fallback, and disposal/cancellation are covered. The actual bundled helper's deferred-queue regression attempts 150 frames while the queue cannot complete: two submitted, 148 coalesced, then rendering resumes after completion. The diagnostic meter now explicitly labels callback FPS and exposes the queue depth, coalesced count and last submission-to-completion wall time; this is not a GPU timestamp or measured physical screen refresh rate.

### V9.5 software WebGL frame-loop ownership
The old software-renderer delay returned only its initial timeout ID. If a
GPU fence was still unsignaled after that timeout, recursive polling and the
fence could survive cancelling or disposing a lobby, match, armory or emote
preview. The compiled regression reproduces the original stale timer after
the first poll. One cancellable handle now owns all subsequent poll timers,
the final callback and the fence. Cancelling removes the actual pending timer
and releases the fence once; context loss and unavailable fence APIs retain
a safe delayed retry. The five existing cancellation call sites use the
same helper, including ordinary paused-loop timeouts. Gameplay state, user
quality preferences and WebGPU rendering are unchanged. This is a lifecycle
fix, not a promise of higher hardware FPS.
Actual Chromium software lobby QA additionally held one real WebGL fence in
the unsignaled state, opened the map/mode chooser, and observed the renderer
release it (one creation, at least nine polls, one release, zero active).
The chooser closed and the original lobby resumed without page exceptions.

### V9.5 account form feedback
The username field no longer silently truncates a pasted email address at
20 characters. Inline feedback explains that a game username is 3–20
letters, digits or underscores, and the Google button is a separate flow.
Invalid email/username or short game password cannot be submitted. No
email addresses or Google passwords are sent or saved by the local account
method. Nothing changes in the account database, API credentials, cookies
or provider verification. The live Google button still requires the owner
to configure their official OAuth client ID and server-side secret.

### V9.6 adaptive software fallback
The local and online Auto-resolution modes previously excluded software WebGL,
so a slow browser could continue drawing at full CSS pixel density even under
sustained overload. The same bounded resolution controller now uses a
conservative 10-FPS target for software fallback, leaves the explicit quality
preset and manual resolution untouched, recovers toward its original ceiling
when rendering stabilizes, and ignores hidden/resume gaps in the online loop.
The online intentional 100-ms throttle itself no longer counts as overload.
The local diagnostic correctly identifies Auto resolution even for Cinematic.
This does not change simulation or claim a particular hardware frame rate.

Actual Chromium software CS: 844 px CSS width, 708 px backing buffer
(0.84 ratio), Cinematic preset/Auto remained stored, HUD visible, no page
exception. This verifies adaptive resolution, not physical GPU FPS.

## V9.7 Meridian

The downloadable edition is named ApexFire-Meridian.html. Start in the rendered hangar. Enter Lobby keeps the same character and graphics context. Choose Squad preview for a local inspection, Daylight for the original mountain deck and Show face to lift the default operator's visor. Back to lobby restores the regular party. Gear previews and selection do not add human players. The loading art can remain visible while the actual 3D model is decoding.

* CS local play offers a one-tap loadout when affordable. It uses current credits and buys armor when there is enough budget. The server shop keeps its existing prices. Bots vary their approach and pause between bursts. Reviving takes sustained contact and damage interrupts it.
* On Suryagarh and Ember Coast, look for water towers, fan palms and the red signal after landing. The delivery uses ground and obstacle checks and can be skipped if no safe site is available. Online Kestrel uses its server supply location.
* A broken armor plate is indicated on a confirmed hit. Headshots no longer halt local simulation. Low-cost touch devices retain their existing automatic preset selection.
* In Monster Rift, dodge inside an attack warning circle in the final 0.22 seconds of windup to recharge Lightning. Cast within 2.6 seconds to break the current guard and hit harder. The timer and the orange warning zone help with timing.
* Offline Rift is bundled into the HTML file. Google login requires a provider configuration on the online host.

### Editing this release

Run the normal rebuild commands above. To regenerate the optional art sources, run Blender 4.3.2 from the release folder with `blender -b -P tools/meridian_blender.py`. This replaces the two generated mesh files. For changes to the Monster Rift rules or scene, install Three.js 0.187.0 and esbuild 0.28.2 in your development folder. Run `npx esbuild monster-rift-source.mjs --bundle --format=esm --minify --outfile=web-assets/monster-rift.mjs` before rebuilding. No modelling tool is required to play the cached build.
