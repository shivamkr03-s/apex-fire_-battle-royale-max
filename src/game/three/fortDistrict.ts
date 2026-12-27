import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {ObstacleBox} from './worldBuilder';
import {tile} from './landscape';

type FortPart={bounds:ObstacleBox;role:'wall'|'tower'|'merlon'|'gate'};
const extent=(id:string,x:number,base:number,z:number,w:number,h:number,d:number):ObstacleBox=>
  ({id,minX:x-w/2,maxX:x+w/2,minY:base,maxY:base+h,minZ:z-d/2,maxZ:z+d/2});

/** The fictional Royal Fort uses exactly its original 29 solid obstacle boxes. */
export function royalFortParts(name:string,cx:number,cz:number):FortPart[]{
  const z=cz+37,parts:FortPart[]=[];
  for(const s of [-1,1]){
    parts.push({role:'wall',bounds:extent(name,cx+s*17,0,z,26,8,3)});
    parts.push({role:'tower',bounds:extent(name,cx+s*29,0,z,7,13,7)});
    for(let j=0;j<12;j++)parts.push({role:'merlon',bounds:extent(name,cx+s*(5+2*j),8,z,1,1.4,3)});
  }
  parts.push({role:'gate',bounds:extent(name,cx,5,z,8,5,3)});
  return parts;
}

const neutralStone=0xf6e3d6,carvedStone=0xffffff,shadowStone=0x735248;

/** Dedicated photo material; loaded only by Suryagarh's fort, with safe fallback
 * until all three maps resolve. Material disposal also releases owned textures. */
function createFortStone():THREE.MeshStandardMaterial {
  const mat=new THREE.MeshStandardMaterial({color:0xb36d4b,vertexColors:true,roughness:.91,metalness:0});
  if(typeof document==='undefined')return mat;
  const loader=new THREE.TextureLoader(),owned:THREE.Texture[]=[];let disposed=false;
  mat.addEventListener('dispose',()=>{disposed=true;owned.forEach(t=>t.dispose());owned.length=0;});
  const urls=['/fort-stone-diff.jpg','/fort-stone-normal.jpg','/fort-stone-rough.jpg'];
  void Promise.allSettled(urls.map(url=>loader.loadAsync(url).then(t=>{
    if(disposed){t.dispose();return null;}owned.push(t);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t;
  }))).then(results=>{
    if(disposed)return;
    const maps=results.map(r=>r.status==='fulfilled'?r.value:null);
    if(maps.some(t=>!t)){owned.forEach(t=>t.dispose());owned.length=0;return;}
    const [colorMap,normalMap,roughnessMap]=maps as THREE.Texture[];
    colorMap.colorSpace=THREE.SRGBColorSpace;
    mat.color.set(0xffffff);mat.map=colorMap;mat.normalMap=normalMap;mat.roughnessMap=roughnessMap;
    mat.normalScale.set(.62,.62);mat.roughness=1;mat.needsUpdate=true;
  });
  return mat;
}

/** Rebuild the fort as original red sandstone architecture, with carved relief,
 * layered cornices and battlements. All masonry meshes remain in solid extents. */
export function addRoyalFort(group:THREE.Group,obstacles:ObstacleBox[],name:string,cx:number,cz:number){
  const district=new THREE.Group();district.name=name+' architecture';group.add(district);
  const parts=royalFortParts(name,cx,cz),geometries:THREE.BufferGeometry[]=[];
  const mat=createFortStone();
  const colorize=(g:THREE.BufferGeometry,color:number)=>{
    if(g.index){const indexed=g;g=g.toNonIndexed();indexed.dispose();}
    const c=new THREE.Color(color),a=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<a.length;i+=3){a[i]=c.r;a[i+1]=c.g;a[i+2]=c.b;}
    g.setAttribute('color',new THREE.BufferAttribute(a,3));geometries.push(g);
  };
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,color=neutralStone)=>{
    colorize(tile(new THREE.BoxGeometry(w,h,d),2).translate(x,y,z),color);
  };
  // Recessed main shell makes raised trim actual geometry without exceeding collision envelope.
  const band=(x:number,y:number,z:number,w:number,d:number,h=.2,color=carvedStone)=>box(x,y,z,w,h,d,color);
  const relief=(x:number,base:number,z:number,width:number,height:number,face:number,depth:number,color:number)=>{
    const p=new THREE.Shape();p.moveTo(-width/2,0);p.lineTo(width/2,0);p.lineTo(width/2,height*.59);
    p.quadraticCurveTo(width*.38,height*.87,0,height);
    p.quadraticCurveTo(-width*.38,height*.87,-width/2,height*.59);p.closePath();
    const g=tile(new THREE.ExtrudeGeometry(p,{depth,bevelEnabled:false,curveSegments:8}),2);
    if(face<0)g.rotateY(Math.PI);
    colorize(g.translate(x,base,z),color);
  };
  for(const {role,bounds:o} of parts){
    obstacles.push(o);
    const x=(o.minX+o.maxX)/2,z=(o.minZ+o.maxZ)/2,w=o.maxX-o.minX,d=o.maxZ-o.minZ;
    const base=o.minY??0,h=o.maxY-base;
    // Shell is only 6 cm recessed on each side; its top remains at the original step height.
    box(x,base+h/2,z,w-.12,h,d-.12);
    if(role==='merlon'){
      band(x,base+.15,z,w,d,.3);
      band(x,base+h-.13,z,w,d,.24);
      continue;
    }
    band(x,base+.18,z,w,d,.36);
    band(x,base+h-.14,z,w,d,.28);
    if(role==='wall'){
      for(const y of [1.08,6.8,7.57])band(x,y,z,w,d,.22);
      for(const face of [-1,1]){
        const edge=z+face*d/2;
        for(let k=-2;k<=2;k++){
          const u=x+k*4.6;
          box(u,3.84,edge-face*.026,.48,5.52,.052,carvedStone);
          // Closed ornamental panels, not nonexistent openings.
          relief(u+1.95,3.1,edge-face*.047,1.3,2.4,face,.022,carvedStone);
          relief(u+1.95,3.24,edge-face*.026,1.02,2.09,face,.024,shadowStone);
        }
      }
    }else if(role==='tower'){
      for(const y of [1.06,3.04,10.3,11.4,12.53])band(x,y,z,w,d,.25);
      for(const sx of [-1,1])for(const sz of [-1,1])box(x+sx*(w/2-.24),6.72,z+sz*(d/2-.24),.48,10.6,.48,carvedStone);
      for(const face of [-1,1]){
        const edge=z+face*d/2;
        relief(x,4.95,edge-face*.054,3.05,4.71,face,.025,carvedStone);
        relief(x,5.15,edge-face*.03,2.5,4.25,face,.015,shadowStone);
        // Stylized carved stone lattice in the high relief; no physical openings.
        for(let k=-3;k<=3;k++)box(x+k*.31,6.72,edge-face*.007,.075,2.83-Math.abs(k)*.17,.014,carvedStone);
        for(const y of [5.6,6.3,7])box(x,y,edge-face*.007,2.3,.07,.014,carvedStone);
      }
    }else{
      // Flat 8 m x 5 m gate remains unobstructed; arch motif is shallow relief
      // wholly on the original solid lintel above the opening.
      for(const y of [5.48,9.32])band(x,y,z,w,d,.26);
      for(const face of [-1,1]){
        const edge=z+face*d/2;
        relief(x,5.78,edge-face*.052,5.8,3.13,face,.025,carvedStone);
        relief(x,5.98,edge-face*.026,5.25,2.72,face,.023,shadowStone);
        for(const s of [-1,1])box(x+s*3.43,7.55,edge-face*.025,.38,3.13,.05,carvedStone);
        for(let j=-3;j<=3;j++)box(x+j*.64,6.67,edge-face*.005,.07,1.3,.01,carvedStone);
      }
    }
  }
  const merged=mergeGeometries(geometries);geometries.forEach(g=>g.dispose());
  if(!merged)throw new Error('Fort architecture geometry did not merge');
  merged.computeBoundingSphere();
  const masonry=new THREE.Mesh(merged,mat);masonry.name='royal-fort-masonry';masonry.castShadow=masonry.receiveShadow=true;district.add(masonry);
  // Paving has no obstacle and is effectively flush with the level terrain.
  const pavingGeo=tile(new THREE.BoxGeometry(7.7,.025,14),2.0);
  const color=new Float32Array(pavingGeo.attributes.position.count*3).fill(.68);pavingGeo.setAttribute('color',new THREE.BufferAttribute(color,3));
  const paving=new THREE.Mesh(pavingGeo,mat);paving.name='royal-fort-paving';paving.position.set(cx,.013,cz+37);paving.receiveShadow=true;district.add(paving);
  return district;
}
