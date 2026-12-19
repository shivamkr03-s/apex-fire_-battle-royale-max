import * as THREE from 'three';
import type { ObstacleBox } from './worldBuilder';
import { Details } from './landscape';

export const coastSites = [
  ['Ashfall City',-348,-310],['Iron Harbor',825,298],['Eclipse Airfield',-262,-712],
  ['Redwood Village',-24,44],['Storm Ridge',428,-455],['Atlas Industrial Park',355,306],
  ['Bluewater Resort',-798,337],['Sentinel Base',14,-16],['Copper Valley',-430,455],
  ['Horizon Observatory',52,671],['Driftwood Beach',-172,887],['Blackstone Quarry',-704,-232],
  ['Solar Fields',350,-184],['Old Railway Station',-355,92],['Abandoned Research Facility',106,-406],
] as const;
export const coastRadius=985;

export function elevation(x:number,z:number) {
  const d = Math.hypot(x,z);
  if (d < 145 || d>931) return 0;
  let edge = Math.min(d-145,931-d,Math.abs(x)-6,Math.abs(z)-6);
  for (const [,cx,cz] of coastSites) {
    const u=Math.abs(x-cx), v=Math.abs(z-cz);
    edge = Math.min(edge, Math.max(u,v)-64);
    if (x*cx>=0 && Math.abs(x)<Math.abs(cx)) edge=Math.min(edge, v-5);
  }
  const smooth=THREE.MathUtils.smoothstep(edge,0,90);
  return smooth * (12+Math.sin(x*.019+z*.012)*7+Math.sin(z*.031)*4+Math.cos(x*.051)*2+
    Math.max(0,1-Math.hypot(x-545,z+572)/221)*37);
}

export function addCoast(group:THREE.Group, obstacles:ObstacleBox[], extended:boolean,
  place:(x:number,z:number,weapon:boolean)=>void) {
  const b=new Details();
  const wall=(id:string,x:number,base:number,z:number,w:number,h:number,d:number,tint:number) => {
    b.box(x,base+h/2,z,w,h,d,tint);
    obstacles.push({id,minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,minY:base,maxY:base+h});
  };
  const trim=0x31434a, rust=0x98452a;
  const house=(x:number,z:number,tint:number,id:string,stairs:boolean) => {
    // Open passage front to back, two window bays and a roof accessible from outside.
    for(const s of [-1,1]) {
      const u=x+s*4.5,v=z+s*4;
      for(const k of [-1,1]) wall(id,x+k*2.7,0,v,3.6,3.24,.22,tint);
      wall(id,x,2.4,v,1.82,.84,.22,tint);
      wall(id,u,0,z,.24,1,8,tint);
      wall(id,u,2.35,z,.24,.91,8,tint);
      for(const k of [-1,1]) wall(id,u,1,z+k*2.65,.24,1.36,2.7,tint);
      b.box(u,1,z,.48,.12,2.91,trim);
      b.box(x,3.08,v,9.48,.13,.46,trim);
      for(const k of [-1,1]) b.box(x+k*.92,1.2,v,.13,2.4,.32,trim);
    }
    wall(id,x,3.23,z,9.6,.22,8.6,trim);
    b.box(x,.019,z,8.85,.038,8,0x8e8272);
    wall(id,x-3,0,z-2,1.45,1.12,.81,0x674532);
    b.box(x-3,1.12,z-2,1.62,.1,.96,0x926e4e);
    const door=new THREE.Mesh(new THREE.BoxGeometry(1.78,2.4,.14),new THREE.MeshStandardMaterial({color:0x2c5962}));
    door.position.set(x,1.2,z+4);
    door.castShadow=true;
    group.add(door);
    obstacles.push({id:id+'-door',door:true,mesh:door,minX:x-.89,maxX:x+.89,minZ:z+3.93,maxZ:z+4.07,maxY:2.4});
    if (stairs) for(let step=1;step<=16;step++) {
      wall(id+'-step',x+5.38,0,z+4.6-step*.43,1.55,step*3.45/16,.44,step%2?0x65777a:0x596365);
    }
    place(x+2.2,z-1,true);
  };
  for(const [x,z] of [[-24,24],[-24,44],[24,24],[24,44],[-42,34],[42,34]]) house(x,z,x>0?0xd5ae78:0xd4cbb2,'cottage'+x+z,true);
  if(extended) {
    const asphalt=0x474d4e;
    for(const s of [-1,1]) {
      b.box(0,.02,s*527,10,.035,826,asphalt);
      b.box(s*527,.02,0,826,.035,10,asphalt);
      for(let k=116;k<940;k+=8){
        b.box(0,.05,s*k,.14,.02,3,0xe7ce8d);
        b.box(s*k,.05,0,3,.02,.14,0xe7ce8d);
      }
    }
    const mastGeometry=new THREE.SphereGeometry(5,18,10);
    const mastPaint=new THREE.MeshStandardMaterial({color:0xe6dfc9,roughness:.6});
    coastSites.forEach(([name,cx,cz],i)=>{
      if (i===3 || i===7) return;
      b.box(cx/2,.026,cz,Math.abs(cx),.04,7,asphalt);
      for(let x=10;x<Math.abs(cx);x+=9) b.box(Math.sign(cx)*x,.06,cz,3,.015,.12,0xd6d1b1);
      const tint=[0x968373,0x58767d,0xb3b6a3,0xcba274,0xa95f44][i%5];
      for (const s of [-1,1]) {
        house(cx+s*19,cz+s*19,tint,name+s,true);
        house(cx+s*35,cz-s*24,0xcdbd9f,name+s+'b',false);
        for(let k=0;k<4;k++) {
          const x=cx+s*(10+k*10);
          b.box(x,3,cz+s*5,.13,6,.13,trim);
          b.box(x,6,cz+s*4.4,.18,.2,1.5,trim);
          b.box(x,5.88,cz+s*4,.28,.09,.72,0xffebb2);
        }
        place(cx+s*8,cz-s*6,false);
        wall(name+'cover',cx+6*s,0,cz+10*s,5,1.26,.55,0x94897b);
      }
      if ([0,5,13].includes(i)) {
        for(let k=0;k<4;k++) {
          const h=i===0?13+k*3:7;
          const x=cx-36+k*22,z=cz+44;
          wall(name+k,x,0,z,14,h,11,tint);
          for(let y=2;y<h;y+=3) for(let s of [-1,1]) b.box(x,y,z+s*5.51,12,1.4,.1,0x293f4a);
          b.box(x,h+.27,z,14.5,.61,11.6,trim);
        }
      } else if (i===2) {
        b.box(cx,.06,cz+45,122,.08,19,asphalt);
        for(let j=-6;j<=6;j++) b.box(cx+j*9,.11,cz+45,5,.04,.35,0xf4eddc);
      } else if ([4,9,14].includes(i)) {
        wall(name,cx,0,cz+35,6,13,6,trim);
        const dome=new THREE.Mesh(mastGeometry,mastPaint);
        dome.position.set(cx,14,cz+35);
        group.add(dome);
      } else if(i===12) {
        for(let row=0; row<3;row++) for(let k=-5;k<6;k++) {
          const x=cx+k*8,z=cz+34+row*6;
          wall(name,x,0,z,6,1.14,3,0x234153);
          for(let j=-2;j<=2;j++) b.box(x+j,1.16,z,.05,.05,3,0x779bad);
        }
      } else {
        for(let k=-3;k<4;k++) wall(name+k,cx+k*7,0,cz+38,4,2.8+(k%2===0 ? 2.8:0),9,k%2?rust:trim);
      }
    });
    // Seeded stands of trees across the slopes. Cluster instancing keeps bounds local.
    const trunk=new THREE.CylinderGeometry(.17,.32,5,6), leaves=new THREE.DodecahedronGeometry(1,0);
    const foliage=new THREE.MeshStandardMaterial({roughness:.94,flatShading:true});
    let seed=381;
    const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
    const t=new THREE.Object3D();
    for(let x=-1000;x<1000;x+=250) for(let z=-1000;z<1000;z+=250) {
      const canopy=new THREE.InstancedMesh(leaves,foliage,96), bark=new THREE.InstancedMesh(trunk,foliage,96);
      let count=0;
      for(let i=0;i<96;i++) {
        const u=x+random()*250,v=z+random()*250,h=elevation(u,v);
        if(h<.12)continue;
        const scale=.8+random()*.9;
        t.position.set(u,h+1.8*scale,v);
        t.scale.setScalar(scale);
        t.updateMatrix();
        bark.setMatrixAt(count,t.matrix);
        bark.setColorAt(count,new THREE.Color(0x554637));
        t.position.y+=scale*3;
        t.scale.set(scale*2.4,scale*(2+random()*2),scale*2.4);
        t.updateMatrix();
        canopy.setMatrixAt(count,t.matrix);
        canopy.setColorAt(count,new THREE.Color().setHSL(.18+random()*.118,.32,.2+random()*.13));
        obstacles.push({id:'trunk',minX:u-.25,maxX:u+.25,minZ:v-.25,maxZ:v+.25,minY:h-1,maxY:h+4*scale});
        count++;
      }
      canopy.count=bark.count=count;
      if(count)group.add(canopy,bark);
    }
  }
  b.build(group);
}
