# Apex Fire · Monster Rift

Open /challenge.html for a standalone solo run, or /monster-rift.html for the same game with a lobby link. There are no account, payment or personal information prompts. Each contract stores a personal best in this browser. The eight-level game uses its own keys to keep the earlier scores intact. Scores are local and unverified.

## Objective and replay

Clear eight levels, defeat 24 enemies and seal the Rift. Block incoming attacks, dodge in the last 220 milliseconds to power up lightning, and shatter the final guardian’s defenses. Each level begins with a skippable introduction outside scored time. A kill restores five HP and a perfect dodge restores eight. Every intermission adds ten maximum HP and 19 percent of base spell power. Expedition restores 35 HP between levels. Tempest gives 18, increases enemy health and damage, and multiplies the score by 1.35.

Each kill earns 250 and each cleared level earns 600. Perfect dodges earn 180 up to 32 times and shield counters earn 100 up to 24 times per run. Victory awards 2,500 and a speed bonus starting at 3,200, declining by ten per second. Each point of damage taken costs two points.

WASD or arrows move. Q casts fire, E chains lightning, R shields and Space dodges. Hold to repeat casts. On phones use the joystick and abilities together. Choose Custom HUD from the start or pause screen. Select and drag a control, adjust its size and opacity, and press Save HUD. Portrait and landscape layouts are independent. Reset restores the default layout. Sound and stylized red monster hit particles start disabled.

## Rendering and credits

The Three.js WebGL2 scene uses original procedural armour, fan blades, curved horns, wing membranes, a rigged operator, shared materials, instancing, dynamic lights and pooled hit particles. The compatibility view uses Canvas 2D with the same rules. It simplifies the artwork and effects. This release reuses the existing credited operator, Poly Haven Red Sandstone Wall and Rock Face 02 (CC0) and Three.js (MIT). The source generates the new shapes and audio effects. See ASSET_CREDITS.md, graphics-lab-three-MIT.txt and field-operator-MIT.txt.

## Build and tests

From releases/v8-breakwater with three 0.187.0 and esbuild 0.28.2 installed, run

    npx esbuild eight-source.mjs --bundle --format=esm --minify --outfile=web-assets/monster-rift.mjs
    node challenge-test.mjs
    python publish_static.py /tmp/apex-static

Both HTML routes reference the same bundle. The active simulation is rift-eight.mjs. Earlier five-stage files remain for legacy tests. Test runs use simulated control inputs for both contracts. Targeted unit tests exercise individual encounters, including charge, slowing, guard break and perfect dodge. The production change is isolated to the two entry pages, their bundle, and manifest entries. The lobby and BR/CS services require no changes.

## Rift Blade update
F / Sword begins a timed three-strike combo, Shift / Sprint consumes regenerating stamina. Expedition starts with 120 HP and Tempest with 130 HP, with 118% base spell power; monsters move 8% faster. Four original ruin walls have collision while intact. Sword, elemental powers and monster impacts can shatter the walls; pieces animate from the actual Blender-authored mesh, and passage becomes traversable. Both contracts use the updated rules; personal best keys are separate from prior scoring rules. The challenge entry hides the optional blood-effect control. Original BR and CS gameplay remain unchanged.
