import * as THREE from 'three';
import type {BuiltWorld,ObstacleBox} from './worldBuilder';
import type {PhotoSurface,ProceduralTexturePack} from './materials';
import {tile} from './landscape';
import {buildArchitecturalContact} from './architecturalContact';

/** An original compact urban exhibition court. Every substantial object uses
 * a visible solid box with matching scene bounds; decor is shallow/flush,
 * not a hidden collider. No new combat rules or simulated mechanics. */
export type CourtBlock={id:string;x:number;z:number;width:number;depth:number;height:number;style:'facade'|'planter'|'service'|'boundary'};
export const MERIDIAN_RADIUS=39;
export const meridianCourtBlocks:readonly CourtBlock[]=[
 ...[-1,1].flatMap(x=>[-1,1].map(z=>({id:`meridian-hall-${x}-${z}`,x:22*x,z:13*z,width:12,depth:14,height:7.1,style:'facade' as const}))),
 ...[-1,1].flatMap(x=>[-1,1].map(z=>({id:`meridian-planter-${x}-${z}`,x:7*x,z:11*z,width:3.8,depth:3.8,height:.92,style:'planter' as const}))),
 ...[-1,1].map(x=>({id:`meridian-service-${x}`,x:17*x,z:0,width:3.4,depth:7,height:2.65,style:'service' as const})),
 {id:'meridian-kiosk',x:0,z:0,width:5.2,depth:4.6,height:2.45,style:'service'},
 ...[-1,1].flatMap(s=>[
  {id:`meridian-boundary-x-${s}`,x:40*s,z:0,width:1.5,depth:82,height:3.3,style:'boundary' as const},
  {id:`meridian-boundary-z-${s}`,x:0,z:40*s,width:79,depth:1.5,height:3.3,style:'boundary' as const},
 ]),
];

type Frame={x:number;y:number;z:number;w:number;h:number;d:number;c:number};
class Parts{
 private data:Frame[]=[];
 box(x:number,y:number,z:number,w:number,h:number,d:number,c:number){this.data.push({x,y,z,w,h,d,c});}
 build(name:string,material:THREE.MeshStandardMaterial,shadow=false){
  const geo=new THREE.BoxGeometry(1,1,1),mesh=new THREE.InstancedMesh(geo,material,this.data.length);
  for(const [i,p] of this.data.entries()){
   const m=new THREE.Matrix4().makeScale(p.w,p.h,p.d).setPosition(p.x,p.y,p.z);
   mesh.setMatrixAt(i,m);mesh.setColorAt(i,new THREE.Color(p.c));
  }
  mesh.name=name;mesh.castShadow=shadow;mesh.receiveShadow=true;mesh.computeBoundingBox();mesh.computeBoundingSphere();return mesh;
 }
}
const surface=(photo:PhotoSurface|undefined,fallback:THREE.Texture,color:number,roughness=.82)=>{
 const mat=new THREE.MeshStandardMaterial({map:photo?.map??fallback,normalMap:photo?.normalMap??null,roughnessMap:photo?.roughnessMap??null,color,roughness:photo?1:roughness});
 mat.normalScale.set(.48,.48);return mat;
};
function ground(group:THREE.Group,tex:ProceduralTexturePack){
 const photo=tex.photo;
 const asphalt=surface(photo?.tarmac,tex.tarmac,0xb9b9b3,.92),paver=surface(photo?.cobble,tex.cobble,0xe2d3bb,.9);
 const concrete=surface(photo?.concrete,tex.cobble,0xc5c6bd,.87);
 const slab=(name:string,x:number,z:number,w:number,d:number,y:number,mat:THREE.Material,scale=3.4)=>{
  const mesh=new THREE.Mesh(tile(new THREE.BoxGeometry(w,.10,d),scale),mat);
  mesh.name=name;mesh.position.set(x,y-.05,z);mesh.receiveShadow=true;group.add(mesh);
 };
 // Flush asphalt under the entire yard, tiled exhibition square, then four
 // side concourses. Distinct textures are deliberately physical-scale UVs.
 slab('meridian-weathered-asphalt',0,0,88,88,0,asphalt,4.5);
 slab('meridian-court-pavers',0,0,27,27,.014,paver,2.8);
 for(const s of [-1,1]){
  slab('meridian-side-concourse-'+s,31*s,0,10.2,77,.012,concrete,3.15);
  slab('meridian-entrance-apron-'+s,0,32*s,49,11,.014,concrete,3.15);
 }
 const marks=new Parts(),grates=new Parts();
 // Pavers have mechanical expansion joints and paired drainage grates; no
 // collision, floor level or playable surface change.
 for(const s of [-1,1]){
  for(const z of [-28,-20,-12,-4,4,12,20,28]){
   marks.box(25.9*s,.019,z,.12,.008,5.6,0xd8ceae);
   grates.box(27.2*s,.020,z,.56,.01,1.18,0x5d6260);
   for(let j=0;j<7;j++)grates.box(27.2*s,.027,z-.49+j*.16,.49,.008,.052,0x292e31);
  }
  for(let x=-18;x<=18;x+=4){
   marks.box(x,.020,25.8*s,2.1,.008,.12,0xb4ad98);
   marks.box(x,.020,27.7*s,2.1,.008,.075,0xaea58c);
  }
 }
 for(let a=-12;a<=12;a+=3){
  marks.box(a,.018,0,.04,.006,26.8,0x6a6b60);
  marks.box(0,.019,a,26.8,.006,.04,0x6a6b60);
 }
 group.add(marks.build('meridian-flush-paving-seams',new THREE.MeshStandardMaterial({roughness:.91})),grates.build('meridian-iron-drainage',new THREE.MeshStandardMaterial({metalness:.30,roughness:.75})));
}
function signMaterial(){
 let texture:THREE.Texture;
 if(typeof document!=='undefined'){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
  const ctx=canvas.getContext('2d');
  if(ctx){
   ctx.fillStyle='#173431';ctx.fillRect(0,0,512,128);
   ctx.strokeStyle='#d0b38a';ctx.lineWidth=3;ctx.strokeRect(8,8,496,112);
   ctx.fillStyle='#ece0c8';ctx.textAlign='center';ctx.font='700 36px sans-serif';ctx.fillText('MERIDIAN COURT',256,53,476);
   ctx.font='22px sans-serif';ctx.fillStyle='#c6ad8b';ctx.fillText('EXHIBITION DISTRICT  •  04',256,91,476);
   texture=new THREE.CanvasTexture(canvas);
  }else texture=new THREE.DataTexture(new Uint8Array([23,52,49,255]),1,1);
 }else texture=new THREE.DataTexture(new Uint8Array([23,52,49,255]),1,1);
 texture.colorSpace=THREE.SRGBColorSpace;texture.needsUpdate=true;
 const mat=new THREE.MeshStandardMaterial({map:texture,roughness:.74});
 mat.addEventListener('dispose',()=>texture.dispose());return mat;
}
function cityHorizon(group:THREE.Group){
 const blocks=new Parts(),glass=new Parts(),caps=new Parts();
 // Low-count surrounding skyline outside the arena radius. It never adds
 // playable solids, is visible on Low, and has no runtime updates or lights.
 for(let i=0;i<16;i++){
  const a=i*Math.PI/8+.16,r=65+(i%4)*8,x=Math.cos(a)*r,z=Math.sin(a)*r;
  const w=7+(i%3)*2,d=8+(i%4),h=12+(i*7%16);
  blocks.box(x,h/2-1,z,w,h,d,[0x8d938c,0x686f70,0xb5afa2][i%3]);
  caps.box(x,h-1.15,z,w,.28,d,0x79786d);
  for(let level=1.9;level<h-2;level+=2.7){
   for(const side of [-1,1]){
    glass.box(x,level,z+side*(d/2+.008),w-.42,1.07,.016,0x576d73);
    glass.box(x+side*(w/2+.008),level,z,.016,1.07,d-.42,0x576d73);
   }
  }
 }
 const root=new THREE.Group();root.name='meridian-original-city-horizon';
 root.add(blocks.build('distant-limestone-and-concrete',new THREE.MeshStandardMaterial({roughness:.97})),glass.build('distant-window-bands',new THREE.MeshStandardMaterial({roughness:.59,metalness:.12})),caps.build('distant-roof-lines',new THREE.MeshStandardMaterial({roughness:.90})));group.add(root);
}

export function buildMeridianCourt(tex:ProceduralTexturePack):BuiltWorld{
 const group=new THREE.Group();group.name='meridian-fight-court';
 const obstacles:ObstacleBox[]=[],photo=tex.photo;
 ground(group,tex);
 const mat={
  facade:surface(photo?.sandstone,tex.sandstone,0xe0cbaa,.87),
  planter:surface(photo?.concrete,tex.cobble,0xd3c5a7,.93),
  service:surface(photo?.concrete,tex.cobble,0x93a19e,.83),
  boundary:surface(photo?.sandstone,tex.sandstone,0xbcae97,.93)
 };
 const relief=new Parts(),window=new Parts(),metal=new Parts(),masonry=new Parts(),foliage=new Parts();
 const sign=signMaterial();
 let signCount=0;
 for(const b of meridianCourtBlocks){
  const {x,z,width:w,depth:d,height:h,style,id}=b;
  const solid=new THREE.Mesh(tile(new THREE.BoxGeometry(w,h,d),2.3),mat[style]);
  solid.name=id;solid.position.set(x,h/2,z);solid.castShadow=solid.receiveShadow=true;group.add(solid);
  const o={id,minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,minY:0,maxY:h,mesh:solid};obstacles.push(o);
  // All face decoration lies at most 4cm from its declared solid envelope.
  const face=(batch:Parts,axis:'x'|'z',side:number,u:number,y:number,width:number,height:number,shade:number,th=.022,offset=.015)=>{
   batch.box(axis==='x'?x+side*(w/2+offset):x+u,y,axis==='z'?z+side*(d/2+offset):z+u,
     axis==='x'?th:width,height,axis==='z'?th:width,shade);
  };
  if(style==='planter'){
   // Blue-green mosaic lower course, enclosed painted planter art below
   // its existing geometric upper edge. No extra branches over the walk.
   for(const axis of ['x','z'] as const)for(const s of [-1,1]){
    const span=axis==='x'?d:w;
    face(masonry,axis,s,0,.22,span-.06,.26,0x627a74,.032,.012);
    face(relief,axis,s,0,.79,span-.03,.16,0xd4c9b2,.034,.016);
    for(let u=-span*.43;u<span*.43;u+=.49)face(metal,axis,s,u,.22,.017,.25,0x9caa9a,.016,.03);
   }
   foliage.box(x,h+.018,z,w-.38,.035,d-.38,0x4b6753);
   // Subtle leaf-like mosaics, flush to the planter's top.
   for(let i=0;i<8;i++)foliage.box(x+(i%4-1.5)*.69,h+.04,z+(Math.floor(i/4)-.5)*.87,.5,.018,.72, i%2?0x6a7d5d:0x374e40);
   continue;
  }
  if(style==='boundary'){
   for(const axis of ['x','z'] as const)for(const s of [-1,1]){
    const span=axis==='x'?d:w;
    face(relief,axis,s,0,h-.14,span-.02,.20,0xd1c6af,.035,.015);
    face(masonry,axis,s,0,.28,span-.02,.40,0x827f73,.024,.015);
    for(let j=-span/2+.8;j<span/2-.4;j+=3.2)face(relief,axis,s,j,1.61,.17,2.55,0xa49b89,.026,.015);
   }
   continue;
  }
  const isHall=style==='facade';
  for(const axis of ['x','z'] as const)for(const s of [-1,1]){
   const span=axis==='x'?d:w;
   const frameColors=[0x394b4b,0x47645e,0x64716a,0x52605d];
   face(masonry,axis,s,0,.39,span-.04,.58,0x8d8c7c,.022,.012);
   face(relief,axis,s,0,h-.25,span-.015,.34,0xdfcfb6,.026,.012);
   if(isHall){
    face(relief,axis,s,0,3.16,span-.02,.34,0xc9b799,.027,.013);
    face(metal,axis,s,0,5.77,span-.05,.13,0x896f58,.023,.015);
   }
   const count=isHall?Math.floor(span/2.75):Math.max(1,Math.floor(span/2.1)),step=span/(count+.42);
   for(let i=0;i<count;i++){
    const u=(i-(count-1)/2)*step;
    face(relief,axis,s,u-step*.44,h*.53,.19,h*.82,0xdfd1b9,.028,.014);
    if(isHall){
     for(const y of [1.82,4.66]){
      const frameW=step*.74,frameH=1.48;
      face(metal,axis,s,u,y,frameW,frameH,0x263b40,.024,.014);
      face(window,axis,s,u,y,frameW-.16,frameH-.15,frameColors[(i+(s>0?1:0)+(axis==='x'?1:0))%4],.018,.028);
      face(metal,axis,s,u,y,.044,frameH-.13,0xbaab8f,.012,.035);
      face(metal,axis,s,u,y-.23,frameW-.15,.043,0x9b937f,.015,.035);
     }
    }else{
     face(metal,axis,s,u,1.34,step*.72,1.46,0x354742,.026,.014);
     face(window,axis,s,u,1.34,step*.66,1.34,0x5d7976,.018,.028);
     for(let k=0;k<7;k++)face(metal,axis,s,u,.79+k*.17,step*.65,.032,0x53625e,.020,.031);
    }
   }
  }
  // Two concourse-facing enamel plaques use the same original canvas texture.
  if(isHall)for(const s of [z>0?-1:1]){
   const board=new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w-.8,6.4),1.60),sign);
   board.position.set(x,6.02,z+s*(d/2+.034));board.rotation.y=s===1?0:Math.PI;
   board.name='original-meridian-enamel-plaque';group.add(board);signCount++;
  }
 }
 const details=new THREE.Group();details.name='meridian-facade-pbr-and-detail';
 details.add(
  relief.build('meridian-sandstone-relief',new THREE.MeshStandardMaterial({roughness:.86}),false),
  masonry.build('meridian-patina-and-base-panels',new THREE.MeshStandardMaterial({roughness:.89})),
  metal.build('meridian-metal-window-and-louver-frames',new THREE.MeshStandardMaterial({roughness:.61,metalness:.40})),
  window.build('meridian-opaque-tinted-window-glazing',new THREE.MeshStandardMaterial({roughness:.35,metalness:.23,envMapIntensity:.68})),
  foliage.build('meridian-planter-top-inlay',new THREE.MeshStandardMaterial({roughness:.91}))
 );
 const contact=buildArchitecturalContact(obstacles,()=>0);contact.name='meridian-architectural-contact';
 group.add(details,contact);cityHorizon(group);
 group.userData.originalMeridianCourt=true;group.userData.enamelPlaqueCount=signCount;
 // Four clear starting positions per side support existing local 4v4 and 1v1
 // without changing those modes' match logic.
 const spawn=(side:number)=>[-6,-2,2,6].map(x=>new THREE.Vector3(x,0,side*29));
 return {group,obstacles,spawnPointsA:spawn(1),spawnPointsB:spawn(-1),lootSpots:[],vehicles:[],arenaRadius:MERIDIAN_RADIUS,safeZoneMaxRadius:MERIDIAN_RADIUS,skyColor:0x9eb5c5,fogColor:0xc4bcb2,groundHeightAt:()=>0,animatedParts:[]};
}
