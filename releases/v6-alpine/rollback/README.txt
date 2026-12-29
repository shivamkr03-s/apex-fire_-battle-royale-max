APEX FIRE V5   /   FROSTLINE
Offline prototype for local matches against bots

Play
Open Apex-Fire-V5-Frostline.html in a WebGL2 browser with hardware acceleration.
Press Enter, select the mode tile above Deploy, pick CS Ranked and check that
Meridian College is displayed. Deploy, buy gear within budget and press Ready Now.
For the Glacial Crest variant, first open Flux Walls, select Glacial Crest and
equip it. The Integrity button cycles through 100%, 48% and 16% in preview.
It does not change match health. In CS the shop controls the weapons available
in each round. Select Battle Royale to use the original island and aircraft.

WASD moves, mouse looks, left fires, right aims, R reloads, Space jumps,
C crouches, X swaps shoulder, Q or G places cover, E activates skill,
4 heals, M opens map. The on-screen buttons also work. If cover is denied,
back away from other players and solid objects.

Rebuild
Extract the source archive. With Python 3.10+ run python build.py here.
It reads the compiled client and assets in web-assets, verifies patch sites
and writes the single offline HTML beside this file. No server or npm install
is needed to play. This is the supplied compiled client with editable JS,
CSS and build patches. Original TypeScript and server sources were unavailable.
Keep the supplied Stage 18 kit as a separate rollback. No original files were
edited in place. Existing storage keys are unchanged. Browsers can isolate
local storage per HTML path, so a new file may start a fresh profile.

Validation
python validate.py (Node required)
node pool-test.cjs
node charge-test.cjs
node placement-test.cjs
With Python Playwright installed, set CHROMIUM to an installed Chromium
executable (default /tmp/chromium) and run python test.py, python gallery.py
or python br.py. These offline smoke tests force software rendering.
profile.py is optional and needs installed desktop Chrome plus Playwright.
It collects three 60-second stationary spawn samples, each in a clean context.
Keep Chrome visible and discard hidden or interrupted samples. This is a
diagnostic, not an automated route benchmark or a guarantee of framerate.

Changes
college.js builds brick arcades, lintels, new freight cover, window recess
details, a static low-preset shadow projection, dock trim, cobalt rail accents
and an ice mantle. nightfall.js integrates the new geometry with the existing
weapon, terrain and barrier renderers. polar.css adds preview controls.
build.py connects CS Ranked, camera offsets, cover retry, damage preview
and offline embedding. The new structural pillars and cargo share simulation
bounds. Arch spans above head height are decorative. The full path still
needs tests for high shots, bot movement around columns and camera clipping.

Asset provenance
The original Stage 18 kit supplied the compiled client, Three.js runtime,
models, materials, environments, UI and existing sound. Upstream commit
da4f1faa8ecb01afcbc249d172a481f852945985. Retain existing attribution.
Granite and sash textures are converted from the supplied rain-darkened
granite promenade pavement and weathered colonial college window artwork.
Brick color, normal and roughness maps are from the supplied campus set.
New geometry is procedural. No UI screenshot or target image is used as
game scenery. Asset redistribution permissions have not been independently
verified. This package is for private testing.

Scope
This is a playable iteration. The new College is a CS arena. It is not
connected to the island. No online server, new music, new motion capture,
new economy, full HUD overhaul, snow district or replacement operator meshes
are included. The original loadout, store, character and other mode systems
remain in place. No public deployment. See evidence/ for actual browser frames.
