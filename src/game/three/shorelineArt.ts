import * as THREE from 'three';

/** An original exterior-only shoreline. The game arena, island elevation and
 * safe-zone boundaries are untouched; every outward extension starts beyond
 * the old dry playable land. Sand and ocean use the very same profile. */
export type ShoreProfile={radius:number;segments:number;extension:(angle:number)=>number};
export function createShoreProfile(radius:number):ShoreProfile{
  const amplitude=radius>500?17:3.5;
  return {radius,segments:radius>500?256:128,extension:(a:number)=>{
    // Multiple non-harmonic-looking periodic components, zero to amplitude.
    // Coarse bays alternate with smaller ridges without changing playable land.
    const h=.55+.23*Math.sin(a*5+.7)+.13*Math.cos(a*9-1.3)+.065*Math.sin(a*17+2.1);
    return amplitude*THREE.MathUtils.clamp(h,0,1);
  }};
}
/** Beach physical UVs and a wet edge, one existing PBR material cloned so
 * the sand color attribute never leaks into the buildings that reuse it. */
export function createShoreBeach(profile:ShoreProfile,base:THREE.MeshStandardMaterial){
  const {radius,segments}=profile;
  const bands=[
    {offset:-9,extension:0,tint:0xe4d3af},
    {offset:-4,extension:0,tint:0xf0ddbe},
    {offset:1,extension:.45,tint:0xe0cba5},
    {offset:4,extension:1,tint:0xc2a984},
    {offset:6,extension:1,tint:0x9b8063},
    {offset:7,extension:1,tint:0x826b55}
  ] as const;
  const p:number[]=[],c:number[]=[],uv:number[]=[],idx:number[]=[];
  for(const b of bands)for(let i=0;i<=segments;i++){
    const a=i/segments*Math.PI*2,r=radius+b.offset+profile.extension(a)*b.extension;
    const x=r*Math.cos(a),z=r*Math.sin(a);
    const noise=.92+.08*(.5+.5*Math.sin(a*31+2*b.offset)*Math.cos(a*13-b.offset));
    const color=new THREE.Color(b.tint).multiplyScalar(noise);
    p.push(x,.021,z);c.push(color.r,color.g,color.b);uv.push(x/5,z/5);
  }
  for(let j=0;j<bands.length-1;j++)for(let i=0;i<segments;i++){
    const a=j*(segments+1)+i,b=a+segments+1;idx.push(a,a+1,b,a+1,b+1,b);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
  const mat=base.clone();mat.vertexColors=true;
  const mesh=new THREE.Mesh(g,mat);mesh.name='coastal-wet-sand-shoreline';mesh.receiveShadow=true;
  mesh.userData.shoreSegments=segments;return mesh;
}
