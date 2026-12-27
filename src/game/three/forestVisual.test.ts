import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import * as THREE from 'three';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {addCoast,elevation} from './coast';
import {terrainBiome} from './terrainBiome';
import {forestDetailPolicy,WoodlandDetail,woodlandModelTransform,type ForestTree} from './forestVisual';
import type {ObstacleBox} from './worldBuilder';

function assertRealPngAlpha(png:Buffer){
  assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);
  assert.equal(png[25],6,'foliage PNG must remain RGBA');
  const w=png.readUInt32BE(16),h=png.readUInt32BE(20),compressed:Buffer[]=[];
  for(let i=8;i<png.length;){
    const n=png.readUInt32BE(i),type=png.subarray(i+4,i+8).toString();
    if(type==='IDAT')compressed.push(png.subarray(i+8,i+8+n));i+=12+n;
  }
  const raw=zlib.inflateSync(Buffer.concat(compressed)),stride=w*4+1;assert.equal(raw.length,stride*h);
  let min=255,max=0;
  for(let y=0;y<h;y++){
    assert.equal(raw[y*stride],1,'local transcoder uses PNG Sub filter');
    let previous=0;
    for(let x=0;x<w;x++){previous=(previous+raw[y*stride+1+x*4+3])&255;min=Math.min(min,previous);max=Math.max(max,previous);}
  }
  assert.equal(min,0,'transparent cutout pixels retained');assert.equal(max,255,'opaque foliage retained');
}
test('CC0 near trees decode meshopt geometry and preserve true source cutout alpha',async()=>{
  await MeshoptDecoder.ready;let total=0;
  for(const [name,triangles] of [['aspen',2444],['fern',1590]] as const){
    const b=fs.readFileSync('public/forest-'+name+'.glb');total+=b.length;
    assert.equal(b.readUInt32LE(8),b.length);
    const n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n).toString()),bin=b.subarray(28+n);
    assert.match(j.asset.copyright,/CC0/);
    assert.equal(j.meshes.reduce((s:number,m:any)=>s+m.primitives.reduce((t:number,p:any)=>t+j.accessors[p.indices].count/3,0),0),triangles);
    const leaves=j.materials.filter((m:any)=>m.alphaMode==='MASK');assert.ok(leaves.length);
    for(const m of leaves){
      const texture=j.textures[m.pbrMetallicRoughness.baseColorTexture.index],image=j.images[texture.source],v=j.bufferViews[image.bufferView];
      assert.equal(image.mimeType,'image/png');
      assertRealPngAlpha(bin.subarray(v.byteOffset,v.byteOffset+v.byteLength));
    }
    for(const v of j.bufferViews){
      const m=v.extensions?.EXT_meshopt_compression;if(!m)continue;
      const input=bin.subarray(m.byteOffset,m.byteOffset+m.byteLength),out=new Uint8Array(m.count*m.byteStride);
      assert.equal(input.length,m.byteLength);
      MeshoptDecoder.decodeGltfBuffer(out,m.count,m.byteStride,input,m.mode,m.filter??'NONE');
      assert.ok(out.some(x=>x!==0));
    }
  }
  const bark=fs.readFileSync('public/forest-bark.jpg');total+=bark.length;
  assert.equal(bark.readUInt16BE(0),0xffd8);assert.ok(total<520_000);
});
test('bounded woodland LOD restores every original far matrix when leaving or taking flight',()=>{
  const geom=new THREE.BoxGeometry(1,1,1),mat=new THREE.MeshStandardMaterial();
  const bark=new THREE.InstancedMesh(geom,mat,80),canopy=new THREE.InstancedMesh(geom,mat,80);
  const trees:ForestTree[]=[],oldB:THREE.Matrix4[]=[],oldC:THREE.Matrix4[]=[];
  for(let i=0;i<80;i++){
    const x=(i%10-4.5)*3,z=(Math.floor(i/10)-3.5)*3,y=0;
    trees.push({x,y,z,scale:1,crownFactor:3,bark,canopy,index:i});
    oldB.push(new THREE.Matrix4().makeTranslation(x,2,z));
    oldC.push(new THREE.Matrix4().makeScale(2,3,2).setPosition(x,5,z));
    bark.setMatrixAt(i,oldB[i]);canopy.setMatrixAt(i,oldC[i]);
  }
  const source=new THREE.Group();source.add(new THREE.Mesh(new THREE.BoxGeometry(4,8,4),mat));
  const controller=new WoodlandDetail(trees);controller.installTemplate('aspen',source);controller.installTemplate('fern',source);
  const hiddenCount=()=>{
    const current=new THREE.Matrix4();let changed=0;
    for(let i=0;i<80;i++){bark.getMatrixAt(i,current);if(!current.equals(oldB[i]))changed++;}
    return changed;
  };
  const assertRestored=()=>{
    const current=new THREE.Matrix4();
    for(let i=0;i<80;i++){bark.getMatrixAt(i,current);assert.ok(current.equals(oldB[i]));canopy.getMatrixAt(i,current);assert.ok(current.equals(oldC[i]));}
  };
  controller.update(0,0,forestDetailPolicy('high',false,false));
  assert.equal(hiddenCount(),16);
  assert.equal(controller.group.userData.detailedTreeCount,16);
  assert.equal(controller.group.children.reduce((s,p)=>s+(p as THREE.InstancedMesh).count,0),16);
  controller.update(0,0,forestDetailPolicy('ultra',false,false));assert.equal(hiddenCount(),24);
  controller.update(1000,1000,forestDetailPolicy('high',false,false));assertRestored();
  controller.update(0,0,forestDetailPolicy('medium',false,false));assert.equal(hiddenCount(),8);
  controller.update(0,0,forestDetailPolicy('ultra',true,false));assertRestored();assert.equal(controller.group.visible,false);
  controller.update(0,0,forestDetailPolicy('ultra',false,true));assertRestored();
  controller.update(0,0,forestDetailPolicy('low',false,false));assertRestored();
  controller.update(0,0,forestDetailPolicy('high',false,false));controller.dispose();assertRestored();
  assert.ok(controller.group.children.every(p=>(p as THREE.InstancedMesh).count===0));
  const tree=trees[0],anchor=new THREE.Vector3(2,-1,3),b=new THREE.Box3(new THREE.Vector3(0,-1,0),new THREE.Vector3(4,7,4));
  const transform=woodlandModelTransform(tree,b,anchor)!;
  assert.ok(anchor.clone().applyMatrix4(transform).distanceTo(new THREE.Vector3(tree.x,tree.y,tree.z))<1e-6);
});
/** Independent copy of pre-upgrade positional RNG (including differing 1/2 tint
 * random calls for photo-card vs headless fallback leaves). */
function oldForestColliders(sun:boolean,leaf:boolean){
  const out:ObstacleBox[]=[];let seed=381;
  const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const edge=sun?1250:1000;
  for(let x=-edge;x<edge;x+=250)for(let z=-edge;z<edge;z+=250)for(let i=0;i<96;i++){
    let u=x+random()*250,v=z+random()*250,best=terrainBiome(u,v,sun).forest;
    for(let j=0;j<2;j++){
      const a=x+random()*250,b=z+random()*250,score=terrainBiome(a,b,sun).forest;
      if(score>best){u=a;v=b;best=score;}
    }
    const h=elevation(u,v,sun);if(h<.12)continue;
    const scale=.8+random()*.9;
    random(); // previous canopy height
    random();if(!leaf)random(); // previous canopy tint
    out.push({id:'trunk',minX:u-.25,maxX:u+.25,minZ:v-.25,maxZ:v+.25,minY:h-1,maxY:h+4*scale});
  }
  return out;
}
test('extended maps retain exact pre-upgrade forest collider placement in both texture modes',()=>{
  for(const [sun,leaf] of [[true,false],[true,true],[false,false],[false,true]] as const){
    const world=new THREE.Group(),obs:ObstacleBox[]=[];
    addCoast(world,obs,true,()=>{},sun,undefined,leaf?new THREE.Texture():undefined);
    const actual=obs.filter(o=>o.id==='trunk');
    assert.deepEqual(actual,oldForestColliders(sun,leaf));
    const far=(name:string)=>world.children.filter(o=>o.name===name).reduce((s,o)=>s+(o as THREE.InstancedMesh).count,0);
    assert.equal(far('woodland-far-bark'),actual.length);
    assert.equal(far('woodland-far-cards'),actual.length);
    const near=world.getObjectByName('woodland-near-detail')!;
    assert.equal(near.userData.woodlandTreeCount,actual.length);
    assert.equal(near.visible,false);
  }
});
