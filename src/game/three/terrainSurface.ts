import * as THREE from 'three';
import type {MapId} from '../catalog';
import {terrainBiome} from './terrainBiome';
import {elevation} from './coast';

// Cache only deterministic, CPU-generated surface samples for the most recent
// island. Independent geometry/attributes are built each time; no GPU resources
// or player data are retained. One large full+low pair is about 2.4 MB of floats.
let mostRecentMap:MapId|undefined;
const samples=new Map<string,Float32Array>();
export function terrainSampleCacheInfo(){return {map:mostRecentMap,entries:samples.size,bytes:[...samples.values()].reduce((n,a)=>n+a.byteLength,0)};}
export function applyTerrainSurface(geo:THREE.BufferGeometry,id:MapId,segments:number,rings:number){
 if(mostRecentMap!==id){samples.clear();mostRecentMap=id;}
 const field=geo.attributes.position;
 const key=segments+':'+rings+':'+field.count;
 let data=samples.get(key);
 if(!data){
  data=new Float32Array(field.count*4);
  const sun=id==='suryagarh',extended=sun||id==='ember_coast';
  const dry=new THREE.Color(0xc6a479),wet=new THREE.Color(0x73965e),rock=new THREE.Color(0x65736b),road=new THREE.Color(0xc1a782),neutralGrass=new THREE.Color(0xe4ead0),c=new THREE.Color();
  for(let i=0;i<field.count;i++){
   const x=field.getX(i),z=field.getZ(i),biome=terrainBiome(x,z,sun);
   const moisture=THREE.MathUtils.smoothstep(biome.wet,.24,.77);
   const shoulder=1-THREE.MathUtils.smoothstep(Math.min(Math.abs(x),Math.abs(z)),5,9);
   c.copy(dry).lerp(wet,moisture).lerp(rock,THREE.MathUtils.smoothstep(biome.rock,.63,.87)*.64).lerp(road,shoulder*.8);
   // The recorded GPU frame showed central grass looking almost black/brown:
   // the photographed grass is already naturally dark and the former vertex
   // tint multiplied that darkness a second time. Recover its actual color
   // in the central landscaped village with a gradual fade into existing terrain.
   const village=(1-THREE.MathUtils.smoothstep(Math.hypot(x,z),85,126))*(1-shoulder);
   c.lerp(neutralGrass,village*.58);
   data[i*4]=extended?elevation(x,z,sun):field.getY(i);data[i*4+1]=c.r;data[i*4+2]=c.g;data[i*4+3]=c.b;
  }
  // Production only calls this with the full and reduced island rings.
  // Protect the cache from unexpected caller dimensions.
  if(samples.size>=2)samples.clear();
  samples.set(key,data);
 }
 const colors=new Float32Array(field.count*3);
 for(let i=0;i<field.count;i++){
  field.setY(i,data[i*4]);colors[i*3]=data[i*4+1];colors[i*3+1]=data[i*4+2];colors[i*3+2]=data[i*4+3];
 }
 geo.setAttribute('color',new THREE.BufferAttribute(colors,3));geo.computeVertexNormals();
}
