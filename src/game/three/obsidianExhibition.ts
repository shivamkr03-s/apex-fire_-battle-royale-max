import * as THREE from 'three';
import type {WeaponDef} from '../catalog';

/** An original ornamental jewellery finish for a fictional digital collectible.
 * Operates on a normalized, scene-owned exhibition clone only. Never used in
 * simulation or in the shared gameplay model cache. Dimensions below are
 * normalized art presentation coordinates, not real-world dimensions. */
export const OBSIDIAN_EXHIBITION_ID='scythe_grim';
export function hasObsidianExhibition(item:Pick<WeaponDef,'id'>){return item.id===OBSIDIAN_EXHIBITION_ID;}

type Triangles=number[];
const addTri=(p:Triangles,a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3,sign:number)=>{
  for(const v of sign>0?[a,b,c]:[a,c,b])p.push(v.x,v.y,v.z);
};
function facets(p:Triangles,outer:THREE.Vector3[],inner:THREE.Vector3[],peak:THREE.Vector3,sign:number){
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    addTri(p,outer[i],outer[j],inner[j],sign);addTri(p,outer[i],inner[j],inner[i],sign);
    addTri(p,inner[i],inner[j],peak,sign);
  }
}
function makeMesh(name:string,positions:Triangles,material:THREE.MeshStandardMaterial){
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
  const mesh=new THREE.Mesh(geo,material);mesh.name=name;return mesh;
}

/** Surface-conforming faceted medallions: ray-project onto existing display art,
 * reject unsupported/outside artwork, keep original abstract preview bounds.
 * Two merged batches only; no extra textures or light sources. */
export function embellishObsidianExhibition(fittedClone:THREE.Group,detail:boolean){
  fittedClone.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(fittedClone);
  const shell=new THREE.Group();shell.name='Obsidian · astral jewellery exhibition';shell.add(fittedClone);
  const ray=new THREE.Raycaster();
  const plates:Triangles=[],inlays:Triangles=[];
  const motifs=detail?[
    [.300,-.083,.015,.026],[.301,-.034,.017,.024],[.298,.019,.018,.025],[.302,.073,.017,.024],
    [.326,.112,.011,.019],[.346,.071,.012,.019],[.366,.018,.012,.016],[.383,-.031,.010,.017],
    [.259,-.116,.012,.012],[.247,-.116,.010,.008],[-.181,-.116,.018,.006],[-.112,-.116,.018,.006],
    [-.043,-.116,.018,.006],[.025,-.116,.018,.006],[.092,-.116,.018,.006],[.163,-.116,.018,.006],
  ]:[ [.301,-.034,.017,.024],[.298,.019,.018,.025],[.302,.073,.017,.024],[-.112,-.116,.018,.006],[.025,-.116,.018,.006],[.163,-.116,.018,.006] ];
  let motifCount=0;
  for(const sign of [1,-1]){
    const point=(x:number,y:number,lift:number)=>{
      ray.set(new THREE.Vector3(x,y,sign*(bounds.max.z+1)),new THREE.Vector3(0,0,-sign));
      const hit=ray.intersectObject(fittedClone,true)[0];if(!hit)return null;
      const p=hit.point.clone();p.z+=sign*lift;
      return bounds.containsPoint(p)?p:null;
    };
    for(const [x,y,w,h] of motifs){
      const ring=(scale:number,lift:number)=>[[x+w*scale,y],[x,y+h*scale],[x-w*scale,y],[x,y-h*scale]].map(([u,v])=>point(u,v,lift));
      const a=ring(1,.0006),b=ring(.73,.003),p=point(x,y,.005),c=ring(.43,.0038),d=ring(.25,.005),q=point(x,y,.006);
      if(!p||!q||[...a,...b,...c,...d].some(v=>!v))continue;
      const av=a as THREE.Vector3[],bv=b as THREE.Vector3[],cv=c as THREE.Vector3[],dv=d as THREE.Vector3[];
      // Some pieces lie on curved surfaces. The inset stone follows the local
      // art contour while the bezel uses hard bevel normals, not a flat decal.
      facets(plates,av,bv,p,sign);facets(inlays,cv,dv,q,sign);motifCount++;
    }
  }
  const baseMaterials=new Set<THREE.Material>();
  fittedClone.traverse(n=>{
    if(n instanceof THREE.Mesh&&!Array.isArray(n.material)&&n.material instanceof THREE.MeshStandardMaterial)baseMaterials.add(n.material);
  });
  const replacements=new Map<THREE.Material,THREE.MeshPhysicalMaterial>();
  for(const material of baseMaterials){
    const old=material as THREE.MeshStandardMaterial;
    // Black polished stone, smoky amethyst and violet jewel with coherent
    // roughness/clearcoat; preserve the existing display geometry/pose.
    const bright=old.color.r>.12&&old.color.b>.26;
    const dark=old.color.getHex()===0x09090b;
    replacements.set(old,new THREE.MeshPhysicalMaterial({
      color:dark?0x151522:bright?0x8059ca:0x32283c,
      metalness:dark?.78:bright?.35:.77,roughness:dark?.32:bright?.23:.37,
      clearcoat:detail?.42:.15,clearcoatRoughness:.25,
      emissive:bright?0x5739b3:0x10091b,emissiveIntensity:bright?.44:.08,
      roughnessMap:old.roughnessMap,bumpMap:old.bumpMap,bumpScale:old.bumpScale,
    }));
  }
  fittedClone.traverse(n=>{if(n instanceof THREE.Mesh&&!Array.isArray(n.material)&&replacements.has(n.material))n.material=replacements.get(n.material)!;});
  baseMaterials.forEach(m=>m.dispose());
  const bezel=new THREE.MeshStandardMaterial({color:0x886db3,metalness:.82,roughness:.26});
  const jewel=new THREE.MeshStandardMaterial({color:0xd9c4ff,metalness:.28,roughness:.22,emissive:0x7a37e6,emissiveIntensity:.48});
  if(plates.length)shell.add(makeMesh('Astral bevelled bezels',plates,bezel),makeMesh('Amethyst faceted inlays',inlays,jewel));
  else {bezel.dispose();jewel.dispose();}
  shell.userData={...shell.userData,motifCount,ornamentTriangles:(plates.length+inlays.length)/9};
  return {root:shell,pulse:plates.length?jewel:undefined};
}
