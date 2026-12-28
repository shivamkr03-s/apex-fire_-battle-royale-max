export type TextureScope=boolean|'lobby';
export type SurfaceKey='sandstone'|'tarmac'|'grass'|'cobble'|'concrete';
export type SurfaceChannel='map'|'normalMap'|'roughnessMap';
export const surfaceKeys:readonly SurfaceKey[]=['sandstone','tarmac','grass','cobble','concrete'];
// The deck uses photographed tarmac PBR and cobble albedo. Terrain foliage,
// water synthesis and all other atlas cells are reserved for an actual world.
export function texturePlan(scope:TextureScope,channel:SurfaceChannel):readonly SurfaceKey[]{
 if(scope===true)return surfaceKeys;
 if(scope==='lobby')return channel==='map'?['tarmac','cobble']:['tarmac'];
 return [];
}
export const needsTerrainTextures=(scope:TextureScope)=>scope===true;
