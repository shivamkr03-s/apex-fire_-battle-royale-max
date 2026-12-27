import * as THREE from 'three';
import type {GraphicsPreset} from '../catalog';
import {loadSceneryAsset} from './landmarkVisual';

export type ForestSpecies='aspen'|'fern';
export type ForestTree={
  x:number;y:number;z:number;scale:number;crownFactor:number;
  bark:THREE.InstancedMesh;canopy:THREE.InstancedMesh;index:number;
};
type Policy={budget:number;radius:number};
const models:Record<ForestSpecies,string>={aspen:'/forest-aspen.glb',fern:'/forest-fern.glb'};
const controllers=new WeakMap<THREE.Object3D,WoodlandDetail>();
const cellSize=64,capacity=24;
const hash=(x:number,z:number)=>(Math.imul(Math.round(x*10),73856093)^Math.imul(Math.round(z*10),19349663))>>>0;
export const forestSpecies=(tree:Pick<ForestTree,'x'|'z'>):ForestSpecies=>hash(tree.x,tree.z)%10<4?'fern':'aspen';
export function forestDetailPolicy(preset:GraphicsPreset,hideDetail:boolean,software:boolean):Policy{
  if(hideDetail||software||preset==='low')return {budget:0,radius:0};
  return preset==='ultra'?{budget:24,radius:45}:preset==='high'?{budget:16,radius:38}:{budget:8,radius:28};
}

/** Lightweight PBR-style photographed far-tree bark, with owned texture disposal.
 * The existing leaf photo cards, terrain, positions and vertex budget remain intact. */
export function createWoodlandBarkMaterial(){
  const material=new THREE.MeshStandardMaterial({color:0x554637,roughness:.98,flatShading:false});
  if(typeof document==='undefined')return material;
  let disposed=false,owned:THREE.Texture|null=null;
  material.addEventListener('dispose',()=>{disposed=true;owned?.dispose();owned=null;});
  void new THREE.TextureLoader().loadAsync('/forest-bark.jpg').then(map=>{
    if(disposed){map.dispose();return;}
    owned=map;map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.repeat.set(2,5);map.anisotropy=4;
    material.color.set(0xffffff);material.map=map;material.needsUpdate=true;
  }).catch(()=>{});
  return material;
}
type PoolPart={mesh:THREE.InstancedMesh;sourceMatrix:THREE.Matrix4};
type Pool={parts:PoolPart[];bounds:THREE.Box3;anchor:THREE.Vector3};
type Hidden={bark:THREE.Matrix4;canopy:THREE.Matrix4};

/** Source model root alignment uses the base of its trunk, not the wider crown center. */
function sourceAnchor(model:THREE.Group,bounds:THREE.Box3){
  const bottom=new THREE.Box3();const p=new THREE.Vector3(),cut=bounds.min.y+(bounds.max.y-bounds.min.y)*.08;
  model.traverse(o=>{
    if(!(o instanceof THREE.Mesh))return;
    const attr=o.geometry.getAttribute('position');
    for(let i=0;i<attr.count;i++){
      p.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld);
      if(p.y<=cut)bottom.expandByPoint(p);
    }
  });
  const c=(bottom.isEmpty()?bounds:bottom).getCenter(new THREE.Vector3());
  c.y=bounds.min.y;return c;
}
export function woodlandModelTransform(tree:ForestTree,bounds:THREE.Box3,anchor:THREE.Vector3){
  const size=bounds.getSize(new THREE.Vector3());
  if(![size.x,size.y,size.z].every(v=>Number.isFinite(v)&&v>.001))return null;
  // Match the existing card tree silhouette and scale, without moving the collider.
  const horizontal=5.25*tree.scale/Math.max(size.x,size.z),vertical=(4.8+1.025*tree.crownFactor)*tree.scale/size.y;
  const yaw=(hash(tree.x,tree.z)%32)*Math.PI/16;
  return new THREE.Matrix4().makeRotationY(yaw).scale(new THREE.Vector3(horizontal,vertical,horizontal))
    .setPosition(tree.x,tree.y,tree.z).multiply(new THREE.Matrix4().makeTranslation(-anchor.x,-anchor.y,-anchor.z));
}

/** Bounded near-detail pool. Far cards are suppressed only for the selected
 * original tree slots, then restored verbatim when the camera moves or climbs.
 * No per-frame scene-wide sorting: update queries a small spatial grid only
 * after several metres of movement or a quality/availability transition. */
export class WoodlandDetail {
  readonly group=new THREE.Group();
  private readonly cells=new Map<string,ForestTree[]>();
  private readonly pools=new Map<ForestSpecies,Pool>();
  private readonly hidden=new Map<ForestTree,Hidden>();
  private lastX=Infinity;private lastZ=Infinity;private lastPolicy='';
  private dirty=true;private disposed=false;private requested=false;
  constructor(readonly trees:ForestTree[]){
    this.group.name='woodland-near-detail';this.group.userData.airHidden=true;this.group.visible=false;
    this.group.userData.woodlandTreeCount=trees.length;
    for(const tree of trees){
      const key=Math.floor(tree.x/cellSize)+':'+Math.floor(tree.z/cellSize);
      const entries=this.cells.get(key)??[];entries.push(tree);this.cells.set(key,entries);
    }
  }
  prepare(){
    if(this.requested||this.disposed||typeof document==='undefined')return;
    this.requested=true;
    for(const kind of Object.keys(models) as ForestSpecies[])void loadSceneryAsset(models[kind]).then(template=>{
      if(template&&!this.disposed)this.installTemplate(kind,template);
    });
  }
  installTemplate(kind:ForestSpecies,template:THREE.Group){
    if(this.disposed||this.pools.has(kind))return;
    const source=template.clone(true);source.updateMatrixWorld(true);
    const box=new THREE.Box3().setFromObject(source),size=box.getSize(new THREE.Vector3());
    if(![size.x,size.y,size.z].every(v=>Number.isFinite(v)&&v>.001))return;
    const anchor=sourceAnchor(source,box),parts:PoolPart[]=[];
    source.traverse(o=>{
      if(!(o instanceof THREE.Mesh))return;
      const mesh=new THREE.InstancedMesh(o.geometry,o.material,capacity);
      mesh.name='woodland-near-'+kind;mesh.count=0;mesh.castShadow=false;mesh.receiveShadow=true;
      parts.push({mesh,sourceMatrix:o.matrixWorld.clone()});this.group.add(mesh);
    });
    if(parts.length){this.pools.set(kind,{parts,bounds:box,anchor});this.dirty=true;}
  }
  private restore(tree:ForestTree){
    const saved=this.hidden.get(tree);if(!saved)return;
    tree.bark.setMatrixAt(tree.index,saved.bark);tree.canopy.setMatrixAt(tree.index,saved.canopy);
    tree.bark.instanceMatrix.needsUpdate=tree.canopy.instanceMatrix.needsUpdate=true;this.hidden.delete(tree);
  }
  private suppress(tree:ForestTree){
    if(this.hidden.has(tree))return;
    const saved={bark:new THREE.Matrix4(),canopy:new THREE.Matrix4()};
    tree.bark.getMatrixAt(tree.index,saved.bark);tree.canopy.getMatrixAt(tree.index,saved.canopy);
    this.hidden.set(tree,saved);
    const hidden=new THREE.Matrix4().makeScale(0,0,0).setPosition(tree.x,tree.y,tree.z);
    tree.bark.setMatrixAt(tree.index,hidden);tree.canopy.setMatrixAt(tree.index,hidden);
    tree.bark.instanceMatrix.needsUpdate=tree.canopy.instanceMatrix.needsUpdate=true;
  }
  update(x:number,z:number,policy:Policy){
    if(this.disposed)return;
    const budget=Math.min(capacity,Math.max(0,Math.floor(policy.budget)));
    const radius=Math.max(0,Math.min(50,policy.radius));
    const policyKey=budget+':'+radius;
    if(!budget||!radius){
      if(this.hidden.size)for(const tree of [...this.hidden.keys()])this.restore(tree);
      for(const pool of this.pools.values())for(const part of pool.parts)part.mesh.count=0;
      this.group.visible=false;this.group.userData.detailedTreeCount=0;this.lastPolicy=policyKey;return;
    }
    if(!Number.isFinite(x)||!Number.isFinite(z))return;
    if(!this.dirty&&policyKey===this.lastPolicy&&Math.hypot(x-this.lastX,z-this.lastZ)<4)return;
    this.lastPolicy=policyKey;this.lastX=x;this.lastZ=z;this.dirty=false;
    const candidates:Array<{tree:ForestTree;distance:number;priority:number}>=[],extra=5;
    for(let ix=Math.floor((x-radius-extra)/cellSize);ix<=Math.floor((x+radius+extra)/cellSize);ix++)
      for(let iz=Math.floor((z-radius-extra)/cellSize);iz<=Math.floor((z+radius+extra)/cellSize);iz++)
        for(const tree of this.cells.get(ix+':'+iz)??[]){
          if(!this.pools.has(forestSpecies(tree)))continue;
          const distance=Math.hypot(x-tree.x,z-tree.z),was=this.hidden.has(tree);
          if(distance<=radius+(was?extra:0))candidates.push({tree,distance,priority:distance-(was?2:0)});
        }
    candidates.sort((a,b)=>a.priority-b.priority||a.distance-b.distance);
    const target=new Set(candidates.slice(0,budget).map(o=>o.tree));
    for(const t of [...this.hidden.keys()])if(!target.has(t))this.restore(t);
    const actual=new Set<ForestTree>();
    for(const [kind,pool] of this.pools){
      let count=0;
      for(const tree of target){
        if(forestSpecies(tree)!==kind)continue;
        const transform=woodlandModelTransform(tree,pool.bounds,pool.anchor);if(!transform)continue;
        for(const p of pool.parts)p.mesh.setMatrixAt(count,transform.clone().multiply(p.sourceMatrix));
        actual.add(tree);this.suppress(tree);count++;
      }
      for(const p of pool.parts){p.mesh.count=count;p.mesh.instanceMatrix.needsUpdate=true;if(count)p.mesh.computeBoundingSphere();}
    }
    for(const t of [...this.hidden.keys()])if(!actual.has(t))this.restore(t);
    this.group.visible=actual.size>0;this.group.userData.detailedTreeCount=actual.size;
  }
  dispose(){
    if(this.disposed)return;
    this.update(0,0,{budget:0,radius:0});this.disposed=true;
  }
}
export function registerWoodland(group:THREE.Group,trees:ForestTree[]){
  const controller=new WoodlandDetail(trees);controllers.set(group,controller);group.add(controller.group);
}
export function prepareWoodlandDetail(group:THREE.Group,preset:GraphicsPreset,software:boolean){
  if(forestDetailPolicy(preset,false,software).budget)controllers.get(group)?.prepare();
}
export function updateWoodlandDetail(group:THREE.Group,x:number,z:number,preset:GraphicsPreset,hideDetail:boolean,software:boolean){
  controllers.get(group)?.update(x,z,forestDetailPolicy(preset,hideDetail,software));
}
export function disposeWoodlandDetail(group:THREE.Group){controllers.get(group)?.dispose();controllers.delete(group);}
