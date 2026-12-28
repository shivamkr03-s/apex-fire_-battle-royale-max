# Meridian Fight Court (V4 local arena)

**Entry point:** Lobby → Select Game Mode and Map → CS Ranked, Clash Squad, or Lone Wolf → Meridian Fight Court → Confirm selection → Deploy.

This is an original local arena using the current game engine and bot modes, not an online map or a copy of a commercial map. The existing three island maps and three older arena maps keep their original IDs, default selections and behavior. The new ID is `meridian_court`; normal route persistence supports it using the existing `apex.route` key.

The 78-unit-diameter playable court is a distinct, compact location with an exhibition-district theme. It reuses the game's existing licensed photographic concrete, sandstone, cobble and asphalt textures, and adds original physical-scale paving, shallow joints, iron drainage, warm facade relief, opaque tinted panes, enamel plaques, low mosaic planters, contact shading and a distant original skyline. No added external graphic assets or image dependencies. The signage has a browser-generated canvas texture and a deterministic headless fallback. The new map uses approximately 39 rendered meshes and 24,844 triangles inclusive of instances; no dynamic lights and no per-frame scenery allocation.

The map registers 15 ordinary solid obstacle boxes with geometry at the exact declared extents. Decorative face trim stays within a few centimetres of the solids; floor detail remains flush; the skyline lies outside the playable perimeter. All eight starting points lie in one connected clear navigable region. The existing local CS and Lone Wolf phase/game logic is unchanged. The new arena owns complete facade visuals and does not request redundant window/scenery GLBs.

Focused test coverage: actual new world construction, photographic material assignments, bounded geometry, collider agreement, connected walkable region, actual local match starts with existing phases/participant counts, prior mode defaults and saved-route compatibility, and honest map selection/preview labeling. Native device visual and frame-rate verification remain separate work.
