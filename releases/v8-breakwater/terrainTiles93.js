// Exact spatial tiling of the existing island terrain. No decimation,
// collision, height sampling, material changes or gameplay changes.
// Keep the original mesh as the height-sampler and raycast owner.
function terrainTiles93(world,screen){
 const mesh=world?.group?.children.find(o=>o.userData.flightTerrainFull)
 const geo=mesh?.geometry,index=geo?.index,position=geo?.attributes.position
 if(!mesh||!index||!position||index.count<90000||Array.isArray(mesh.material)||mesh.userData.terrainTiles93)return null
 if(geo.groups.length>1||geo.drawRange.start!==0||geo.drawRange.count<index.count)return null
 const cell=Math.max(120,world.arenaRadius/5),map=new Map(),vec=new U()
 const originalMaterial=mesh.material
 // Tiles partition triangles by centroid, preserving every original index
 // and all vertex attributes. A tile's local bounds include its full edges.
 for(let i=0;i<index.count;i+=3){
  const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
  const x=(position.getX(a)+position.getX(b)+position.getX(c))/3
  const z=(position.getZ(a)+position.getZ(b)+position.getZ(c))/3
  const col=Math.floor(x/cell),row=Math.floor(z/cell),key=col+':'+row
  let tile=map.get(key)
  if(!tile){tile={indices:[],bounds:new xl()};map.set(key,tile)}
  tile.indices.push(a,b,c)
  for(const v of [a,b,c])tile.bounds.expandByPoint(vec.fromBufferAttribute(position,v))
 }
 if(map.size<4||map.size>180)return null
 geo.computeBoundingSphere()
 const pieces=[]
 for(const [key,tile] of map){
  const g=new rd()
  for(const [name,attribute] of Object.entries(geo.attributes))g.setAttribute(name,attribute)
  g.setIndex(tile.indices)
  g.boundingBox=tile.bounds
  g.boundingSphere=geo.boundingSphere.clone()
  tile.bounds.getCenter(g.boundingSphere.center)
  g.boundingSphere.radius=tile.bounds.getSize(vec).length()*.5+.001
  const part=new J(g,originalMaterial)
  part.name='Terrain tile '+key
  part.receiveShadow=mesh.receiveShadow;part.castShadow=mesh.castShadow
  part.renderOrder=mesh.renderOrder;part.layers.mask=mesh.layers.mask
  part.frustumCulled=true
  // Keep existing CPU raycasts on original geometry only.
  part.raycast=()=>{}
  mesh.add(part);pieces.push(part)
 }
 // Three still traverses children of a mesh with an invisible material.
 // The original position array, ring parameters and identity remain
 // accessible to the slope and foliage samplers.
 mesh.material=new yd({visible:false})
 mesh.userData.terrainTiles93=true
 if(screen?.dataset)screen.dataset.terrainTiles=String(pieces.length)
 return {mesh,pieces}
}

// During sustained load only the nearby decorative foliage budget is
// reduced; distant fallback tree art remains. Terrain and all collision,
// vehicles, loot, actors, HUD, and the saved quality preference stay intact.
function foliageTier93(stage){
 const preset=stage.config.graphicsPreset
 const tier=!stage.config.resolutionScale&&stage.cadence?.reflectionSuppressed&&['high','ultra'].includes(preset)?'medium':preset
 if(stage.renderer?.domElement?.dataset)stage.renderer.domElement.dataset.foliageTier=tier
 return tier
}
