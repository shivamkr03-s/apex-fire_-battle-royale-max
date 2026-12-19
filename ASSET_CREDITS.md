# Asset credits

## Artwork, models and sound

- The supplied sunset environment and tile atlas are in public/oasis.png and public/terrain.png. Their original authors and redistribution terms were not supplied. Verify rights before public or commercial redistribution.
- The catalog, weapon, vehicle, outfit, animal, animation, map-building and audio code started from the existing project. The new models are derived from that code. Ambient music, gunfire and UI effects use Web Audio oscillators and procedural noise. This update added no samples from other games.
- The studio and field models in public/assets/characters are generated locally with scripts/bake.ts. Run npm.cmd run bake after changing a mesh or clip. Runtime outfits use the same rig with independently cloned bones. The textile map is computed in operator.ts. No external mocap, face scans or downloaded animation packs are included.
- The generated models and geometry are stylized. For an artist-authored replacement, provide a meter-scale glTF 2.0 skinned character facing +Z, with the hierarchy and rest transforms from phantom-studio.glb, including hips, torso, head, headWorldAnchor, left/right Arm, Forearm, Leg, Shin and Ankle. Match the bind pose and joint lengths for the arm solver. Preserve idle, stride, sprint, crouch, reload and heal tracks. Validate field and studio variants with the simulation tests. Use the existing source fallback for missing files.

## Library notices

[Three.js](https://github.com/mrdoob/three.js) (MIT) includes the glTF importer and exporter, SkeletonUtils, RoomEnvironment, BufferGeometryUtils and MeshoptDecoder integration. [Meshoptimizer](https://github.com/zeux/meshoptimizer) uses the MIT license. See [Lucide’s license](https://lucide.dev/license) for the icon terms. The UI uses system fonts. React, Vite, Tailwind CSS, Express and ws use their respective package licenses. Keep dependency notices with redistributed builds. No third-party assets have been fetched in this revision.
