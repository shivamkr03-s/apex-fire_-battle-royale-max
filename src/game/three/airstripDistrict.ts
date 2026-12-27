import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {tile} from './landscape';

/** Decorative fictional airport surface within the previous noncolliding slab.
 * No new obstacles, aircraft operations or gameplay changes. */
export function addAirstripDistrict(group:THREE.Group,name:string,cx:number,cz:number,asphalt?:THREE.MeshStandardMaterial){
  const district=new THREE.Group();district.name=name+' paved airstrip';group.add(district);
  const z=cz+45;
  const slabMaterial=asphalt??new THREE.MeshStandardMaterial({color:0x474d4e,roughness:.91});
  const slab=new THREE.Mesh(tile(new THREE.BoxGeometry(122,.08,19),2.4),slabMaterial);
  slab.name='airstrip-photo-asphalt';slab.position.set(cx,.06,z);slab.receiveShadow=true;district.add(slab);
  // Worn paint and joint marks, all coplanar horizontal decals with a small
  // offset above the existing asphalt top; no thickness or collision.
  const positions=new Map<'paint'|'wear',THREE.BufferGeometry[]>([['paint',[]],['wear',[]]]);
  const mark=(x:number,zz:number,w:number,d:number,tint:number,kind:'paint'|'wear',yaw=0)=>{
    const g=new THREE.PlaneGeometry(w,d).rotateX(-Math.PI/2).rotateY(yaw).translate(x,kind==='paint'?.124:.113,zz);
    const c=new THREE.Color(tint),col=new Float32Array(g.attributes.position.count*3);
    for(let k=0;k<col.length;k+=3){col[k]=c.r;col[k+1]=c.g;col[k+2]=c.b;}
    g.setAttribute('color',new THREE.BufferAttribute(col,3));positions.get(kind)!.push(g);
  };
  // Original thirteen center marks remain in their former positions.
  for(let j=-6;j<=6;j++)mark(cx+j*9,z,5,.35,j%3===0?0xd5d3c6:0xe5e3d1,'paint');
  for(const side of [-1,1]){
    mark(cx,z+side*8.73,119,.24,0xd9d9c9,'paint');
    mark(cx+side*58.6,z,.55,16.5,0xc9cbbd,'paint');
    for(let j=-3;j<=3;j++)if(j!==0)mark(cx+side*55.7,z+j*1.78,3.5,.62,0xd8d9c7,'paint');
    // Narrow low-profile seam marks and surface weathering; non-operational
    // aesthetic detail, not a real airport's navigation markings.
    mark(cx,z+side*5.9,120,.055,0x575e5c,'wear');
    for(let i=-6;i<=6;i++)mark(cx+i*9.7,z+side*6.95,.035,2.08,0x4b5050,'wear');
  }
  // Vary short dark rubber streaks within the existing open pavement, using
  // seeded dimensions/offsets so both real map airstrips are visually distinct.
  let seed=Math.abs(cx*17+cz*23)>>>0;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<80;i++){
    const xx=cx+(rnd()-.5)*96,zz=z+(rnd()>.5?1:-1)*(1.7+rnd()*.8),w=.6+rnd()*4.1,d=.028+rnd()*.08;
    mark(xx,zz,w,d,i%3?0x343d3e:0x3c4748,'wear',(rnd()-.5)*.028);
  }
  for(const [kind,geos] of positions){
    const g=mergeGeometries(geos)!;geos.forEach(geo=>geo.dispose());g.computeBoundingSphere();
    const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:kind==='paint'?.85:.96,metalness:0,transparent:kind==='wear',opacity:kind==='wear'?.48:1,depthWrite:kind==='paint'});
    const mesh=new THREE.Mesh(g,material);mesh.name='airstrip-'+kind;mesh.receiveShadow=true;district.add(mesh);
  }
  return district;
}
