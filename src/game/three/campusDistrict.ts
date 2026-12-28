import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {Details,tile} from './landscape';
import type {ObstacleBox} from './worldBuilder';

export const campusLayout=(name:string,cx:number,cz:number):ObstacleBox[]=>Array.from({length:4},(_,i)=>{
  const x=cx-36+i*22,z=cz+44;return {id:name+i,minX:x-7,maxX:x+7,minY:0,maxY:7,minZ:z-5.5,maxZ:z+5.5};
});

/** Genuine CC0 red-brick material, lazy loaded once for the university. */
export function createCampusBrick(){
  const mat=new THREE.MeshStandardMaterial({color:0xb17f62,vertexColors:true,roughness:.92});
  if(typeof document==='undefined')return mat;
  let disposed=false;const owned:THREE.Texture[]=[];const loader=new THREE.TextureLoader();
  mat.addEventListener('dispose',()=>{disposed=true;owned.forEach(t=>t.dispose());owned.length=0;});
  void Promise.allSettled(['/campus-brick-diff.jpg','/campus-brick-normal.jpg','/campus-brick-rough.jpg'].map(url=>loader.loadAsync(url).then(t=>{
    if(disposed){t.dispose();return null;}owned.push(t);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t;
  }))).then(results=>{
    if(disposed)return;
    const maps=results.map(r=>r.status==='fulfilled'?r.value:null);
    if(maps.some(t=>!t)){owned.forEach(t=>t.dispose());owned.length=0;return;}
    const [albedo,normal,rough]=maps as THREE.Texture[];albedo.colorSpace=THREE.SRGBColorSpace;
    mat.map=albedo;mat.normalMap=normal;mat.normalScale.set(.8,.8);mat.roughnessMap=rough;mat.color.set(0xffffff);mat.roughness=1;mat.needsUpdate=true;
  });return mat;
}

/** Two distinct original civic exterior sets, preserving all solid blocks and
 * decorative roof extents. Closed glazing and panels are not false walk-ins. */
export function addCampusDistrict(group:THREE.Group,obstacles:ObstacleBox[],name:string,cx:number,cz:number,concrete?:THREE.MeshStandardMaterial){
  const hospital=name==='Abandoned Hospital',d=new THREE.Group();
  d.name=name+' civic campus';d.userData.wingCount=4;d.userData.campusKind=hospital?'hospital':'university';group.add(d);
  const shell:THREE.BufferGeometry[]=[],relief=new Details(),windows=new Details();
  const core=(x:number,y:number,z:number,w:number,h:number,depth:number,tint:number)=>{
    const g=tile(new THREE.BoxGeometry(w,h,depth),hospital?2.5:1.4).translate(x,y,z),c=new THREE.Color(tint),a=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<a.length;i+=3){a[i]=c.r;a[i+1]=c.g;a[i+2]=c.b;}
    g.setAttribute('color',new THREE.BufferAttribute(a,3));shell.push(g);
  };
  const light=hospital?0xc0cbca:0xd7be96,shade=hospital?0x617a7c:0x8e775d,glass=hospital?0x36525b:0x35474b;
  for(const [i,o] of campusLayout(name,cx,cz).entries()){
    obstacles.push(o);const x=(o.minX+o.maxX)/2,z=(o.minZ+o.maxZ)/2;
    core(x,3.5,z,13.82,7,10.82,hospital?[0xc5d2ce,0xaebebc,0xd4d8ce,0xb9c8c6][i]:[0xe4d2bd,0xdccebc,0xcfc0ad,0xead8c2][i]);
    // Original decorative cap envelope (14.5×11.6 m, upper bound 7.575 m).
    relief.box(x,7.235,z,14.5,.54,11.6,shade);
    for(const s of [-1,1]){
      relief.box(x+s*7.17,7.51,z,.16,.11,11.6,light);
      relief.box(x,7.51,z+s*5.72,14.5,.11,.16,light);
    }
    relief.box(x,.21,z,14,.42,11,shade);
    for(const y of hospital?[.56,3.5,6.72]:[.5,3.18,6.62])relief.box(x,y,z,14,.19,11,light);
    // Old facade extents retained; inset cladding gives depth to closed windows.
    for(const sign of [-1,1]){
      const face=z+sign*5.5,panel=face-sign*.035;
      for(const y of [2.0,5.0])for(let k=-2;k<=2;k++){
        const xx=x+k*2.46,w=hospital?2.2:1.48,h=hospital?1.35:1.84;
        relief.box(xx,y,panel,w+.22,h+.25,.07,light);
        windows.box(xx,y,face-sign*.014,w,h,.028,glass);
        // Actual glazing subdivisions and highlights, no transparent holes.
        windows.box(xx,y,face-sign*.005,.052,h,.01,0x8ba0a0);
        windows.box(xx,y+.26,face-sign*.004,w,.043,.008,0x8ba0a0);
        relief.box(xx,y-h/2-.15,face-sign*.026,w+.32,.12,.052,shade);
        if(!hospital){
          // Stone header composed of separate voussoirs, following an arch.
          const top=y+h/2+.12;
          for(let j=0;j<7;j++){
            const a=(j-3)*Math.PI/12,dx=Math.sin(a)*(w*.62),dy=Math.cos(a)*.19;
            relief.box(xx+dx,top+dy,face-sign*.022,.19,.19,.044,light,-a*.6);
          }
        }
      }
      for(const side of [-1,1])relief.box(x+side*6.8,3.5,face-sign*.044,.26,6.3,.088,light);
      if(hospital){
        // Original fictional H monogram formed as geometry, not protected medical insignia.
        const sx=x+(i%2?5.95:-5.95),yy=4.18;
        windows.box(sx,yy,face-sign*.015,.78,.78,.03,0x406f77);
        for(const h of [-1,1])windows.box(sx+h*.17,yy,face-sign*.003,.09,.51,.006,0xf0e9d2);
        windows.box(sx,yy,face-sign*.002,.4,.095,.004,0xf0e9d2);
      }else{
        // Repeating ornamental vertical brick pilasters distinguish lecture blocks.
        for(const k of [-1,1])for(const u of [-3.67,3.67])relief.box(x+u,3.5+k*1.43,face-sign*.048,.32,2.45,.096,shade);
      }
    }
    for(const side of [-1,1]){
      const face=x+side*7;
      for(const y of [2,5])for(let j=-1;j<=1;j++){
        const zz=z+j*2.7,w=hospital?2.15:1.48,h=hospital?1.35:1.84;
        relief.box(face-side*.035,y,zz,.07,h+.25,w+.2,light);
        windows.box(face-side*.014,y,zz,.028,h,w,glass);
        windows.box(face-side*.005,y,zz,.01,h,.052,0x859398);
      }
    }
    // Low ventilation strips inside original ornamental roof volume.
    for(const side of [-1,1]){
      relief.box(x+side*3.7,7.535,z,2.0,.066,3.45,light);
      for(let j=-4;j<=4;j++)windows.box(x+side*3.7+j*.206,7.568,z,.042,.012,3.31,shade);
    }
  }
  const geo=mergeGeometries(shell)!;shell.forEach(g=>g.dispose());geo.computeBoundingSphere();
  const material=hospital?(concrete?.clone()??new THREE.MeshStandardMaterial({roughness:.91})):createCampusBrick();material.vertexColors=true;
  const buildings=new THREE.Mesh(geo,material);buildings.name='campus-masonry-shell';buildings.castShadow=buildings.receiveShadow=true;d.add(buildings);
  const architectural=new THREE.Group();architectural.name='campus-architectural-relief';d.add(architectural);
  relief.build(architectural,new THREE.MeshStandardMaterial({roughness:.87}));
  const glazings=new THREE.Group();glazings.name='campus-closed-glazing';d.add(glazings);
  windows.build(glazings,new THREE.MeshStandardMaterial({roughness:.42,metalness:.13}));
  return d;
}
