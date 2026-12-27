import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {Details,tile} from './landscape';
import type {ObstacleBox} from './worldBuilder';

const palettes:Record<string,[number,number]>={
  'Coastal Fishing Village':[0x568b98,0xe2d5b5],
  'Riverside Market':[0x9f4e36,0xe7cba0],
  'Central Bus Terminal':[0x3a726b,0xd5d5be],
  'Lakeside Resort':[0x747f49,0xcfbb8c],
};
const box=(id:string,x:number,y:number,z:number,w:number,h:number,d:number):ObstacleBox=>({id,minX:x-w/2,maxX:x+w/2,minY:y,maxY:y+h,minZ:z-d/2,maxZ:z+d/2});

/** Old nine counters and eighteen supports, in exact obstacle order. */
export function marketDistrictLayout(name:string,cx:number,cz:number){
  return Array.from({length:9},(_,i)=>{
    const x=cx+(i-4)*7,z=cz+36;
    return {x,z,counter:box(name,x,0,z,5,1,1.1),posts:[-1,1].map(s=>box(name,x+s*2.32,0,z+2,.12,3,.12))};
  });
}

/** Original small woven fabric texture. Subtle thread detail, not a photograph. */
function canvasCloth(){
  const size=64,bytes=new Uint8Array(size*size*4);
  let seed=3014;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const n=seed>>>29,warp=(x%4===0?12:0)+(y%4===0?-12:0),cross=((x+y)&1)?4:-4;
    const v=224+warp+cross+n;
    const p=(y*size+x)*4;bytes[p]=bytes[p+1]=bytes[p+2]=v;bytes[p+3]=255;
  }
  const t=new THREE.DataTexture(bytes,size,size);t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;
  const mat=new THREE.MeshStandardMaterial({map:t,roughness:.95,vertexColors:true,side:THREE.DoubleSide});
  mat.addEventListener('dispose',()=>t.dispose());return mat;
}

/** The fabric is represented by actual folded geometry, retaining original
 * 5.4×5×.15 m visual envelope and 2.925 m minimum ground clearance. */
function clothStrip(x:number,z:number,index:number,colors:[number,number]){
  const nx=4,nz=10,vertices:number[]=[],uv:number[]=[],indices:number[]=[],tints:number[]=[];
  const color=new THREE.Color(colors[index%2]);
  for(let iz=0;iz<=nz;iz++)for(let ix=0;ix<=nx;ix++){
    const u=ix/nx,v=iz/nz;
    const xx=x+(index-4)*.6+(u-.5)*.6,zz=z-1.5+v*5;
    const yy=3.072-.085*Math.sin(Math.PI*v)-.040*Math.sin(Math.PI*u)*(.35+.65*Math.sin(Math.PI*v));
    const tone=.93+.07*Math.cos(Math.PI*u*2);
    vertices.push(xx,yy,zz);uv.push(xx*12,zz*12);tints.push(color.r*tone,color.g*tone,color.b*tone);
  }
  for(let iz=0;iz<nz;iz++)for(let ix=0;ix<nx;ix++){
    const a=iz*(nx+1)+ix,b=a+1,c=a+(nx+1),d=c+1;indices.push(a,c,b,b,c,d);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(tints,3));g.setIndex(indices);g.computeVertexNormals();return g;
}

/** Original open stalls, with four district-specific textile palettes, wood
 * plank counters and fine oxidized metal supports. No new physical obstacles. */
export function addMarketDistrict(group:THREE.Group,obstacles:ObstacleBox[],name:string,cx:number,cz:number,woodMaterial?:THREE.MeshStandardMaterial){
  const district=new THREE.Group();district.name=name+' sheltered market';district.userData.stallCount=9;group.add(district);
  const timber:THREE.BufferGeometry[]=[],awning:THREE.BufferGeometry[]=[];
  const frame=new Details(),colors=palettes[name]??palettes['Riverside Market'];
  const wood=woodMaterial?.clone()??new THREE.MeshStandardMaterial({color:0xb7976a,roughness:.87});wood.vertexColors=true;
  const plank=(x:number,y:number,z:number,w:number,h:number,d:number,tint:number)=>{
    const g=tile(new THREE.BoxGeometry(w,h,d),1.4).translate(x,y,z),c=new THREE.Color(tint),a=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<a.length;i+=3){a[i]=c.r;a[i+1]=c.g;a[i+2]=c.b;}
    g.setAttribute('color',new THREE.BufferAttribute(a,3));timber.push(g);
  };
  for(const {x,z,counter,posts} of marketDistrictLayout(name,cx,cz)){
    obstacles.push(counter,...posts);
    // Weathered, recessed vertical boards and plank top. All dimensions stay
    // within the exact old solid 5×1×1.1 m counter envelope.
    plank(x,.465,z,4.9,.93,1.02,0x887149);
    for(let i=0;i<10;i++){
      const xx=x+(i-4.5)*.492,tint=i%3===0?0xbba37d:i%3===1?0xa18760:0xccb48d;
      for(const side of [-1,1])plank(xx,.495,z+side*.528,.478,.88,.044,tint);
    }
    plank(x,.96,z,5,.08,1.1,0xd2b68b);
    for(const side of [-1,1]){
      plank(x,.1,z+side*.51,4.94,.13,.08,0x6f5c45);
      frame.box(x+side*2.32,1.5,z+2,.09,3,.09,0x55645e);
      frame.box(x+side*2.32,.065,z+2,.12,.13,.12,0x414b45);
      frame.box(x+side*2.32,2.945,z+2,.12,.11,.12,0x6b7b70);
    }
    for(let i=0;i<9;i++)awning.push(clothStrip(x,z,i,colors));
    // Perimeter hems remain in the previous decorative roof volume.
    for(const side of [-1,1])frame.box(x,3.024,z+1+side*2.482,5.4,.055,.036,0x777160);
  }
  const merge=(geos:THREE.BufferGeometry[],mat:THREE.Material,label:string)=>{
    const geo=mergeGeometries(geos)!;geos.forEach(g=>g.dispose());geo.computeBoundingSphere();
    const mesh=new THREE.Mesh(geo,mat);mesh.name=label;mesh.castShadow=mesh.receiveShadow=true;district.add(mesh);return mesh;
  };
  merge(timber,wood,'market-wood-counters');merge(awning,canvasCloth(),'market-woven-awnings');
  const frames=new THREE.Group();frames.name='market-metal-frames';district.add(frames);
  frame.build(frames,new THREE.MeshStandardMaterial({roughness:.58,metalness:.48}));
  return district;
}
