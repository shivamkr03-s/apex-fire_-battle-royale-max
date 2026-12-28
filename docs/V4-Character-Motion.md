# V4 Character Gallery & Movement

This patch changes avatar presentation only. It does not change fictional equipment, its virtual prop transforms or anchor definitions, movement velocity, collision, attack outcome, balance, control input, or profile state.

## Character gallery
The hero and squad previews opt into a dedicated gallery pose; the same LobbyScene is used by the vault preview. Slow breathing, asymmetrical hip weight, slight opposing torso motion and a quieter neck pose give the standing avatar a more relaxed display silhouette. The visible virtual prop retains the same local position and orientation as before. Existing palm contact remains independently aligned to the original control rig rather than repositioning any equipment.

The licensed skins retain their original finger skeleton and model geometry. The gallery gently curls the visual fingers relative to each model's saved local rest rotations. The effect is confined to gallery presentation, blends out with an emote, and never accumulates joint offsets. The low-detail original avatar receives the same small display-hand silhouette.

## Player walk and sprint
Cadence now transitions smoothly from walking through sprinting, the left/right stance knee absorbs a small part of the weight shift, and forward/lateral steps have distinct bounded arcs. The presentation direction blends on reversal instead of immediately flipping its hip pose; the actual requested/simulated movement remains unchanged. Ground support now uses the transformed local virtual sole, including ankle tilt, instead of treating the ankle center as a fixed vertical offset.

## Verification
Focused tests cover actual decoded licensed Field, Female, Commander, Arctic Specter and Ember Vanguard skins in the gallery; unchanged virtual prop transform, finite and bounded gallery posture, visual palm reference distance below .045 model units, non-accumulating cosmetic fingers, direction reversals, exact local sole support and prior emote/scene/character regressions. TypeScript and production Vite build pass. This demonstrates skeleton/contact and build correctness, not a physical-device graphics or FPS comparison.
