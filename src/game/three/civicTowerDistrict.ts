import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {tile} from './landscape';
import type {ObstacleBox} from './worldBuilder';

const box=(id:string,x:number,z:number,base:number,w:number,h:number):ObstacleBox=>({id,minX:x-w/2,maxX:x+w/2,minY:base,maxY:base+h,minZ:z-w/2,maxZ:z+w/2});

/** Exact old stepped shaft and solid cap; decorative lantern above has no new collider. */
export function civicTowerLayout(name:string,cx:number,cz:number){
  const z=cz+37;
  return [...Array.from({length:7},(_,j)=>box(name,cx,z,j*3,7-j*.6,3)),box(name,cx,z,21,5,.5)];
}

class MasonryBatch {
  private geos:THREE.BufferGeometry[]=[];
  add(g:THREE.BufferGeometry,tint:number){
    const c=new THREE.Color(tint),a=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<a.length;i+=3){a[i]=c.r;a[i+1]=c.g;a[i+2]=c.b;}
    g.setAttribute('color',new THREE.BufferAttribute(a,3));
    // Standardize indexed and non-indexed prism/circle geometry before merge.
    if(g.index){const old=g;g=g.toNonIndexed();old.dispose();}this.geos.push(g);
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,tint:number){
    this.add(tile(new THREE.BoxGeometry(w,h,d),2.4).translate(x,y,z),tint);
  }
  face(g:THREE.BufferGeometry,tint:number,x:number,y:number,z:number,yaw:number){this.add(g.rotateY(yaw).translate(x,y,z),tint);}
  finish(parent:THREE.Group,name:string,material:THREE.MeshStandardMaterial){
    const merged=mergeGeometries(this.geos)!;this.geos.forEach(g=>g.dispose());this.geos.length=0;
    merged.computeBoundingSphere();const mesh=new THREE.Mesh(merged,material);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh;
  }
}

/** Rich civic architecture replaces otherwise identical stacks at two old POIs.
 * The same original eight collider boxes and visual cap envelope are preserved. */
export function addCivicTowerDistrict(group:THREE.Group,obstacles:ObstacleBox[],name:string,cx:number,cz:number,
  concreteMaterial?:THREE.MeshStandardMaterial){
  const lighthouse=name==='Coastal Lighthouse',z=cz+37;
  const district=new THREE.Group();district.name=name+' civic tower';district.userData.towerKind=lighthouse?'lighthouse':'clock';group.add(district);
  const stone=new MasonryBatch(),detail=new MasonryBatch(),fixtures=new MasonryBatch();
  const pale=lighthouse?0xe8e3d2:0xd5b58c,band=lighthouse?0xa74935:0xa57650,edge=lighthouse?0xb5bdb8:0xe6c99d;
  const bronze=lighthouse?0x3f5b5e:0x6a5340,dark=0x263940;
  const parts=civicTowerLayout(name,cx,cz);parts.forEach(p=>obstacles.push(p));
  for(let j=0;j<7;j++){
    const w=7-j*.6,y=j*3,tint=lighthouse?(j%2?band:pale):pale;
    // Recess 8 cm from the old walls to fit real cornice and pilaster relief.
    stone.box(cx,y+1.5,z,w-.16,3,w-.16,tint);
    for(const [h,t,th] of [[.13,edge,.26],[2.84,edge,.32]] as const)stone.box(cx,y+h,z,w,th,w,t);
    const cornice=w-.04;
    stone.box(cx,y+.37,z,cornice,.16,cornice,band);
    stone.box(cx,y+2.56,z,cornice,.14,cornice,band);
    for(const sx of [-1,1])for(const sz of [-1,1])stone.box(cx+sx*(w/2-.18),y+1.5,z+sz*(w/2-.18),.36,2.46,.36,edge);
    if(j===6&&!lighthouse)continue; // top tier carries actual clock dials instead
    // Recessed-looking ventilation/lattice panels are backed by a solid wall.
    for(let face=0;face<4;face++){
      const angle=face*Math.PI/2,extent=w/2-.039,fx=cx+Math.sin(angle)*extent,fz=z+Math.cos(angle)*extent;
      const panelWidth=j===0?1.18:.83,panelHeight=j===0?1.85:1.28;
      detail.face(new THREE.BoxGeometry(panelWidth,panelHeight,.048),dark,fx,y+1.5,fz,angle);
      detail.face(new THREE.BoxGeometry(panelWidth+.18,.1,.07),bronze,fx,y+1.5-panelHeight*.5-.04,fz,angle);
      for(let k=0;k<4;k++)detail.face(new THREE.BoxGeometry(panelWidth*.87,.07,.015),bronze,fx+Math.sin(angle)*.031,y+1.5+(k-1.5)*panelHeight*.2,fz+Math.cos(angle)*.031,angle);
    }
  }
  // Original solid platform extends to exactly 21.5 m.
  stone.box(cx,21.25,z,5,.5,5,edge);
  // Crown/cabin retains original x/z ±1.5 and y=21.5..24.5 visual envelope.
  detail.box(cx,21.62,z,3,.24,3,bronze);
  detail.box(cx,24.38,z,3,.22,3,bronze);
  for(const sx of [-1,1])for(const sz of [-1,1])detail.box(cx+sx*1.4,22.98,z+sz*1.4,.20,2.40,.20,bronze);
  for(let face=0;face<4;face++){
    const angle=face*Math.PI/2,fx=cx+Math.sin(angle)*1.34,fz=z+Math.cos(angle)*1.34;
    // Opaque glazing avoids refraction costs. The warm lens is visual art only,
    // not a directional beacon, navigation device or actual light source.
    fixtures.face(new THREE.BoxGeometry(2.55,2.12,.07),lighthouse?0xbda978:0x6e7c7d,fx,22.98,fz,angle);
    detail.face(new THREE.BoxGeometry(.075,2.16,.14),bronze,fx,22.98,fz,angle);
    detail.face(new THREE.BoxGeometry(2.55,.08,.14),bronze,fx,22.28,fz,angle);
    detail.face(new THREE.BoxGeometry(2.55,.08,.14),bronze,fx,23.56,fz,angle);
  }
  // Existing decorative roof's 4×4×.37 envelope is retained; layered rim/ridge.
  detail.box(cx,24.49,z,4,.15,4,bronze);
  detail.box(cx,24.61,z,3.65,.12,3.65,bronze);
  detail.box(cx,24.73,z,3.05,.1,3.05,bronze);
  if(!lighthouse){
    // Original 4-face clock artwork, physically recessed into upper tier. Dial,
    // ticking indices and hands are genuine geometry, not a generic flat box.
    for(let face=0;face<4;face++){
      const angle=face*Math.PI/2,axis=new THREE.Vector3(Math.sin(angle),0,Math.cos(angle));
      const faceAt=(d:number)=>[cx+axis.x*d,19.49,z+axis.z*d] as const;
      const dial=(g:THREE.BufferGeometry,tint:number,d:number)=>{const [x,y,z]=faceAt(d);detail.face(g,tint,x,y,z,angle);};
      dial(new THREE.CircleGeometry(1.05,48),bronze,1.632);
      dial(new THREE.CircleGeometry(.94,48),0xf1e2b6,1.65);
      dial(new THREE.RingGeometry(.94,1.018,48),0xb99562,1.656);
      for(let n=0;n<12;n++){
        const a=n*Math.PI/6,r=.81;
        const mark=new THREE.BoxGeometry(n%3===0?.072:.042,n%3===0?.17:.11,.012).rotateZ(-a).translate(Math.sin(a)*r,Math.cos(a)*r,0);
        dial(mark,0x3e3830,1.674);
      }
      // Static fictional clock time to avoid per-frame updates for scenery.
      for(const [a,len,w] of [[-.86,.46,.079],[.84,.67,.052]] as const){
        const hand=new THREE.BoxGeometry(w,len,.015).translate(0,len*.37,0).rotateZ(a);
        dial(hand,0x3a332d,1.682);
      }
      dial(new THREE.CircleGeometry(.078,16),0x8c603c,1.692);
    }
  }
  const masonryMaterial=concreteMaterial?.clone()??new THREE.MeshStandardMaterial({roughness:.92});masonryMaterial.vertexColors=true;
  stone.finish(district,'civic-stone-shaft',masonryMaterial);
  detail.finish(district,lighthouse?'lighthouse-metal-lantern':'clock-dial-and-trim',new THREE.MeshStandardMaterial({vertexColors:true,roughness:.67,metalness:.32}));
  fixtures.finish(district,'civic-opaque-crown-glazing',new THREE.MeshStandardMaterial({vertexColors:true,roughness:.36,metalness:.06,emissive:lighthouse?0xd1b575:0x202d31,emissiveIntensity:lighthouse?.19:.05}));
  return district;
}
