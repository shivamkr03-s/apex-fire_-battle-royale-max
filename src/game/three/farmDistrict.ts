import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {Details} from './landscape';
import {createWoodlandBarkMaterial} from './forestVisual';
import type {ObstacleBox} from './worldBuilder';

type Plant={x:number;z:number};
export function farmLayout(cx:number,cz:number){
  return Array.from({length:11},(_,i)=>({x:cx+(i-5)*8,z:cz+42,plants:Array.from({length:4},(_,k)=>({x:cx+(i-5)*8,z:cz+33+k*6}))}));
}
export function orchardLayout(name:string,cx:number,cz:number):ObstacleBox[]{
  return farmLayout(cx,cz).flatMap(row=>row.plants.map(({x,z})=>({id:name,minX:x-.26,maxX:x+.26,minY:0,maxY:4,minZ:z-.26,maxZ:z+.26})));
}
function rng(s:number){return ()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);}

/** Original tileable soil microtexture, no external asset. */
function soilMaterial(){
  const size=64,bytes=new Uint8Array(size*size*4),next=rng(7241);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4,v=Math.round(172+next()*60+Math.sin(x*.61)*8+Math.sin(y*.43)*8);
    bytes[i]=bytes[i+1]=bytes[i+2]=v;bytes[i+3]=255;
  }
  const t=new THREE.DataTexture(bytes,size,size);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(5,16);t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;
  const mat=new THREE.MeshStandardMaterial({map:t,roughness:.96,bumpMap:t,bumpScale:.018});mat.addEventListener('dispose',()=>t.dispose());return mat;
}
function soilBeds(d:THREE.Group,cx:number,cz:number){
  const soil=new Details();for(const row of farmLayout(cx,cz))soil.box(row.x,.08,row.z,7.5,.14,25,0x9a8050);
  const parent=new THREE.Group();parent.name='farm-soil-beds';d.add(parent);soil.build(parent,soilMaterial());
}

/** True folded leaf mesh, a low-poly rosette rather than a solid green box. */
function cropGeometry(){
  const vertices:number[]=[],colors:number[]=[];
  const next=rng(3561);
  for(let i=0;i<5;i++){
    const a=i*2.39996,len=.35+next()*.11,up=.32+next()*.1,w=.11+next()*.025;
    const axis=new THREE.Vector3(Math.sin(a),0,Math.cos(a)),side=new THREE.Vector3(Math.cos(a),0,-Math.sin(a));
    const point=(distance:number,y:number,offset=0)=>axis.clone().multiplyScalar(distance).addScaledVector(side,offset).add(new THREE.Vector3(0,y,0));
    const p0=point(.015,0),r1=point(len*.32,up*.65),l1=point(len*.32,up*.59,-w*.55),u1=point(len*.32,up*.59,w*.55),r2=point(len*.67,up),l2=point(len*.67,up*.92,-w),u2=point(len*.67,up*.92,w),tip=point(len,up*.75);
    const c=new THREE.Color().setHSL(.22+next()*.08,.51,.55+next()*.08);
    for(const [v,shade] of [[p0,.7],[l1,.8],[r1,.95],[p0,.7],[r1,.95],[u1,.88],[l1,.8],[l2,.9],[r2,1],[l1,.8],[r2,1],[r1,.95],[r1,.95],[r2,1],[u2,.9],[r1,.95],[u2,.9],[u1,.88],[l2,.9],[tip,.88],[r2,1],[r2,1],[tip,.88],[u2,.9]] as const){vertices.push(v.x,v.y,v.z);colors.push(c.r*shade,c.g*shade,c.b*shade);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
}
export function addFarmDistrict(group:THREE.Group,name:string,cx:number,cz:number){
  const d=new THREE.Group();d.name=name+' cultivated field';group.add(d);soilBeds(d,cx,cz);
  const cells=farmLayout(cx,cz).flatMap(x=>x.plants),n=cells.length*18,next=rng(74201);
  const mesh=new THREE.InstancedMesh(cropGeometry(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,side:THREE.DoubleSide}),n);
  mesh.name='farm-folded-crop-rosettes';mesh.receiveShadow=true; // avoid thousands of individual plant shadows
  let i=0;const t=new THREE.Object3D();
  for(const {x,z} of cells)for(let a=-2.5;a<=2.5;a++)for(let b=-1;b<=1;b++){
    const s=.85+next()*.19;t.position.set(x+a*1.11+(next()-.5)*.09,.15,z+b*.84+(next()-.5)*.08);t.rotation.set(0,next()*Math.PI*2,0);t.scale.setScalar(s);t.updateMatrix();mesh.setMatrixAt(i,t.matrix);
    mesh.setColorAt(i,new THREE.Color().setHSL(.22+next()*.065,.22,.75+next()*.18));i++;
  }
  mesh.computeBoundingSphere();d.add(mesh);d.userData.cropPatchCount=cells.length;d.userData.cropPlantCount=n;return d;
}
function mangoCanopy(leafTexture?:THREE.Texture){
  if(!leafTexture)return {geometry:new THREE.IcosahedronGeometry(.5,1),material:new THREE.MeshStandardMaterial({roughness:.91,flatShading:true})};
  // Reuse licensed photo-leaf cluster cards; multiple layered clumps provide
  // the orchard silhouette, not a single box or massive full tree scan.
  const pieces=[0,Math.PI/3,2*Math.PI/3].map(a=>new THREE.PlaneGeometry(1,1).rotateY(a));
  pieces.push(new THREE.PlaneGeometry(.70,.70).rotateX(Math.PI/2));
  const geometry=mergeGeometries(pieces)!;pieces.forEach(g=>g.dispose());
  return {geometry,material:new THREE.MeshBasicMaterial({map:leafTexture,side:THREE.DoubleSide,alphaTest:.48,depthWrite:true})};
}
export function addOrchardDistrict(group:THREE.Group,obstacles:ObstacleBox[],name:string,cx:number,cz:number,leafTexture?:THREE.Texture){
  const d=new THREE.Group();d.name=name+' fruit orchard';group.add(d);soilBeds(d,cx,cz);
  const trees=farmLayout(cx,cz).flatMap(r=>r.plants),next=rng(97741);obstacles.push(...orchardLayout(name,cx,cz));d.userData.orchardTreeCount=trees.length;
  const bark=createWoodlandBarkMaterial(),trunks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.17,.255,4,7),bark,trees.length);
  trunks.name='orchard-bark-trunks';trunks.castShadow=trunks.receiveShadow=true;
  const branches=new THREE.InstancedMesh(new THREE.CylinderGeometry(.055,.105,1,5),bark,trees.length*3);branches.name='orchard-bark-branches';branches.castShadow=true;
  const foliage=mangoCanopy(leafTexture),crowns=new THREE.InstancedMesh(foliage.geometry,foliage.material,trees.length*6);crowns.name='orchard-leaf-clusters';crowns.castShadow=crowns.receiveShadow=true;
  const fruit=new THREE.InstancedMesh(new THREE.SphereGeometry(1,8,6),new THREE.MeshStandardMaterial({roughness:.72}),trees.length*4);fruit.name='orchard-mango-fruit';fruit.receiveShadow=true;
  const t=new THREE.Object3D(),up=new THREE.Vector3(0,1,0),start=new THREE.Vector3(),end=new THREE.Vector3(),delta=new THREE.Vector3();
  for(const [i,{x,z}] of trees.entries()){
    t.position.set(x,2,z);t.scale.setScalar(1);t.rotation.set(0,next()*Math.PI*2,0);t.updateMatrix();trunks.setMatrixAt(i,t.matrix);
    const yaw=next()*Math.PI*2;
    // Keep every branch above walking clearance; original trunk remains the
    // sole collider and all upper foliage stays within its old visual crown.
    for(let b=0;b<3;b++){
      const a=yaw+b*Math.PI*2/3;start.set(x,2.92,z);end.set(x+Math.cos(a)*.92,4.06,z+Math.sin(a)*.92);delta.subVectors(end,start);
      t.position.copy(start).addScaledVector(delta,.5);t.quaternion.setFromUnitVectors(up,delta.clone().normalize());t.scale.set(1,delta.length(),1);t.updateMatrix();branches.setMatrixAt(i*3+b,t.matrix);
    }
    const clumps=[[-1.04,3.99,0],[1.04,4.02,0],[0,3.99,-1.04],[0,3.92,1.04],[0,4.84,0],[0,3.15,0]] as const;
    for(let c=0;c<clumps.length;c++){
      const [u,y,v]=clumps[c],sx=x+Math.cos(yaw)*u-Math.sin(yaw)*v,sz=z+Math.sin(yaw)*u+Math.cos(yaw)*v;
      t.position.set(sx,y,sz);t.rotation.set(0,next()*Math.PI*2,0);t.scale.set(c<4?2.13:1.85,c<4?1.8:1.5,c<4?2.13:1.85);t.updateMatrix();crowns.setMatrixAt(i*6+c,t.matrix);
      crowns.setColorAt(i*6+c,leafTexture?new THREE.Color().setHSL(.21+next()*.06,.17,.72+next()*.18):new THREE.Color().setHSL(.20+next()*.08,.51,.22+next()*.1));
    }
    for(let f=0;f<4;f++){
      const a=yaw+f*Math.PI/2+next()*.3,r=1.2+next()*.3;
      t.position.set(x+Math.cos(a)*r,3.03+next()*.38,z+Math.sin(a)*r);t.rotation.set(.12,next()*Math.PI*2,-.22);t.scale.set(.115,.19,.1);t.updateMatrix();fruit.setMatrixAt(i*4+f,t.matrix);
      fruit.setColorAt(i*4+f,new THREE.Color().setHSL(.08+next()*.14,.66,.46+next()*.12));
    }
  }
  for(const m of [trunks,branches,crowns,fruit]){m.computeBoundingSphere();d.add(m);}return d;
}
