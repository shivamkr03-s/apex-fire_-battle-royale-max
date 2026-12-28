import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {StreetscapeLayout} from './tropicalStreetscape';

type Bed=StreetscapeLayout['beds'][number];
type Site={x:number;z:number;yaw:number};
export type CoastalStreetLayout={lamps:Site[];drains:Site[];signs:Site[]};
const center=(b:Bed)=>({x:(b.x0+b.x1)/2,z:(b.z0+b.z1)/2});

/** Slim street furniture remains inside established decorative verges.
 * Flush drainage grilles sit inside the existing pavement and never touch
 * the road. The arrangement is stable across match restarts. */
export function coastalStreetLayout(layout:StreetscapeLayout):CoastalStreetLayout {
 const lamps:Site[]=[],signs:Site[]=[],drains:Site[]=[];
 for(const side of [-1,1]){
  const beds=layout.beds.filter(b=>Math.sign(center(b).x)===side).sort((a,b)=>a.z0-b.z0);
  let last=-Infinity;
  for(const b of beds){
   const p=center(b);
   if(p.z-last<13)continue;
   // Locate the column at the far verge edge; clear of the pavement,
   // all three central plant placements and the old route.
   lamps.push({x:p.x+side*1.13,z:p.z-.7,yaw:side===1?Math.PI:0});
   last=p.z;
  }
  for(const target of [-26,43]){
   const options=beds.filter(b=>Math.abs(center(b).z-target)<14);
   if(!options.length)continue;
   const b=options.reduce((a,c)=>Math.abs(center(a).z-target)<=Math.abs(center(c).z-target)?a:c);
   const p=center(b);
   if(signs.some(s=>Math.hypot(s.x-p.x,s.z-p.z)<3))continue;
   signs.push({x:p.x+side*.99,z:p.z+1.32,yaw:side===1?-Math.PI/4:Math.PI/4});
  }
  last=-Infinity;
  for(const b of layout.walks.filter(b=>Math.sign(center(b).x)===side).sort((a,b)=>a.z0-b.z0)){
   const p=center(b);
   if(p.z-last<12)continue;
   drains.push({x:p.x-side*.69,z:p.z,yaw:0});last=p.z;
  }
 }
 return {lamps,signs,drains};
}
function joined(parts:THREE.BufferGeometry[]){
 const g=mergeGeometries(parts,false);parts.forEach(p=>p.dispose());
 if(!g)throw new Error('street furniture geometry mismatch');
 g.computeBoundingSphere();return g;
}
const cyl=(r1:number,r2:number,h:number,y:number,segments=12)=>new THREE.CylinderGeometry(r1,r2,h,segments).translate(0,y,0);
const box=(w:number,h:number,d:number,x:number,y:number,z=0)=>new THREE.BoxGeometry(w,h,d).translate(x,y,z);

function batch(parent:THREE.Group,name:string,geo:THREE.BufferGeometry,mat:THREE.Material,sites:readonly Site[]){
 if(!sites.length){geo.dispose();mat.dispose();return;}
 const m=new THREE.InstancedMesh(geo,mat,sites.length),o=new THREE.Object3D();
 for(let i=0;i<sites.length;i++){
  const p=sites[i];o.position.set(p.x,.027,p.z);o.rotation.y=p.yaw;o.updateMatrix();m.setMatrixAt(i,o.matrix);
 }
 m.name=name;m.castShadow=false;m.receiveShadow=true;m.computeBoundingBox();m.computeBoundingSphere();parent.add(m);
}
function lamppostMetal(){
 // Original curved contemporary coastal luminaire. The tapered shaft and
 // turned collar take the light naturally; no lamps or shadow maps are added.
 const curve=new THREE.CatmullRomCurve3([
  new THREE.Vector3(0,3.55,0),new THREE.Vector3(.11,3.92,0),
  new THREE.Vector3(.44,4.24,0),new THREE.Vector3(.88,4.31,0),
  new THREE.Vector3(1.12,4.31,0),
 ]);
 return joined([
  cyl(.17,.19,.16,.08),cyl(.11,.14,.48,.36),
  cyl(.055,.081,3.34,2.0),
  new THREE.TubeGeometry(curve,18,.055,8,false),
  box(.46,.115,.22,1.17,4.3),
  box(.32,.07,.17,1.19,4.37),
 ]);
}
function drainageMetal(){
 const pieces:THREE.BufferGeometry[]=[
  box(.42,.014,.64,0,.006), // weathered inset cast frame
 ];
 for(let i=-5;i<=5;i++)pieces.push(box(.31,.009,.024,0,.016,i*.048));
 return joined(pieces);
}
function signMetal(){
 return joined([
  cyl(.047,.058,2.13,1.065,10),cyl(.11,.13,.12,.06,10),
  box(1.21,.48,.047,0,1.88),
  box(.1,.08,.065,0,1.58),
 ]);
}
function signMaterial(){
 let map:THREE.Texture;
 if(typeof document!=='undefined'){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=208;
  const c=canvas.getContext('2d');
  if(c){
   c.fillStyle='#28554e';c.fillRect(0,0,512,208);
   c.strokeStyle='#d2c99e';c.lineWidth=7;c.strokeRect(12,12,488,184);
   c.fillStyle='#e9e2c8';c.textAlign='center';c.font='bold 61px sans-serif';
   c.fillText('COAST ROAD',256,88,448);c.font='28px sans-serif';
   c.fillText('VILLAGE WALK  •  WATERFRONT',256,156,450);
   map=new THREE.CanvasTexture(canvas);
  }else map=flatSign();
 }else map=flatSign();
 map.colorSpace=THREE.SRGBColorSpace;map.needsUpdate=true;
 const mat=new THREE.MeshStandardMaterial({map,roughness:.86,side:THREE.DoubleSide});
 mat.addEventListener('dispose',()=>map.dispose());return mat;
}
const flatSign=()=>new THREE.DataTexture(new Uint8Array([40,85,78,255]),1,1);

export function buildCoastalStreetFurniture(layout:CoastalStreetLayout){
 const root=new THREE.Group();root.name='coastal-street-furniture';root.userData.airHidden=true;
 root.userData.lampCount=layout.lamps.length;root.userData.drainCount=layout.drains.length;
 root.userData.signCount=layout.signs.length;root.userData.visualOnly=true;
 const metal=new THREE.MeshStandardMaterial({color:0x777f7b,roughness:.67,metalness:.48});
 batch(root,'coastal-lamp-curved-metal',lamppostMetal(),metal,layout.lamps);
 batch(root,'coastal-lamp-frosted-diffuser',box(.385,.024,.175,1.17,4.229),new THREE.MeshStandardMaterial({color:0xc8d1c7,roughness:.39,emissive:0x77775c,emissiveIntensity:.12}),layout.lamps);
 batch(root,'paving-drain-cast-iron',drainageMetal(),new THREE.MeshStandardMaterial({color:0x454b47,roughness:.87,metalness:.35}),layout.drains);
 batch(root,'coast-wayfinding-posts',signMetal(),new THREE.MeshStandardMaterial({color:0x777f76,roughness:.74,metalness:.48}),layout.signs);
 const panels=new THREE.PlaneGeometry(1.17,.44).translate(0,1.88,.027);
 batch(root,'coast-wayfinding-panels',panels,signMaterial(),layout.signs);
 return root;
}
