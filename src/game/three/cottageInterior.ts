import * as THREE from 'three';
import type {ObstacleBox} from './worldBuilder';
import {tile} from './landscape';
import {fitLandmarkBounds,loadSceneryAsset} from './landmarkVisual';

type FixtureKind='floor'|'cabinet'|'bed';
type Placement={bounds:ObstacleBox;fallback:THREE.Object3D};
const fixtureUrls:Record<FixtureKind,string>={
  floor:'/cottage-floor.glb',cabinet:'/cottage-cabinet.glb',bed:'/cottage-bed.glb'
};
const fixtureYaw:Record<FixtureKind,number>={floor:0,cabinet:0,bed:Math.PI/2};
const boxBounds=(id:string,x:number,base:number,z:number,w:number,h:number,d:number):ObstacleBox=>
  ({id,minX:x-w/2,maxX:x+w/2,minY:base,maxY:base+h,minZ:z-d/2,maxZ:z+d/2});

function fallbackBox(bounds:ObstacleBox,material:THREE.Material):THREE.Mesh{
  const minY=bounds.minY??0;
  const m=new THREE.Mesh(tile(new THREE.BoxGeometry(bounds.maxX-bounds.minX,bounds.maxY-minY,bounds.maxZ-bounds.minZ),2),material);
  m.position.set((bounds.minX+bounds.maxX)/2,(minY+bounds.maxY)/2,(bounds.minZ+bounds.maxZ)/2);
  m.castShadow=m.receiveShadow=true;
  return m;
}

/** Build one InstancedMesh per source primitive, not one draw per fixture.
 * Each placement is confined to the old floor/furniture extents. The input GLB is never mutated. */
export function buildCottageFixtureBatch(template:THREE.Group,kind:FixtureKind,placements:Placement[]):THREE.Group|null{
  if(!placements.length)return null;
  const sample=template.clone(true);sample.rotation.y+=fixtureYaw[kind];sample.updateMatrixWorld(true);
  const b=new THREE.Box3().setFromObject(sample),size=b.getSize(new THREE.Vector3()),center=b.getCenter(new THREE.Vector3());
  if(![size.x,size.y,size.z].every(v=>Number.isFinite(v)&&v>.001))return null;
  const matrices=placements.map(({bounds:o})=>{
    const s=new THREE.Vector3((o.maxX-o.minX)/size.x,(o.maxY-(o.minY??0))/size.y,(o.maxZ-o.minZ)/size.z);
    return new THREE.Matrix4().makeScale(s.x,s.y,s.z).setPosition(
      (o.minX+o.maxX)/2-center.x*s.x,(o.minY??0)-b.min.y*s.y,(o.minZ+o.maxZ)/2-center.z*s.z);
  });
  const group=new THREE.Group();group.name='licensed-cottage-'+kind;group.userData.airHidden=true;
  sample.traverse(o=>{
    if(!(o instanceof THREE.Mesh))return;
    const batch=new THREE.InstancedMesh(o.geometry,o.material,matrices.length);
    matrices.forEach((m,i)=>batch.setMatrixAt(i,m.clone().multiply(o.matrixWorld)));
    batch.castShadow=kind!=='floor';batch.receiveShadow=true;batch.computeBoundingSphere();
    group.add(batch);
  });
  return group.children.length?group:null;
}

/** Use only the CC0 source leaf and handle; static opening trim stays in the cottage.
 * Retain the centered toggle group so the existing open/closed collision and visibility agree. */
export function createCottageDoor(group:THREE.Group,x:number,z:number,id:string):ObstacleBox{
  const door=new THREE.Group();door.name='cottage-door-'+id;door.position.set(x,1.2,z);
  const slab=new THREE.Mesh(new THREE.BoxGeometry(1.78,2.4,.14),new THREE.MeshStandardMaterial({color:0x2c5962,roughness:.75}));
  slab.castShadow=slab.receiveShadow=true;door.add(slab);group.add(door);
  if(typeof document!=='undefined')void loadSceneryAsset('/cottage-door.glb').then(template=>{
    if(!template||!door.parent)return;
    const leaf=template.getObjectByName('door');
    if(!leaf)return;
    const model=new THREE.Group();model.add(leaf.clone(true));
    if(!fitLandmarkBounds(model,boxBounds(id,0,-1.2,0,1.78,2.4,.14)))return;
    model.name='licensed-cottage-door-leaf';
    model.traverse(n=>{if(n instanceof THREE.Mesh)n.castShadow=n.receiveShadow=true;});
    door.add(model);slab.visible=false;
  });
  return {id:id+'-door',door:true,mesh:door,minX:x-.89,maxX:x+.89,minZ:z-.07,maxZ:z+.07,maxY:2.4};
}

/** Six central cottages retain their existing through-passage, furniture and stair collisions.
 * Distant repeat buildings retain the old lightweight art. */
export class CottageInteriorBatch {
  private readonly placements:Record<FixtureKind,Placement[]>={floor:[],cabinet:[],bed:[]};
  private readonly cabinetMat=new THREE.MeshStandardMaterial({color:0x786248,roughness:.86});
  private readonly bedMat=new THREE.MeshStandardMaterial({color:0x9f8770,roughness:.94});
  constructor(private readonly floorMat?:THREE.Material){}
  add(group:THREE.Group,obstacles:ObstacleBox[],x:number,z:number,id:string,sun:boolean){
    const floor=boxBounds(id+'-floor',x,0,z,8.85,.038,8);
    const fallback=fallbackBox(floor,this.floorMat??this.cabinetMat);fallback.castShadow=false;group.add(fallback);
    for(let ix=0;ix<4;ix++)for(let iz=0;iz<4;iz++){
      const panel=boxBounds(id+'-floor-panel',x+(ix-1.5)*8.85/4,0,z+(iz-1.5)*2,8.85/4,.038,2);
      this.placements.floor.push({bounds:panel,fallback});
    }
    // The two real drawer units share exactly the pre-existing cabinet collision box.
    const counter=boxBounds(id,x-3,0,z-2,1.45,1.12,.81);
    const counterFallback=fallbackBox(counter,this.cabinetMat);group.add(counterFallback);obstacles.push(counter);
    for(const s of [-1,1])this.placements.cabinet.push({
      bounds:boxBounds(id+'-drawer',x-3+s*.3625,0,z-2,.725,1.12,.81),fallback:counterFallback});
    if(sun){
      const bed=boxBounds(id+'-bed',x+2.8,0,z+2.4,2.3,.54,1.35);
      const bedFallback=fallbackBox(bed,this.bedMat);group.add(bedFallback);obstacles.push(bed);
      this.placements.bed.push({bounds:bed,fallback:bedFallback});
    }
    obstacles.push(createCottageDoor(group,x,z+4,id));
  }
  finish(group:THREE.Group){
    if(typeof document==='undefined')return;
    for(const kind of Object.keys(this.placements) as FixtureKind[]){
      const placements=this.placements[kind];if(!placements.length)continue;
      void loadSceneryAsset(fixtureUrls[kind]).then(template=>{
        if(!template||!placements.every(p=>p.fallback.parent))return;
        const batch=buildCottageFixtureBatch(template,kind,placements);
        if(!batch)return;
        group.add(batch);placements.forEach(p=>p.fallback.visible=false);
      });
    }
  }
}
