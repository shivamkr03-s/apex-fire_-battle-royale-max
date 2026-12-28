import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {CoastalCottageExterior,usesWeatheredCottage} from './coastalCottageExterior';
import {buildCombatWorld,type ObstacleBox} from './worldBuilder';
import type {ProceduralTexturePack} from './materials';
import {Space,intercept,groundAt} from '../physics/space';

function originalShell(id:string,x:number,z:number){
  const old:ObstacleBox[]=[];
  const wall=(u:number,base:number,v:number,w:number,h:number,d:number)=>old.push({
    id,minX:u-w/2,maxX:u+w/2,minZ:v-d/2,maxZ:v+d/2,minY:base,maxY:base+h
  });
  for(const s of [-1,1]){
    const u=x+s*4.5,v=z+s*4;
    for(const k of [-1,1])wall(x+k*2.7,0,v,3.6,3.24,.22);
    wall(x,2.4,v,1.82,.84,.22);wall(u,0,z,.24,1,8);wall(u,2.35,z,.24,.91,8);
    for(const k of [-1,1])wall(u,1,z+k*2.65,.24,1.36,2.7);
  }
  wall(x,3.23,z,9.6,.22,8.6);
  return old;
}

test('physical metre-UV masonry, real shallow corrugation and all opening trim stay in old shell',()=>{
  const old=originalShell('cottage test',0,0),art=new CoastalCottageExterior(),group=new THREE.Group();
  const concrete=new THREE.MeshStandardMaterial({map:new THREE.Texture()}),steel=new THREE.MeshStandardMaterial({vertexColors:true});
  old.forEach((o,i)=>art.addSurface(o,0xadb0a5,i===old.length-1));art.addOpeningRelief(0,0);art.finish(group,concrete,steel);
  const masonry=group.getObjectByName('coastal-weathered-cottage-shells')!,roof=group.getObjectByName('coastal-corrugated-roof-panels')!,trim=group.getObjectByName('coastal-cottage-opening-relief')!;
  assert.equal(masonry.userData.cottageCount,1);assert.equal(roof.userData.cottageCount,1);assert.equal(trim.userData.airHidden,true);
  assert.ok(masonry.children.length<=4&&roof.children.length<=4&&trim.children.length<=4);
  let masonryTriangles=0,roofTriangles=0,trimTriangles=0;
  for(const p of [masonry,roof,trim]){
    p.traverse(o=>{
      if(!(o instanceof THREE.Mesh))return;
      const g=o.geometry,a=g.attributes.position,pos=new THREE.Vector3(),matrix=new THREE.Matrix4();
      const count=o instanceof THREE.InstancedMesh?o.count:1;
      const tris=(g.index?.count??a.count)/3*count;
      if(p===masonry){masonryTriangles+=tris;assert.equal((o.material as THREE.MeshStandardMaterial).map,concrete.map);assert.ok(g.hasAttribute('color'));}
      else if(p===roof){roofTriangles+=tris;assert.equal(o.material,steel);assert.ok(g.hasAttribute('color'));}
      else trimTriangles+=tris;
      for(let i=0;i<count;i++){
        if(o instanceof THREE.InstancedMesh)o.getMatrixAt(i,matrix);else matrix.identity();
        for(let j=0;j<a.count;j++){
          pos.fromBufferAttribute(a,j).applyMatrix4(matrix);
          // 14 mm metal face overlay tolerance only, no route or collision
          // change. All masonry and roof vertices must be exactly in bounds.
          const t=p===trim?.016:1e-5;
          assert.ok(old.some(b=>pos.x>=b.minX-t&&pos.x<=b.maxX+t&&pos.y>=(b.minY??0)-t&&pos.y<=b.maxY+t&&pos.z>=b.minZ-t&&pos.z<=b.maxZ+t),p.name+' '+pos.toArray());
        }
      }
    });
  }
  const roofMesh=roof.children[0] as THREE.Mesh<THREE.BufferGeometry>,p=roofMesh.geometry.attributes.position,ys=new Set<number>(),uv=roofMesh.geometry.attributes.uv;
  for(let i=0;i<p.count;i++)if(p.getY(i)>3.43)ys.add(Math.round(p.getY(i)*1e4));
  assert.ok(ys.size>=2,'actual raised roof ribs');
  const us=Array.from({length:uv.count},(_,i)=>uv.getX(i));assert.ok(Math.max(...us)-Math.min(...us)>3,'roof textures tile across a 9.6m span');
  assert.ok(masonryTriangles+roofTriangles+trimTriangles<1200);
  const roofBound=new THREE.Box3().setFromObject(roof);assert.ok(Math.abs(roofBound.max.y-3.45)<1e-5);
  const near=new Space(old).near(0,0,10);
  // Through-passage and open side window remain exactly as before.
  assert.equal(intercept({x:0,y:1.2,z:-6},{x:0,y:1.2,z:6},near,.1),1);
  assert.equal(intercept({x:-6,y:1.45,z:0},{x:6,y:1.45,z:0},near,.1),1);
  assert.equal(groundAt(0,0,3.45,near,0),3.45);
});

test('real BR worlds use weathered starter and coastal shells without changing old solid bounds',()=>{
  const t=new THREE.CanvasTexture({} as HTMLCanvasElement),tex:ProceduralTexturePack={
    sandstone:t,cobble:t,wood:t,grass:t,tarmac:t,contactShadow:t,bumpNoise:t,water:t,dispose:()=>t.dispose(),
  };
  const cases=[
    ['emerald_island',6,[]],
    ['ember_coast',14,[['Iron Harbor-1',825-19,298-19],['Bluewater Resort1b',-798+35,337-24]]],
    ['suryagarh',22,[['Container Harbor-1',1088-19,278-19],['Coastal Fishing Village1b',-1080+35,344-24],['Lakeside Resort-1',-220-19,938-19],['Residential Township1b',765+35,130-24]]],
  ] as const;
  for(const [id,count,extra] of cases){
    const world=buildCombatWorld(id,tex),shells=world.group.getObjectByName('coastal-weathered-cottage-shells')!,roofs=world.group.getObjectByName('coastal-corrugated-roof-panels')!;
    assert.equal(shells.userData.cottageCount,count,id);assert.equal(roofs.userData.cottageCount,count,id);
    let tris=0;
    for(const g of [shells,roofs,world.group.getObjectByName('coastal-cottage-opening-relief')!])g.traverse(o=>{if(o instanceof THREE.Mesh)tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o instanceof THREE.InstancedMesh?o.count:1);});
    assert.ok(tris/count<1200,id+' bounded house geometry');
    for(const [house,x,z] of [['cottage-2424',-24,24],...extra] as const){
      assert.ok(usesWeatheredCottage(house));
      const actual=world.obstacles.filter(o=>o.id===house);
      for(const old of originalShell(house,x,z))assert.ok(actual.some(o=>Object.keys(old).every(k=>o[k as keyof ObstacleBox]===old[k as keyof ObstacleBox])),house+' '+JSON.stringify(old));
    }
    assert.equal(world.obstacles.filter(o=>o.door&&o.id.startsWith('cottage')).length,6);
  }
});

test('central village uses distinct real white and blue plaster PBR instead of a dark common concrete tile',()=>{
 const t=()=>new THREE.CanvasTexture({} as HTMLCanvasElement);
 const white={map:t(),normalMap:t(),roughnessMap:t()},blue={map:t(),normalMap:t(),roughnessMap:t()},palm={map:t(),normalMap:t(),roughnessMap:t()};
 const base=t(),tex:ProceduralTexturePack={sandstone:base,cobble:base,wood:base,grass:base,tarmac:base,contactShadow:base,bumpNoise:base,water:base,coastalPhoto:{whitePlaster:white,bluePlaster:blue,palmBark:palm},dispose:()=>{}};
 const world=buildCombatWorld('emerald_island',tex);
 const g=world.group.getObjectByName('coastal-weathered-cottage-shells')!;
 assert.equal(g.userData.photographicPlaster,true);
 const mats=new Set<THREE.Material>();g.traverse(o=>{if(o instanceof THREE.Mesh&&!Array.isArray(o.material))mats.add(o.material);});
 for(const surface of [white,blue]){
  const found=[...mats].find(m=>m instanceof THREE.MeshStandardMaterial&&m.map===surface.map) as THREE.MeshStandardMaterial;
  assert.ok(found);assert.equal(found.normalMap,surface.normalMap);assert.equal(found.roughnessMap,surface.roughnessMap);
 }
 const palms=world.group.getObjectByName('palm-detail-batches')!;
 const trunk=palms.getObjectByName('palm-near-trunk') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
 assert.equal(trunk.material.map,palm.map);assert.equal(trunk.material.normalMap,palm.normalMap);assert.equal(trunk.material.roughnessMap,palm.roughnessMap);
 const uv=trunk.geometry.attributes.uv,color=trunk.geometry.attributes.color;
 assert.ok(Math.max(...Array.from({length:uv.count},(_,i)=>uv.getY(i)))>=6.5);
 assert.ok(color.getX(0)>.7);
});
