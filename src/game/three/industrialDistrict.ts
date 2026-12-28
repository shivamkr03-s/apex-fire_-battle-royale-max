import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {ObstacleBox} from './worldBuilder';
import {Details,tile} from './landscape';

const extent=(id:string,x:number,z:number):ObstacleBox=>({id,minX:x-7,maxX:x+7,minY:0,maxY:7,minZ:z-5.5,maxZ:z+5.5});

/** The original four solid blocks; no newly traversable factory doors. */
export function industrialDistrictLayout(name:string,cx:number,cz:number){
  return Array.from({length:4},(_,k)=>extent(name+k,cx-36+k*22,cz+44));
}

/** A real CC0 photo PBR material shared by all industrial sites in one world.
 * Safe fallback before textures resolve; late downloads are disposed if the world unmounts. */
export function createIndustrialSteel(){
  const mat=new THREE.MeshStandardMaterial({color:0xa4a7a0,vertexColors:true,roughness:.7,metalness:.32});
  if(typeof document==='undefined')return mat;
  const loader=new THREE.TextureLoader(),owned:THREE.Texture[]=[];
  let disposed=false;
  mat.addEventListener('dispose',()=>{disposed=true;owned.forEach(t=>t.dispose());owned.length=0;});
  void Promise.allSettled(['/industrial-steel-diff.jpg','/industrial-steel-normal.jpg','/industrial-steel-rough.jpg'].map(url=>loader.loadAsync(url).then(t=>{
    if(disposed){t.dispose();return null;}owned.push(t);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t;
  }))).then(results=>{
    if(disposed)return;
    const maps=results.map(r=>r.status==='fulfilled'?r.value:null);
    if(maps.some(t=>!t)){owned.forEach(t=>t.dispose());owned.length=0;return;}
    const [map,normalMap,roughnessMap]=maps as THREE.Texture[];map.colorSpace=THREE.SRGBColorSpace;
    mat.color.set(0xffffff);mat.map=map;mat.normalMap=normalMap;mat.normalScale.set(.8,.8);mat.roughnessMap=roughnessMap;mat.roughness=1;mat.needsUpdate=true;
  });
  return mat;
}

/** Original industrial halls, realistic ribbed photo cladding, concrete plinths,
 * dark translucent-look (opaque) strips and closed shutter relief. All structures
 * exactly match the old solid collider and roof envelope; no fake walk-in doors. */
export function addIndustrialDistrict(group:THREE.Group,obstacles:ObstacleBox[],name:string,cx:number,cz:number,
  steel:THREE.MeshStandardMaterial,concrete?:THREE.MeshStandardMaterial){
  const district=new THREE.Group();district.name=name+' industrial halls';district.userData.hallCount=4;group.add(district);
  const surfaces:THREE.BufferGeometry[]=[],trim=new Details(),masonry=new Details();
  const cladding=(x:number,y:number,z:number,w:number,h:number,d:number,tint:number,turnUV=false)=>{
    const g=tile(new THREE.BoxGeometry(w,h,d),2.7).translate(x,y,z),c=new THREE.Color(tint),a=new Float32Array(g.attributes.position.count*3);
    if(turnUV){const uv=g.attributes.uv;for(let i=0;i<uv.count;i++){const u=uv.getX(i);uv.setXY(i,uv.getY(i),u);}}
    for(let i=0;i<a.length;i+=3){a[i]=c.r;a[i+1]=c.g;a[i+2]=c.b;}
    g.setAttribute('color',new THREE.BufferAttribute(a,3));surfaces.push(g);
  };
  const palette=name==='Old Textile Mill'?[0x8e7970,0xa59283,0x776e65,0x998072]:name==='Atlas Industrial Park'?[0xa1aaa6,0x899ca3,0x96a3a6,0xb1b2a5]:[0x819b98,0xa0aeb0,0x8b958d,0xb0a58d];
  for(const [i,o] of industrialDistrictLayout(name,cx,cz).entries()){
    obstacles.push(o);const x=(o.minX+o.maxX)/2,z=(o.minZ+o.maxZ)/2;
    const metal=palette[i];
    // Solid silhouette remains unchanged; the cladding recess makes room for
    // actual raised architectural details wholly inside the old wall bounds.
    cladding(x,3.96,z,13.84,6.08,10.84,metal);
    masonry.box(x,.46,z,14,.92,11,0xb4b4a5);
    masonry.box(x,.97,z,13.95,.10,10.95,0x888e89);
    // Low parapet stays within the prior 14.5×11.6×.61 m decorative cap.
    cladding(x,7.235,z,14.5,.54,11.6,0x587171);
    for(const side of [-1,1]){
      const face=z+side*5.5;
      // Existing windows were decorative. Dark clerestory panels look glazed
      // but remain backed by the solid wall, so physical visibility is honest.
      for(let j=-2;j<=2;j++){
        const u=x+j*2.43;
        trim.box(u,5.45,face-side*.046,2.12,1.02,.092,0x344f57);
        trim.box(u,5.45,face-side*.01,.07,.98,.02,0x91a3a4);
        trim.box(u,5.25,face-side*.009,2.10,.048,.018,0x71888a);
      }
      trim.box(x,5.99,face-side*.03,12.28,.12,.06,0x737f7b);
      trim.box(x,4.9,face-side*.03,12.28,.11,.06,0x737f7b);
      // Shutter is closed and recessed in the old solid facade. Horizontal
      // photo rib direction, and real metal guides, do not imply an opening.
      const u=x+(i%2?2.95:-2.95);
      cladding(u,2.55,face-side*.036,3.95,3.26,.072,0x777d78,true);
      for(const dx of [-1,1])trim.box(u+dx*2.025,2.58,face-side*.024,.10,3.32,.048,0x414e50);
      trim.box(u,4.23,face-side*.02,4.15,.16,.04,0x424f51);
      trim.box(u,1.02,face-side*.02,4.12,.10,.04,0x65736e);
      // Sealed service panel is deliberately not animated or interactable.
      const p=x+(i%2?-4.4:4.4);
      trim.box(p,1.94,face-side*.032,1.33,1.88,.064,0x4c6263);
      trim.box(p+.42,1.94,face-side*.008,.12,.055,.016,0xb4b9a9);
      for(const dx of [-1,1])trim.box(x+dx*6.85,3.93,face-side*.034,.22,6,.068,0x596966);
    }
    for(const side of [-1,1]){
      const f=x+side*7;
      for(let j=-2;j<=2;j++)trim.box(f-side*.045,4.7,z+j*1.85,.09,1.4,1.3,0x3c545a);
      for(const dz of [-1,1])trim.box(f-side*.04,3.91,z+dz*5.35,.08,6,.22,0x566763);
      // Roof gutters and edge flashings occupy only the old cap.
      trim.box(x+side*7.17,7.5,z,.16,.10,11.45,0x344a4e);
      trim.box(x,7.5,z+side*5.72,14.4,.10,.16,0x41565a);
    }
    // Raised rooflight strips deliberately stop below the old 7.575 m top.
    // Recess within a slightly lower roof panel represented by dark trim borders.
    for(let k=-2;k<=2;k++){
      trim.box(x+k*2.36,7.56,z,.66,.028,8.1,0x97b2b0);
    }
  }
  const geometry=mergeGeometries(surfaces)!;surfaces.forEach(g=>g.dispose());geometry.computeBoundingSphere();
  const halls=new THREE.Mesh(geometry,steel);halls.name='industrial-photo-cladding';halls.castShadow=halls.receiveShadow=true;district.add(halls);
  const trimGroup=new THREE.Group();trimGroup.name='industrial-frames-and-shutters';district.add(trimGroup);
  trim.build(trimGroup,new THREE.MeshStandardMaterial({roughness:.65,metalness:.38}));
  const concreteGroup=new THREE.Group();concreteGroup.name='industrial-plinths';district.add(concreteGroup);
  // Unit-box UVs on this small plinth use the established common material;
  // cladding's UV density follows real 2.7 m photo reference separately.
  masonry.build(concreteGroup,concrete??new THREE.MeshStandardMaterial({roughness:.94}));
  return district;
}
