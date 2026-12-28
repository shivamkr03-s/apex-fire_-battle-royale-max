import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {ObstacleBox} from './worldBuilder';
import {Details,tile} from './landscape';

export type RetainingKind='dam'|'bridge'|'quarry';
export function retainingLayout(name:string,cx:number,cz:number):ObstacleBox[]{
  return Array.from({length:7},(_,i)=>{const k=i-3,x=cx+k*7,z=cz+38;return {id:name+k,minX:x-2,maxX:x+2,minY:0,maxY:2.8+(k%2===0?2.8:0),minZ:z-4.5,maxZ:z+4.5};});
}
const kindOf=(name:string):RetainingKind=>name==='Mountain Dam'?'dam':name==='Riverside Bridge'?'bridge':'quarry';

/** Existing licensed sandstone PBR reused with quarry-specific color. No new file. */
function quarryStone(name:string){
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,color:name==='Blackstone Quarry'?0x817e75:0xbda17a,roughness:.94});
  if(typeof document==='undefined')return mat;
  const loader=new THREE.TextureLoader(),owned:THREE.Texture[]=[];let disposed=false;
  mat.addEventListener('dispose',()=>{disposed=true;owned.forEach(t=>t.dispose());owned.length=0;});
  void Promise.allSettled(['/fort-stone-diff.jpg','/fort-stone-normal.jpg','/fort-stone-rough.jpg'].map(url=>loader.loadAsync(url).then(t=>{
    if(disposed){t.dispose();return null;}owned.push(t);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t;
  }))).then(results=>{
    if(disposed)return;const maps=results.map(r=>r.status==='fulfilled'?r.value:null);
    if(maps.some(t=>!t)){owned.forEach(t=>t.dispose());owned.length=0;return;}
    const [albedo,normal,rough]=maps as THREE.Texture[];albedo.colorSpace=THREE.SRGBColorSpace;
    mat.color.set(0xffffff);mat.map=albedo;mat.normalMap=normal;mat.normalScale.set(.65,.65);mat.roughnessMap=rough;mat.roughness=1;mat.needsUpdate=true;
  });return mat;
}
class SurfaceBatch{
  private geos:THREE.BufferGeometry[]=[];
  constructor(private metres:number){}
  part(g:THREE.BufferGeometry,color:number){
    g=tile(g,this.metres);if(g.index){const old=g;g=g.toNonIndexed();old.dispose();}
    const c=new THREE.Color(color),a=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<a.length;i+=3){a[i]=c.r;a[i+1]=c.g;a[i+2]=c.b;}
    g.setAttribute('color',new THREE.BufferAttribute(a,3));this.geos.push(g);
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,color:number){this.part(new THREE.BoxGeometry(w,h,d).translate(x,y,z),color);}
  // Original chiseled prism: eight-edge cross section rather than a rounded cube.
  prism(x:number,y:number,z:number,w:number,h:number,d:number,cut:number,color:number){
    const a=w/2,b=d/2,r=Math.min(cut,a*.65,b*.65),s=new THREE.Shape();
    s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.lineTo(a,-b+r);s.lineTo(a,b-r);s.lineTo(a-r,b);s.lineTo(-a+r,b);s.lineTo(-a,b-r);s.lineTo(-a,-b+r);s.closePath();
    const g=new THREE.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:1}).rotateX(-Math.PI/2).translate(x,y-h/2,z);this.part(g,color);
  }
  mesh(parent:THREE.Group,name:string,mat:THREE.MeshStandardMaterial){
    if(!this.geos.length)return;
    const g=mergeGeometries(this.geos)!;this.geos.forEach(o=>o.dispose());this.geos.length=0;g.computeBoundingSphere();
    const mesh=new THREE.Mesh(g,mat);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
  }
}

/** Three original infrastructure interpretations of formerly identical solid
 * cover blocks. No new walkway, water simulation, traversal or physical gaps. */
export function addRetainingDistrict(group:THREE.Group,obstacles:ObstacleBox[],name:string,cx:number,cz:number,concrete?:THREE.MeshStandardMaterial,asphalt?:THREE.MeshStandardMaterial){
  const kind=kindOf(name),d=new THREE.Group();d.name=name+' retaining works';d.userData.infrastructureKind=kind;d.userData.retainingBlockCount=7;group.add(d);
  const masonry=new SurfaceBatch(kind==='quarry'?2:2.5),trim=new Details(),deck=new SurfaceBatch(2.4);
  const old=retainingLayout(name,cx,cz);obstacles.push(...old);
  const quarryPalette=name==='Blackstone Quarry'?[0x778082,0x8f9090,0x746e6a,0x696f74]:[0xe3c7a0,0xccac89,0xd4b48d,0xe2be94];
  for(const [i,o] of old.entries()){
    const x=(o.minX+o.maxX)/2,z=(o.minZ+o.maxZ)/2,h=o.maxY;
    if(kind==='quarry'){
      // Solid recessed core + visibly cut staggered courses, not loose,
      // traversable boulders. All relief stays within the old solid dimensions.
      masonry.box(x,(h-.13)/2,z,3.82,h-.13,8.82,quarryPalette[i%4]);
      const courses=h>3?6:3,step=h/courses;
      for(let row=0;row<courses;row++){
        const y=(row+.5)*step;
        for(const s of [-1,1]){
          // Long sides use six stone blocks, with staggered starts and thin seams.
          const cuts=row%2?[0,.75,2.25,3.75,5.25,6.75,8.25,9]:[0,1.5,3,4.5,6,7.5,9];
          for(let k=0;k<cuts.length-1;k++){
            const centre=z-4.5+(cuts[k]+cuts[k+1])/2;
            masonry.prism(x+s*1.945,y,centre,.11,step-.025,cuts[k+1]-cuts[k]-.035,.035,quarryPalette[(i+k+row+s+8)%4]);
          }
          for(let k=0;k<3;k++){
            const centre=x-2+(k+.5)*4/3;
            masonry.prism(centre,y,z+s*4.445,4/3-.035,step-.025,.11,.035,quarryPalette[(i+row*2+k+2)%4]);
          }
        }
      }
      for(let k=0;k<4;k++)masonry.prism(x,h-.065,z+(k-1.5)*2.225,3.96,.13,2.21,.09,quarryPalette[(i+k)%4]);
      // Cosmetic old quarry cut alignment along top visible edges only.
      for(const s of [-1,1])trim.box(x+s*1.95,h-.11,z,.055,.12,8.85,0x766d5b);
      continue;
    }
    const light=kind==='dam'?0xbcc8c5:0xd0cbc0,dark=kind==='dam'?0x4e6669:0x626d6c;
    const top=kind==='bridge'?h-.05:h;
    masonry.box(x,top/2,z,3.84,top,8.84,kind==='dam'?0xa4b2af:0xb7b5a6);
    masonry.box(x,.16,z,4,.32,9,dark);
    masonry.box(x,top-.17,z,4,.34,9,light);
    for(const s of [-1,1]){
      // Actual vertical corner pilasters and layered projecting concrete bands.
      for(const dz of [-1,1])masonry.box(x+s*1.86,h*.5,z+dz*4.36,.28,h-.34,.28,light);
      if(kind==='dam'){
        masonry.box(x+s*1.96,h*.35,z,.08,.18,8.78,dark);
        masonry.box(x+s*1.96,h*.73,z,.08,.15,8.78,light);
        for(let j=-1;j<=1;j++){
          const zz=z+j*2.65;
          masonry.box(x+s*1.965,h*.5,zz,.07,h-.5,.44,light);
          // Deliberately closed weathered steel service panel, not operable sluice.
          trim.box(x+s*1.97,h*.49,zz+.85,.06,h*.44,1.12,dark);
          for(let k=0;k<4;k++)trim.box(x+s*1.995,h*.34+k*h*.09,zz+.85,.01,.055,1.0,0x788b88);
        }
        trim.box(x,h*.54,z+s*4.47,2.18,h*.63,.06,dark);
        for(let j=-3;j<=3;j++)trim.box(x+j*.28,h*.54,z+s*4.495,.07,h*.60,.01,0x6f8380);
      }else{
        // Cast-panel marks and inset expansion joints on bridge approach blocks.
        for(const zz of [-3,-1.5,0,1.5,3])masonry.box(x+s*1.968,h*.52,z+zz,.064,h*.7,.12,dark);
        masonry.box(x+s*1.96,h*.18,z,.08,.21,8.8,light);
        for(let n=-2;n<=2;n++)trim.box(x+s*1.992,h-.2,z+n*1.8,.016,.12,.7,0xa99552);
        // A closed end face has a bridge girder relief, not an open underpass.
        masonry.box(x,h*.48,z+s*4.47,3.35,h*.64,.06,dark);
        for(const dx of [-1,1])masonry.box(x+dx*1.32,h*.48,z+s*4.495,.20,h*.63,.01,light);
        for(const yy of [.27,.72])masonry.box(x,h*yy,z+s*4.495,2.72,.16,.01,light);
      }
    }
    if(kind==='bridge'){
      // Thin photographed deck top on each old block, no connections across gaps.
      deck.box(x,h-.025,z,3.48,.05,8.48,0xffffff);
      for(const s of [-1,1])trim.box(x+s*1.88,h-.085,z,.2,.12,8.8,light);
    }
  }
  const material=kind==='quarry'?quarryStone(name):(concrete?.clone()??new THREE.MeshStandardMaterial({roughness:.91}));material.vertexColors=true;
  masonry.mesh(d,kind==='quarry'?'quarry-chiseled-masonry':'retaining-concrete-piers',material);
  const accents=new THREE.Group();accents.name='retaining-service-relief';d.add(accents);trim.build(accents,new THREE.MeshStandardMaterial({roughness:.68,metalness:.2}));
  if(kind==='bridge'){
    const road=asphalt?.clone()??new THREE.MeshStandardMaterial({color:0x555c5e,roughness:.88});road.vertexColors=true;deck.mesh(d,'bridge-approach-deck',road);
  }
  return d;
}
