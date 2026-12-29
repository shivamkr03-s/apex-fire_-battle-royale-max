# Apex Fire V6 • Alpine

Private offline WebGL2 prototype. Download Apex-Fire-V6-Ultra.html and open it directly in Chrome or Edge on a laptop. Wait for the detailed character to load. Press Enter, use the tile above Deploy, choose CS Ranked, then Deploy and Ready Now. This launches the 4v4 local bot arena. Lone Wolf uses Monsoon Docks. Battle Royale starts aboard the island transport.

## Controls

WASD moves. Shift sprints. Mouse aims the camera. Click fires and right mouse aims. R reloads, X changes shoulder, Space jumps, C crouches, Q or G places a wall, F interacts, E uses an ability, 4 heals and M opens the map. F8 toggles a readout of WebGL renderer, internal size, rolling median frame rate, 95th percentile frame time and draw counts. It appears after several rendered frames. The browser chooses the graphics adapter. Both renderer paths request high performance.

At College, run through the arcades toward the center. Look to the left and right for two small brick classrooms between the large halls. Enter the ground floor via the central opening or take the outside stairway to the roof. The big surrounding halls remain scenery. The first CS round starts with shop rules and a sidearm. Blue and gold detailing is a cosmetic layer. The wall preview button cycles between 100%, 75%, 50% and 25% integrity.

## Rebuild

Extract the source ZIP, open the extracted directory and use Python 3.10+.

    python build.py
    python validate.py
    node stairs-test.cjs
    node placement-test.cjs
    node charge-test.cjs
    node pool-test.cjs

Validation and logic tests need Node.js. For browser smoke tests install Python Playwright and its Chromium and FFmpeg binaries. Set CHROMIUM to the Chromium executable. Run test.py for CS, gallery.py for the wall gallery, br.py for the island, docks.py for the shipyard. They use software rendering and write local screenshots. test.py records a silent WebM. profile.py runs a separate three-sample stationary test in locally installed Chrome.

Run python rollback_v5.py to reconstruct the old V5 build in a new V5-recovery directory. V5 and V6 use identical original web-assets. The recovery was checked against the original HTML byte for byte. Back up browser data independently. Browser storage may be isolated by local file path.

## Code and art

The project derives from the supplied V5 Frostline release based on Stage 18 client da4f1faa8ecb01afcbc249d172a481f852945985. The client is compiled JS with a Three.js runtime. The original TypeScript and server were unavailable. The build checks patch locations and embeds dependencies offline.

- alpine.js builds the character pack, snow ridges, dock structure, weapon trim, ice shell, crest and damage layers.
- district.js adds the wings, roofs, stairways, tree clusters, masonry, courtyard paving, harbor cranes and rain.
- coast.js handles biome colors, sea material and the driver's bounded dust pool.
- frame.js reads the existing renderer without creating a second animation loop.
- nightfall.js, aurora.js, college.js, combat.js and polar.css integrate these with the existing scene and effects.

The reference sheets inform the design. Neither is embedded as scenery. The inherited models, textures, audio and code remain subject to their original terms. Brick, foliage, ground and window textures come from the supplied project. Added meshes are built procedurally. Redistribution rights for the underlying assets have not been independently verified. No public upload or deployment.
