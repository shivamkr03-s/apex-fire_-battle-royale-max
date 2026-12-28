import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {normalizeBarrierSkin} from '../barrierCollection';
import {buildFluxCosmeticSculpture} from './fluxCosmeticSculpture';

// Original fictional deployable shield cosmetic, bounded by the existing game AABB.
// No collision, combat stats, or other simulation rules live here.
export function buildFluxWallVisual(team:'A'|'B',skinId:unknown='standard',detail=true):THREE.Group{
  const selected=normalizeBarrierSkin(skinId);
  if(selected!=='standard')return buildFluxCosmeticSculpture(selected,team,detail);
  const root=new THREE.Group();root.name='flux-shield-panelled';root.userData.fluxSkinId='standard';
  const frame:THREE.BufferGeometry[]=[],shell:THREE.BufferGeometry[]=[],light:THREE.BufferGeometry[]=[];
  function bevelShape(w:number,h:number,depth:number,corner:number){
    const x=w/2,y=h/2,c=Math.min(corner,x*.5,y*.5),s=new THREE.Shape();
    for(const [i,v] of [[0,[-x+c,-y]],[1,[x-c,-y]],[2,[x,-y+c]],[3,[x,y-c]],[4,[x-c,y]],[5,[-x+c,y]],[6,[-x,y-c]],[7,[-x,-y+c]]] as const){if(i===0)s.moveTo(...v);else s.lineTo(...v);}s.closePath();
    const g=new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSegments:1,bevelSize:.025,bevelThickness:.022,curveSegments:1,steps:1});
    g.translate(0,0,-depth/2);return g;
  }
  function panel(bucket:THREE.BufferGeometry[],w:number,h:number,d:number,x:number,y:number,z:number,yaw=0,corner=.12){
    const g=bevelShape(w,h,d,corner);g.rotateY(yaw);g.translate(x,y,z);bucket.push(g);
  }
  function mark(bucket:THREE.BufferGeometry[],a:THREE.Vector3,b:THREE.Vector3,width=.02){
    const d=b.clone().sub(a),g=new THREE.BoxGeometry(width,d.length(),.014).toNonIndexed();g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));
    const p=a.clone().add(b).multiplyScalar(.5);g.translate(p.x,p.y,p.z);bucket.push(g);
  }
  for(const s of [-1,0,1]){
    const side=s!==0,w=side?.78:1.96,x=s*(side?1.41:0),yaw=side?-s*.19:0,z=side?.095:0;
    panel(frame,w,2.2,.32,x,1.14,z,yaw,.17);
    // Recessed colored plates on both faces: bevelled matte surfaces, no transmission.
    for(const face of [-1,1]){
      const zf=z+face*.185;
      panel(shell,w-.15,1.87,.045,x,1.14,zf,yaw,.14);
      for(let k=0;k<3;k++){
        const yy=.52+k*.61;
        panel(frame,w-.25,.075,.035,x,yy,zf+face*.042,yaw,.025);
        panel(light,w-.42,.022,.014,x,yy+.063,zf+face*.052,yaw,.006);
      }
      if(!side){
        // Distinct diamond emblem and shallow recessed seam pattern.
        const zz=zf+face*.052;
        const points=[new THREE.Vector3(0,1.8,zz),new THREE.Vector3(.36,1.35,zz),new THREE.Vector3(0,.9,zz),new THREE.Vector3(-.36,1.35,zz)];
        for(let k=0;k<4;k++)mark(light,points[k],points[(k+1)%4],.027);
      }
    }
  }
  const tint=team==='A'?0x75cfdd:0xe17c89,glow=team==='A'?0x38bada:0xe85172;
  function batch(parts:THREE.BufferGeometry[],material:THREE.Material,name:string){const g=mergeGeometries(parts);parts.forEach(p=>p.dispose());if(!g)throw Error('Flux panel geometry mismatch');g.computeBoundingBox();const m=new THREE.Mesh(g,material);m.name=name;m.castShadow=name==='flux-frame';m.receiveShadow=true;root.add(m);}
  batch(frame,new THREE.MeshStandardMaterial({color:0x172a36,metalness:.52,roughness:.52}),'flux-frame');
  batch(shell,new THREE.MeshStandardMaterial({color:tint,roughness:.59,metalness:.22}),'flux-plates');
  batch(light,new THREE.MeshStandardMaterial({color:glow,emissive:glow,emissiveIntensity:1.1,roughness:.57,metalness:.08}),'flux-seams');
  return root;
}
