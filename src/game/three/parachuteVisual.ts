import * as THREE from 'three';

// Original fictional game canopy. Low draw count, no simulation or physics changes.
export function createParachuteVisual(accentColor='#f59e0b'):THREE.Group {
  const root=new THREE.Group(); root.name='ranked-fabric-canopy';
  const cloth=new THREE.Group(); cloth.name='inflating-fabric'; cloth.position.y=2.18; root.add(cloth);
  const cells=12, segments=10, across=36;
  const pos:number[]=[],color:number[]=[],idx:number[]=[];
  const accent=new THREE.Color(accentColor), slate=new THREE.Color(0x162a36), ivory=new THREE.Color(0xe5e1d7);
  function point(i:number,j:number,upper:boolean){
    const u=i/across*2-1,v=j/segments,edge=Math.abs(u);
    const x=u*3.15*(1-.085*Math.pow(2*v-1,2));
    const z=(v-.5)*2.32*(1-.22*edge*edge)+.36*edge*edge;
    const arch=1.16-.64*edge*edge;
    const ripple=.038*Math.abs(Math.sin(i/across*cells*Math.PI))*Math.sin(Math.PI*v);
    const y=arch+Math.sin(v*Math.PI)*.16+(upper ? .26*Math.pow(Math.sin(v*Math.PI),.45)+ripple : -.09*Math.sin(v*Math.PI));
    return [x,y,z] as const;
  }
  for(let layer=0;layer<2;layer++)for(let i=0;i<=across;i++)for(let j=0;j<=segments;j++){
    pos.push(...point(i,j,layer===0));
    const u=i/across, v=j/segments;
    const c=(u<.13||u>.87||Math.abs(u-.5)<.055?slate:(v>.79?ivory:accent)).clone();
    c.multiplyScalar((layer===0?1:.78)*(.89+.11*Math.abs(Math.sin(u*cells*Math.PI))));color.push(c.r,c.g,c.b);
  }
  const stride=segments+1, n=(across+1)*stride;
  for(let layer=0;layer<2;layer++)for(let i=0;i<across;i++)for(let j=0;j<segments;j++){
    const a=layer*n+i*stride+j,b=a+stride;
    if(layer===0)idx.push(a,a+1,b,b,a+1,b+1);else idx.push(a,b,a+1,b,b+1,a+1);
  }
  for(let i=0;i<across;i++)for(const j of [0,segments]){
    const a=i*stride+j,b=a+stride;idx.push(a,b,a+n,b,b+n,a+n);
  }
  for(const i of [0,across])for(let j=0;j<segments;j++){
    const a=i*stride+j,b=a+1;idx.push(a,a+n,b,b,a+n,b+n);
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(color,3));geo.setIndex(idx);geo.computeVertexNormals();
  const fabric=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86,metalness:0,side:THREE.DoubleSide})); fabric.name='stitched-ripstop';cloth.add(fabric);
  const seams:number[]=[];
  for(let k=0;k<=cells;k++)for(let j=0;j<segments;j++){
    for(const t of [j,j+1]){const p=point(k*3,t,true);seams.push(p[0],p[1]+.008,p[2]);}
  }
  const seamGeo=new THREE.BufferGeometry();seamGeo.setAttribute('position',new THREE.Float32BufferAttribute(seams,3));
  cloth.add(new THREE.LineSegments(seamGeo,new THREE.LineBasicMaterial({color:0x45515a,transparent:true,opacity:.65})));
  const cords:number[]=[];
  for(const side of [-1,1])for(let k=0;k<5;k++)for(const j of [1,segments-1]){
    const [x,y,z]=point(side<0?3+k*3:across-3-k*3,j,false);
    cords.push(side*.431,-.339,.445,x,y,z);
  }
  const cordGeo=new THREE.BufferGeometry();cordGeo.setAttribute('position',new THREE.Float32BufferAttribute(cords,3).setUsage(THREE.DynamicDrawUsage));
  const suspension=new THREE.LineSegments(cordGeo,new THREE.LineBasicMaterial({color:0xc7d3da}));suspension.name='canopy-suspension-lines';suspension.frustumCulled=false;
  cloth.add(suspension);
  root.userData.inflation=0;return root;
}
const gripInverse=new THREE.Matrix4(),gripA=new THREE.Vector3(),gripB=new THREE.Vector3();
export function resetParachuteVisual(root:THREE.Group){root.userData.inflation=0;}
export function animateParachuteVisual(root:THREE.Group,dt:number,time:number,sideVisual:number,grips?:readonly [THREE.Vector3,THREE.Vector3]){
  const cloth=root.children[0]; if(!cloth)return;
  const t=Math.min(1,(root.userData.inflation??0)+Math.max(0,dt)*2.7);root.userData.inflation=t;
  const eased=1-Math.pow(1-t,3);
  cloth.scale.set(.18+.82*eased,.42+.58*eased,.35+.65*eased);
  cloth.rotation.set(Math.sin(time*2.1)*.025,Math.sin(time*1.4)*.025,THREE.MathUtils.clamp(sideVisual,-1,1)*-.12+Math.sin(time*1.7)*.035);
  // Keep the visible suspension endpoints attached to the avatar while
  // the canopy opens and sways. The port/starboard endpoints are game art.
  const line=cloth.getObjectByName('canopy-suspension-lines') as THREE.LineSegments|undefined;
  if(line){
    cloth.updateMatrix();
    const inverse=gripInverse.copy(cloth.matrix).invert();
    const bob=1.841+Math.sin(time*2.5)*.04;
    const a=grips?gripA.copy(grips[0]):gripA.set(-.431,bob,.445);
    const b=grips?gripB.copy(grips[1]):gripB.set(.431,bob,.445);
    a.applyMatrix4(inverse);b.applyMatrix4(inverse);
    const pos=line.geometry.getAttribute('position');
    for(let i=0;i<pos.count;i+=2){const p=i<pos.count/2?a:b;pos.setXYZ(i,p.x,p.y,p.z);}
    pos.needsUpdate=true;
  }
}
