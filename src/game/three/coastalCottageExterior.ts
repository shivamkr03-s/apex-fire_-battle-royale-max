import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {Details,tile} from './landscape';
import type {ObstacleBox} from './worldBuilder';

const coastSites=['Iron Harbor','Container Harbor','Bluewater Resort','Coastal Fishing Village','Lakeside Resort','Residential Township'];
/** Focused art budget: six starter cottages plus the explicitly coastal districts.
 * Other distant repeat houses retain their old geometry and material. */
export const usesWeatheredCottage=(id:string)=>id.startsWith('cottage')||coastSites.some(site=>id.startsWith(site));
type Chunk={masonry:THREE.BufferGeometry[];roof:THREE.BufferGeometry[]};
const physicalMasonryTile=1.65,physicalRoofTile=2.7;

function setColors(g:THREE.BufferGeometry,tint:THREE.Color,base:number,metal=false){
  const p=g.attributes.position, a=new Float32Array(p.count*3);
  // Deterministic marine patina. Near-ground dampness, subtle salt bleach
  // on upper masonry and broad natural colour variation in physical space.
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i)+base,z=p.getZ(i);
    const subtle=Math.sin(x*1.23+z*.59)*.045+Math.sin(x*.85-y*2.41+z*1.51)*.02;
    const damp=metal?1:THREE.MathUtils.lerp(.63,1,THREE.MathUtils.smoothstep(y,.12,1.1));
    const c=tint.clone().multiplyScalar(THREE.MathUtils.clamp(damp+subtle,.5,1.08));
    a[i*3]=c.r;a[i*3+1]=c.g;a[i*3+2]=c.b;
  }
  g.setAttribute('color',new THREE.BufferAttribute(a,3));
}

function makeMasonry(o:ObstacleBox,tint:number,heightTop=o.maxY){
  const x=(o.minX+o.maxX)/2,z=(o.minZ+o.maxZ)/2,minY=o.minY??0;
  const w=o.maxX-o.minX,d=o.maxZ-o.minZ,h=heightTop-minY;
  // Enough vertices for waterline shading without increasing the physical
  // wall envelope. UVs map metres rather than stretching a tile over a wall.
  const g=tile(new THREE.BoxGeometry(w,h,d,w>3?3:1,h>1?3:1,d>3?3:1),physicalMasonryTile);
  g.translate(x,minY+h/2,z);
  const color=new THREE.Color(tint).lerp(new THREE.Color(0xb1b5b2),.49);
  setColors(g,color,0);return g;
}

/** Thin corrugated roof surface, formed within the old slab (never above its
 * walkable maxY). Shallow pressed ribs are geometry, not a flat decal. */
function makeRoof(o:ObstacleBox,tint:number){
  const w=o.maxX-o.minX,d=o.maxZ-o.minZ,x=(o.minX+o.maxX)/2,z=(o.minZ+o.maxZ)/2;
  const thickness=.022,n=30;
  const g=new THREE.BoxGeometry(w,thickness,d,n,1,1);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++)if(p.getY(i)>0){
    const strip=Math.round((p.getX(i)/w+.5)*n);
    // Rounded shallow repeating crest. The geometry remains <= maxY;
    // physics continues using the old roof height exactly.
    p.setY(i,thickness*.5-(strip%2===0?0:.017));
  }
  g.computeVertexNormals();
  tile(g,physicalRoofTile);
  g.translate(x,o.maxY-thickness/2,z);
  setColors(g,new THREE.Color(tint).lerp(new THREE.Color(0xb6b6ad),.78),0,true);
  return g;
}

/** Bounded chunk batches reuse the world's existing photo PBR texture pack
 * and the already-licensed industrial Corrugated Iron 02 maps. No new
 * requests except those three existing iron files if a map had no factory. */
export class CoastalCottageExterior {
  private readonly chunks=new Map<string,Chunk>();
  private readonly trim=new Details();
  private houses=0;
  addSurface(o:ObstacleBox,tint:number,roof=false){
    const key=Math.floor((o.minX+o.maxX)/2/180)+':'+Math.floor((o.minZ+o.maxZ)/2/180);
    const a=this.chunks.get(key)??{masonry:[],roof:[]};
    this.chunks.set(key,a);
    if(roof){
      a.masonry.push(makeMasonry(o,tint,o.maxY-.022));a.roof.push(makeRoof(o,tint));
    }else a.masonry.push(makeMasonry(o,tint));
  }
  addOpeningRelief(x:number,z:number){
    this.houses++;
    // Thin painted metal jambs and lintels live on the solid masonry faces.
    // Never a pane, closed shutter, centre bar or other shape through a
    // real door/window opening. The 14mm face trim is purely decorative.
    for(const side of [-1,1]){
      const f=x+side*4.625,front=z+side*4.115;
      const edge=0x5b6562,light=0x89918a;
      this.trim.box(f, .965,z,.018,.055,2.56,light);
      this.trim.box(f,2.39,z,.018,.078,2.66,edge);
      for(const k of [-1,1]){
        this.trim.box(f,1.68,z+k*1.36,.018,1.33,.12,edge);
        this.trim.box(x+k*.965,1.21,front,.108,2.38,.018,edge);
      }
      this.trim.box(x,2.445,front,1.87,.078,.018,light);
    }
  }
  finish(group:THREE.Group,concrete:THREE.MeshStandardMaterial|undefined,steel:THREE.MeshStandardMaterial){
    if(!this.houses)return;
    const shell=new THREE.Group();shell.name='coastal-weathered-cottage-shells';shell.userData.cottageCount=this.houses;
    const roofs=new THREE.Group();roofs.name='coastal-corrugated-roof-panels';roofs.userData.cottageCount=this.houses;
    const trim=new THREE.Group();trim.name='coastal-cottage-opening-relief';trim.userData.airHidden=true;
    const masonry=concrete?.clone()??new THREE.MeshStandardMaterial({roughness:.91});
    masonry.vertexColors=true;
    const build=(geos:THREE.BufferGeometry[],material:THREE.MeshStandardMaterial,parent:THREE.Group)=>{
      if(!geos.length)return;
      const geometry=mergeGeometries(geos)!;geos.forEach(g=>g.dispose());geometry.computeBoundingSphere();
      const m=new THREE.Mesh(geometry,material);m.castShadow=m.receiveShadow=true;parent.add(m);
    };
    for(const {masonry:walls,roof} of this.chunks.values()){
      build(walls,masonry,shell);build(roof,steel,roofs);
    }
    this.trim.build(trim,new THREE.MeshStandardMaterial({roughness:.69,metalness:.24}),180);
    group.add(shell,roofs,trim);
  }
}
