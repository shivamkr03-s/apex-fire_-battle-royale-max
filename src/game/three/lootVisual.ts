import * as THREE from 'three';
import type {GraphicsPreset} from '../catalog';
import type {LootRarity} from '../rules';
import type {LootSpot} from './worldBuilder';
import { Surface } from './modeling';
type Kind=LootSpot['kind'];
const colors:Record<LootRarity,number>={common:0xe2e8f0,rare:0x38bdf8,epic:0xa855f7,mythic:0xf59e0b};
const geometries=new Map<string,THREE.BufferGeometry>();
const material=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.14,roughness:.68});
const ringGeo=new THREE.RingGeometry(.45,.56,18);
const beaconGeo=new THREE.CylinderGeometry(.18,.18,16,8);
const rings=new Map<number,THREE.MeshBasicMaterial>();
function ringMaterial(color:number,beacon=false){
 let m=rings.get(color);
 if(!m){m=new THREE.MeshBasicMaterial({color,transparent:true,opacity:beacon?.3:.72,side:THREE.DoubleSide,depthWrite:false});rings.set(color,m);}
 return m;
}
const dark=0x24292c,web=0x444b43,white=0xd9ded7,red=0xc94442,olive=0x647359,tan=0xb2a07d,blue=0x3c7385,teal=0x368a87,steel=0x87948f;
/** Original recognizable non-weapon supply props; all geometry is merged into one
 * vertex-coloured PBR mesh. No downloaded assets, simulated performance or size data. */
function geometry(kind:Kind,detailed:boolean){
 const key=kind+':'+detailed;const existing=geometries.get(key);if(existing)return existing;
 if(!detailed){
  // Exact original far geometry budget and envelope: 12 triangles.
  const tint:Record<Kind,number>={medkit:red,bandage:white,armor:olive,gloo:teal,ammo:tan,attachment:blue,weapon:dark,supply_drop:0x506b62};
  const geo=kind==='supply_drop'?new THREE.BoxGeometry(1.5,1.5,1.5).translate(0,.75,0):new THREE.BoxGeometry(.64,.28,.44).translate(0,.25,0);
  const c=new THREE.Color(tint[kind]),a=new Float32Array(geo.attributes.position.count*3);
  for(let i=0;i<a.length;i+=3){a[i]=c.r;a[i+1]=c.g;a[i+2]=c.b;}geo.setAttribute('color',new THREE.BufferAttribute(a,3));
  geo.computeBoundingSphere();geometries.set(key,geo);return geo;
 }
 const shell=new Surface(8);
 const pad=(c:number,x:number,y:number,z:number,w:number,h:number,d:number)=>shell.pad(c,x,y,z,w,h,d);
 if(kind==='supply_drop'){
  // A field aid/logistics container, original decorative skin only.
  pad(0x354c49,0,.64,0,1.43,1.25,1.43);
  pad(0x738e83,0,1.34,0,1.5,.19,1.5);
  {
   for(const x of [-.63,.63])for(const z of [-.63,.63]){
    pad(dark,x,.63,z,.17,1.25,.17);pad(steel,x,1.37,z,.23,.20,.23);
   }
   for(const x of [-.36,.36]){
    pad(tan,x,.66,.718,.13,.97,.04);
    pad(steel,x,1.17,.725,.18,.15,.05);
   }
   pad(white,0,.85,.725,.22,.16,.03);pad(red,0,.85,.743,.065,.105,.012);for(const x of [-.049,.049])pad(red,x,.85,.743,.031,.04,.012);
   for(const z of [-.5,.5])pad(dark,0,.09,z,1.4,.16,.13);
  }
 }else if(kind==='medkit'){
  pad(red,0,.225,0,.66,.30,.44);
  pad(0x912d35,0,.205,0,.67,.055,.45);
  pad(white,0,.381,0,.085,.027,.27);for(const x of [-.084,.084])pad(white,x,.381,0,.081,.027,.09);
  for(const x of [-.24,.24])pad(dark,x,.23,.226,.085,.095,.026);
  pad(dark,0,.404,-.14,.24,.035,.065);
 }else if(kind==='bandage'){
  pad(tan,0,.15,0,.62,.12,.38);
  for(const x of [-.14,.14]){
   shell.oval(white,x,.24,0,.13,.15,.16);
   pad(0xa3a59c,x,.24,0,.048,.31,.31);
  }
 }else if(kind==='armor'){
  pad(olive,0,.22,0,.55,.29,.41);
  pad(0x33433b,0,.35,-.02,.37,.09,.3);
  for(const x of [-.19,.19]){
   pad(web,x,.29,.13,.1,.19,.066);
   pad(tan,x,.39,-.04,.075,.06,.23);
  }
  pad(dark,0,.155,0,.55,.055,.43);
 }else if(kind==='gloo'){
  // Abstract energy/shelter pack, not a real-world device.
  pad(dark,0,.22,0,.59,.3,.43);
  pad(teal,0,.37,0,.44,.08,.32);
  for(const x of [-.18,0,.18])pad(0x65c6bb,x,.417,0,.065,.025,.24);
  pad(steel,0,.23,.222,.18,.11,.035);
 }else{
  // Sealed fictional equipment cases; no weapon parts or technical detail.
  const tint=kind==='ammo'?tan:kind==='attachment'?blue:0x414c49;
  const w=kind==='weapon'?.73:.62,d=kind==='attachment'?.36:.4;
  pad(tint,0,.21,0,w,.27,d);
  pad(dark,0,.335,0,w,.052,d);
  for(const x of [-w*.31,w*.31]){
    pad(web,x,.2,d*.49,.07,.22,.036);
    pad(steel,x,.293,d*.52,.09,.07,.025);
  }
  pad(white,0,.364,0,.19,.013,.11);
  pad(dark,0,.385,-d*.30,.23,.025,.075);
 }
 const temp=new THREE.Group();const mesh=shell.mesh(temp);mesh.material.dispose();
 mesh.geometry.computeBoundingSphere();geometries.set(key,mesh.geometry);return mesh.geometry;
}
export function buildLootVisual(kind:Kind,rarity:LootRarity){
 const g=new THREE.Group();g.name='loot-'+kind;g.userData.lootKind=kind;
 const far=new THREE.Mesh(geometry(kind,false),material);far.name='loot-budget';g.add(far);
 const near=new THREE.Mesh(geometry(kind,true),material);near.name='loot-detail';near.visible=false;g.add(near);
 if(kind==='supply_drop'){
  const beacon=new THREE.Mesh(beaconGeo,ringMaterial(0xfacc15,true));beacon.name='loot-beacon';beacon.position.y=8;g.add(beacon);
 }else{
  const ring=new THREE.Mesh(ringGeo,ringMaterial(colors[rarity]));ring.name='loot-rarity';ring.rotation.x=-Math.PI/2;ring.position.y=.03;g.add(ring);
 }
 // No extra shadow maps for dozens of tiny objects; preserve the existing ring/beacon.
 return g;
}
export function setLootDetail(group:THREE.Group,detail:boolean){
 if(group.userData.lootDetail===detail)return;group.userData.lootDetail=detail;
 const near=group.getObjectByName('loot-detail'),far=group.getObjectByName('loot-budget');
 if(near&&far){near.visible=detail;far.visible=!detail;}
}
export function lootDetailPolicy(preset:GraphicsPreset,airborne:boolean,software:boolean){
 if(airborne)return {budget:0,radius:0};
 if(software||preset==='low')return {budget:4,radius:9};
 if(preset==='medium')return {budget:8,radius:16};
 if(preset==='high')return {budget:14,radius:24};
 return {budget:24,radius:35};
}
/** The existing visibility/rotation and pickup rules remain the authority.
 * Re-evaluate a bounded detail set only on the caller's coarse render cadence. */
export function updateLootDetail(loots:readonly LootSpot[],position:THREE.Vector3,preset:GraphicsPreset,airborne:boolean,software:boolean){
 const p=lootDetailPolicy(preset,airborne,software),max=p.radius*p.radius;
 const selected=new Set<LootSpot>();
 if(p.budget){
  const nearby=loots.filter(l=>!l.collected&&l.mesh.visible)
    .map(l=>({l,d:l.position.distanceToSquared(position)})).filter(x=>x.d<=max)
    .sort((a,b)=>a.d-b.d||a.l.id.localeCompare(b.l.id));
  for(const {l} of nearby.slice(0,p.budget))selected.add(l);
 }
 for(const l of loots)setLootDetail(l.mesh,selected.has(l));
 return selected.size;
}
