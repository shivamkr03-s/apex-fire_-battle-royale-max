# V4 coastal cottage art
Reference direction: original tropical coastal buildings in the user's reference have stone/concrete weathering, real material detail, roofs and shaded openings. This update implements the **geometry and material treatment**, not a replacement backdrop.

The six central exploration cottages plus the Iron/Container Harbor, Bluewater/Lakeside Resort, Coastal Fishing Village and Residential Township houses receive:
- physical metre-space UVs on original masonry envelopes (1.65 m per repeat), with desaturated mineral colours and deterministic damp/salt weathering;
- a shallow pressed-rib steel roof mesh, with every vertex inside the exact original walkable slab;
- thin metal opening trim that remains on the existing walls and does not fill open doors or windows;
- spatially separated 180 m batches and air-detail culling for opening trim.

All original collision boxes, doors, stairs, loot placements, cover, terrain and game rules remain intact. There are 6/14/22 enhanced houses respectively on Emerald Island/Ember Coast/Suryagarh. No new downloaded asset is added to the manifest. Existing world concrete PBR derives from the licensed photo atlas listed in ASSET_CREDITS.md. The roof reuses the existing Poly Haven Corrugated Iron 02 (CC0, https://polyhaven.com/a/corrugated_iron_02) diffuse, normal and roughness maps listed under industrial cladding. On a map without an industrial hall, this requests the existing 106,531-byte texture triplet once; loading failure retains a neutral steel fallback. New geometry is original and independently implemented.

Tests: focused mesh bounds, real roof ridges, material UV/vertex colours, open routes and roof elevation; actual integration builds all three BR worlds and compares every representative original shell box. Existing scene integration includes terrain, landmark and transport bounds across the six maps. Current desktop/physical phone screenshots and frame-time comparison remain unverified. This is a targeted art change, not a claim of AAA parity.
