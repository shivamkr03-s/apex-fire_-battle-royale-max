import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {BarrierSkinId} from '../barrierCollection';
type V2=readonly [number,number];
type Face=-1|1;
type Style=Exclude<BarrierSkinId,'standard'>;

/** Fictional 3D gallery sculptures. Both retain a continuous opaque body; all
 * geometry remains inside the existing visual/collision envelope. This module
 * has no access to simulation state, configuration or inventory. */
class Parts {
  private readonly parts:THREE.BufferGeometry[]=[];
  add(geo:THREE.BufferGeometry,color:number,shade=1) {
    if(geo.index){const old=geo;geo=geo.toNonIndexed();old.dispose();}
    const p=geo.attributes.position;
    const c=new THREE.Color(color).multiplyScalar(shade),arr=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++) arr.set([c.r,c.g,c.b],i*3);
    geo.setAttribute('color',new THREE.BufferAttribute(arr,3));
    this.parts.push(geo);
  }
  slab(points:readonly V2[],depth:number,z:number,bevel:number,color:number){
    const shape=new THREE.Shape();points.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();
    const g=new THREE.ExtrudeGeometry(shape,{depth,steps:1,bevelEnabled:bevel>0,bevelSegments:1,bevelThickness:bevel,bevelSize:bevel,curveSegments:1});
    g.translate(0,0,z-depth*.5);this.add(g,color);
  }
  /** A solid-looking cut face with non-coplanar triangular facets and a real
   * central ridge. Geometry is mirrored by depth, not by copying an image. */
  facets(points:readonly V2[],tip:V2,face:Face,edgeZ:number,peakZ:number,color:number,seed:number){
    const v:number[]=[],uv:number[]=[],colors:number[]=[];
    const base=new THREE.Color(color),c=new THREE.Color();
    const add=([x,y]:V2,z:number)=>{v.push(x,y,z*face);uv.push(.5+x/3.72,y/2.3);};
    for(let i=0;i<points.length;i++){
      const next=(i+1)%points.length;
      // Use consistent shading on paired surfaces, reversing winding for back.
      add(points[face===1?i:next],edgeZ);add(points[face===1?next:i],edgeZ);add(tip,peakZ);
      c.copy(base).multiplyScalar(.69+((seed+i*7)%11)/29);
      for(let k=0;k<3;k++)colors.push(c.r,c.g,c.b);
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();this.parts.push(g);
  }
  line(a:V2,b:V2,z:number,width:number,color:number,endZ=z){
    const p=new THREE.Vector3(a[0],a[1],z),q=new THREE.Vector3(b[0],b[1],endZ),d=q.clone().sub(p);
    if(d.lengthSq()<1e-8)return;
    const g=new THREE.BoxGeometry(width,d.length(),.008);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));g.translate((p.x+q.x)*.5,(p.y+q.y)*.5,(z+endZ)*.5);this.add(g,color);
  }
  depthAt([x,y]:V2,face:Face){
    let depth=0;
    // Evaluate the actual built facets at XY so narrow inlays sit on their
    // sculpture rather than floating in front of it. Used only at construction.
    for(const g of this.parts){
      const p=g.attributes.position;
      for(let i=0;i<p.count;i+=3){
        const ax=p.getX(i),ay=p.getY(i),bx=p.getX(i+1),by=p.getY(i+1),cx=p.getX(i+2),cy=p.getY(i+2);
        const d=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(d)<1e-9)continue;
        const a=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/d,b=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/d,c=1-a-b;
        if(a>=-1e-5&&b>=-1e-5&&c>=-1e-5)
          depth=Math.max(depth,face*(a*p.getZ(i)+b*p.getZ(i+1)+c*p.getZ(i+2)));
      }
    }
    return depth;
  }
  finish(group:THREE.Group,name:string,material:THREE.MeshStandardMaterial,shadow=false){
    const geo=mergeGeometries(this.parts,false);this.parts.forEach(p=>p.dispose());this.parts.length=0;
    if(!geo){material.dispose();throw new Error('Invalid Flux cosmetic geometry');}
    geo.computeBoundingBox();geo.computeBoundingSphere();
    const mesh=new THREE.Mesh(geo,material);mesh.name=name;mesh.castShadow=shadow;mesh.receiveShadow=true;group.add(mesh);return mesh;
  }
}
const mirror=(p:readonly V2[],sign:number):V2[]=>sign===1?[...p]:[...p].reverse().map(([x,y])=>[-x,y]);
const material=(roughness:number,metalness:number)=>new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness,metalness});
const glacialOutline:V2[]=[[-1.76,.022],[1.76,.022],[1.80,.24],[1.78,1.84],[1.48,2.06],[.83,2.11],[.36,2.19],[0,2.25],[-.36,2.19],[-.83,2.11],[-1.48,2.06],[-1.78,1.84],[-1.80,.24]];
const solarOutline:V2[]=[[-1.77,.022],[1.77,.022],[1.80,.20],[1.80,1.86],[1.60,2.10],[.68,2.10],[.54,2.23],[-.54,2.23],[-.68,2.10],[-1.60,2.10],[-1.80,1.86],[-1.80,.20]];

export function buildFluxCosmeticSculpture(style:Style,team:'A'|'B',detail=true){
  const ice=style==='glacial_crest',root=new THREE.Group();
  root.name='flux-'+style;root.userData.fluxSkinId=style;
  const hull=new Parts(),facets=new Parts(),trim=new Parts(),light=new Parts(),teamMarks=new Parts();
  hull.slab(ice?glacialOutline:solarOutline,.30,0,.016,ice?0x244b61:0x242a30);
  // The same continuous supporting body remains visible beneath every layer.
  for(const face of [-1,1] as const){
    const z=face*.19;
    // Large central sculpted plate, reticent outer military/fantasy contours.
    facets.facets(ice?[[-.77,.32],[.77,.32],[.86,.88],[.72,1.65],[0,2.14],[-.72,1.65],[-.86,.88]]
      :[[-.78,.32],[.78,.32],[.90,.83],[.87,1.63],[.48,2.05],[-.48,2.05],[-.87,1.63],[-.90,.83]],
      [0,1.25],face,.174,.355,ice?0x76a5c9:0x34414e,5);
    for(const sign of [-1,1]){
      // Massive sculpted shoulder panels and three angled outer cut plates,
      // all bonded to the core, not visible protrusions outside its bounds.
      if(ice){
        const bases:readonly V2[][]=[
          [[.87,.28],[1.70,.28],[1.68,1.00],[1.30,1.25],[.89,.81]],
          [[.84,.87],[1.28,1.26],[1.72,1.08],[1.68,1.76],[1.41,1.98],[1.10,1.89],[.79,1.52]],
          [[.13,1.53],[.74,1.65],[1.04,1.96],[.65,2.06],[.12,2.14]],
        ];
        bases.forEach((p,i)=>facets.facets(mirror(p,sign),[sign*[1.29,1.24,.52][i],[.68,1.55,1.88][i]],face,.168,.365,[0x527eae,0xb0dbee,0x8bc5e8][i],i*3+2));
        // Deep-cut lower crystal band and bright small ridged fragments.
        facets.facets(mirror([[.12,.20],[.79,.20],[.84,.55],[.56,.88],[.23,.66]],sign),[sign*.48,.46],face,.24,.392,0xc2e4f3,3+sign);
        facets.facets(mirror([[.95,.35],[1.41,.35],[1.40,.58],[1.22,.99],[1.04,.72]],sign),[sign*1.22,.58],face,.22,.37,0x8bdaed,4);
        if(detail){
          facets.facets(mirror([[1.25,1.28],[1.62,1.27],[1.64,1.55],[1.48,1.83],[1.28,1.65]],sign),[sign*1.47,1.58],face,.19,.398,0xc5e9f6,sign+7);
          facets.facets(mirror([[.71,1.34],[1.10,1.51],[.99,1.78],[.82,1.90],[.64,1.68]],sign),[sign*.87,1.63],face,.24,.399,0x93bada,6);
          facets.facets(mirror([[.79,.33],[1.03,.34],[1.13,.55],[.94,.79],[.82,.61]],sign),[sign*.96,.55],face,.20,.385,0x7dc9f2,5);
        }
      }else{
        const bases:readonly V2[][]=[
          [[.86,.28],[1.70,.28],[1.59,.80],[1.23,1.03],[.91,.80]],
          [[.88,.90],[1.27,1.10],[1.71,.87],[1.71,1.73],[1.52,2.00],[1.10,1.96],[.92,1.65]],
          [[.47,1.67],[.95,1.64],[1.31,1.98],[.63,2.04],[.51,2.16],[.15,2.16]],
        ];
        bases.forEach((p,i)=>facets.facets(mirror(p,sign),[sign*[1.26,1.29,.66][i],[.58,1.53,1.90][i]],face,.17,.365,[0x313841,0x454756,0x5a514e][i],i*5+2));
        // Geometric bronze ribs deliberately distinct from the crystal shards.
        trim.slab(mirror([[.91,.35],[1.10,.35],[1.31,.62],[1.55,.68],[1.72,.96],[1.72,1.15],[1.46,.89],[1.17,.81]],sign),.052,face*.282,.012,0xb58c60);
        trim.slab(mirror([[.93,1.57],[1.16,1.70],[1.46,1.92],[1.62,1.90],[1.52,1.71],[1.29,1.59],[1.01,1.40]],sign),.037,face*.305,.01,0xa47c4c);
        if(detail){
          for(let i=0;i<3;i++)trim.slab(mirror([[1.40,.37+i*.12],[1.59,.37+i*.12],[1.62,.42+i*.12],[1.43,.42+i*.12]],sign),.025,face*.31,.004,0x957653);
          facets.facets(mirror([[.62,.85],[.93,1.05],[.97,1.39],[.71,1.61],[.47,1.32]],sign),[sign*.73,1.27],face,.235,.388,0x6a5f53,7);
        }
      }
      // Worn metallic edge rail/support and actual bottom foot trim.
      trim.slab(mirror([[1.61,.09],[1.79,.15],[1.76,1.75],[1.56,1.90],[1.61,1.41]],sign),.035,face*.20,.008,ice?0x557584:0x7f694e);
      trim.slab(mirror([[.08,.10],[1.63,.10],[1.72,.22],[1.63,.29],[.35,.28]],sign),.05,face*.185,.008,ice?0x667d8a:0x977657);
      // Original cinematic inlay lines (not copied pattern), both faces.
      const accent=ice?0xa4eafb:0xf5ab55;
      const segments:readonly [V2,V2][] = ice?
        [[[.19,.49],[.35,.91]],[[.35,.91],[.24,1.15]],[[.24,1.15],[.61,1.48]],[[.61,1.48],[1.03,1.82]]]:
        [[[.26,.52],[.61,.65]],[[.61,.65],[.9,.99]],[[.9,.99],[1.20,1.12]],[[1.20,1.12],[1.40,1.45]]];
      segments.forEach(([a,b])=>{
        const steps=detail?6:3;
        const at=(i:number):V2=>[sign*THREE.MathUtils.lerp(a[0],b[0],i/steps),THREE.MathUtils.lerp(a[1],b[1],i/steps)];
        const onSurface=(point:V2)=>face*Math.min(.409,Math.max(hull.depthAt(point,face),facets.depthAt(point,face),trim.depthAt(point,face))+.008);
        for(let i=0;i<steps;i++){const p=at(i),q=at(i+1);light.line(p,q,onSurface(p),.012,accent,onSurface(q));}
      });
    }
    // A discrete, always-present team badge on either face; palette stays
    // distinct even when the selected skin itself is blue or copper.
    const points:V2[]=[[0,1.56],[-.24,1.29],[0,1.01],[.24,1.29]];
    trim.slab(points,.022,face*.365,.006,ice?0x3e6179:0x312f36);
    for(let i=0;i<points.length;i++)teamMarks.line(points[i],points[(i+1)%points.length],face*.389,.032,team==='A'?0x6bdef5:0xfa829a);
  }
  hull.finish(root,'flux-cosmetic-solid-body',material(.68,.24),true);
  facets.finish(root,'flux-sculpted-facets',material(ice ? .25 : .43,ice ? .12 : .43));
  trim.finish(root,'flux-forged-trim',material(.42,.64));
  const glow=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.46,metalness:.08,emissive:ice?0x8acbe8:0xed8d3d,emissiveIntensity:.62});
  light.finish(root,'flux-animated-inlays',glow);
  const teamColor=team==='A'?0x38bada:0xe85172;
  const insignia=teamMarks.finish(root,'flux-team-insignia',new THREE.MeshStandardMaterial({color:teamColor,vertexColors:true,emissive:teamColor,emissiveIntensity:.92,roughness:.57}));
  insignia.userData.team=team;
  root.userData.cosmeticGlow=glow;
  return root;
}

/** A bounded cosmetic pulse. No state or geometry is mutated, no scene lights. */
export function animateFluxCosmetic(root:THREE.Object3D,time:number,enabled=true){
  const glow=root.userData.cosmeticGlow;
  if(!(glow instanceof THREE.MeshStandardMaterial))return;
  const t=Number.isFinite(time)?time:0;
  glow.emissiveIntensity=enabled ? .52+.20*(.5+.5*Math.sin(t*2.25)) : .62;
}
