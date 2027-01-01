# Monster Rift · Veyr

Serve this release at the web root and open /monster-rift.html. The full run has eight levels. Boss Duel is an unranked practice encounter with Veyr. It does not save a score. Personal bests for the revised full runs use a new storage namespace.

Tap Fly or press V with at least 25 stamina. Tap again to land or use Sword above 1.55 m to dive. Ground attacks can miss at altitude. Watch stamina and switch between Close and Wide to frame the fight. The HUD editor includes the wing button.

Veyr alternates Fireball, Fly Dash, Wing Air Burst, Thunder, Flamethrower and Jaw Grab. Move outside marked strikes, avoid the direction of the fire cone and save a shield or dodge for the grab. Later phases shorten recovery. Flight does not make you immune to lightning or fire.

## Build and test

From this folder with Node, Three.js 0.187.0 and esbuild 0.28.2 installed, run

    node flight-test.mjs
    npx esbuild flight-entry.mjs --bundle --format=esm --minify --outfile=web-assets/rift-flight.mjs
    python -m http.server 8080

The standalone HTML imports the flight bundle and uses the shared Rift assets alongside the two new GLBs. Keep challenge.html and its original module separate. Refresh the static distribution manifest after rebuilding. Use ?render=3d to request WebGL2 or ?render=2d for the tactical fallback. Software WebGL rendering is very slow. Test on real hardware before setting a frame rate target.

## Model sources

    blender -b -t 2 -P rift-drake.py -- "$PWD/web-assets/rift-drake.glb"
    blender -b -t 2 -P rift-wings.py -- "$PWD/web-assets/rift-pinions.glb"

Original mesh construction and materials in Blender 4.3.2. The creator's dragon image informed the drake silhouette and palette. The pinions were modeled using a Meshy wing concept as a visual reference. Neither input image nor a Meshy model is distributed. No new external textures, audio or model files are required. Existing shared assets retain their credits and terms.
