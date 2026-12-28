import {addDistrictSignage} from './districtSignage';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type { ObstacleBox } from './worldBuilder';
import { Details } from './landscape';
import {terrainBiome} from './terrainBiome';
import {createWoodlandBarkMaterial,registerWoodland,type ForestTree} from './forestVisual';
import {addCityDistrict} from './cityDistrict';
import {CottageInteriorBatch} from './cottageInterior';
import {addRoyalFort} from './fortDistrict';
import {addRailDistrict} from './railDistrict';
import {addObservatoryDistrict} from './observatoryDistrict';
import {addMarketDistrict} from './marketDistrict';
import {addIndustrialDistrict,createIndustrialSteel} from './industrialDistrict';
import {addCivicTowerDistrict} from './civicTowerDistrict';
import {addSolarDistrict} from './solarDistrict';
import {addAirstripDistrict} from './airstripDistrict';
import {addCampusDistrict} from './campusDistrict';
import {addFarmDistrict,addOrchardDistrict} from './farmDistrict';
import {addHarborDistrict} from './harborDistrict';
import {addRetainingDistrict} from './retainingDistrict';
import type {ProceduralTexturePack} from './materials';
import {CoastalCottageExterior,usesWeatheredCottage,cottagePlasterStyle} from './coastalCottageExterior';

export const coastSites = [
  ['Ashfall City',-348,-310],['Iron Harbor',825,298],['Eclipse Airfield',-262,-712],
  ['Redwood Village',-24,44],['Storm Ridge',428,-455],['Atlas Industrial Park',355,306],
  ['Bluewater Resort',-798,337],['Sentinel Base',14,-16],['Copper Valley',-430,455],
  ['Horizon Observatory',52,671],['Driftwood Beach',-172,887],['Blackstone Quarry',-704,-232],
  ['Solar Fields',350,-184],['Old Railway Station',-355,92],['Abandoned Research Facility',106,-406],
] as const;
export const coastRadius=985;

export const sunSites:readonly (readonly [string,number,number])[]=[
  ['Suryagarh City',-340,-310],
  ['Royal Fort',530,-455],
  ['Eastern Railway Junction',865,-123],
  ['Coastal Fishing Village',-1080,344],
  ['Industrial Township',355,306],
  ['International Airstrip',-262,-860],
  ['Mountain Observatory',285,-1005],
  ['Riverside Market',240,190],
  ['Old Clock Plaza',-238,142],
  ['Container Harbor',1088,278],
  ['Green Valley Farms',-430,455],
  ['Desert Quarry',-704,-232],
  ['Hilltop Research Center',710,-650],
  ['Abandoned Hospital',-625,45],
  ['Central Bus Terminal',260,-185],
  ['Solar Power Station',-790,600],
  ['Lakeside Resort',-220,938],
  ['Underground Metro Depot',-190,-535],
  ['Mango Orchard',480,650],
  ['Riverside Bridge',680,490],
  ['Old Textile Mill',-580,-625],
  ['University Campus',-365,715],
  ['Coastal Lighthouse',125,1152],
  ['Mountain Dam',195,858],
  ['Residential Township',765,130],
];
export function elevation(x:number,z:number,sun=false) {
  const limit=sun?1196:931;
  const d = Math.hypot(x,z);
  if (d < 145 || d>limit) return 0;
  let edge = Math.min(d-145,limit-d,Math.abs(x)-6,Math.abs(z)-6);
  if(edge<=0)return 0;
  for (const [,cx,cz] of sun?sunSites:coastSites) {
    const u=Math.abs(x-cx), v=Math.abs(z-cz);
    edge = Math.min(edge, Math.max(u,v)-64);
    if (x*cx>=0 && Math.abs(x)<Math.abs(cx)) edge=Math.min(edge, v-5);
    if(edge<=0)return 0;
  }
  const smooth=THREE.MathUtils.smoothstep(edge,0,90);
  return smooth * (12+Math.sin(x*.019+z*.012)*7+Math.sin(z*.031)*4+Math.cos(x*.051)*2+
    Math.max(0,1-Math.hypot(x-545,z+572)/221)*37);
}

export function addCoast(group:THREE.Group, obstacles:ObstacleBox[], extended:boolean,
  place:(x:number,z:number,weapon:boolean)=>void,sun=false,concreteMaterial?:THREE.MeshStandardMaterial,leafTexture?:THREE.Texture,roadMaterial?:THREE.MeshStandardMaterial,woodMaterial?:THREE.MeshStandardMaterial,coastalPhoto?:ProceduralTexturePack['coastalPhoto']) {
  const b=new Details(),walls=new Details();
  const interiors=new CottageInteriorBatch(woodMaterial);
  const exteriors=new CoastalCottageExterior();
  let industrialSteel:THREE.MeshStandardMaterial|undefined;
  const wall=(id:string,x:number,base:number,z:number,w:number,h:number,d:number,tint:number) => {
    walls.box(x,base+h/2,z,w,h,d,tint);
    obstacles.push({id,minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,minY:base,maxY:base+h});
  };
  const trim=0x31434a, rust=0x98452a;
  const house=(x:number,z:number,tint:number,id:string,stairs:boolean) => {
    // These targeted house walls reuse exactly the old solid bounds. Only
    // their visible mesh is replaced by metre-UV weathered masonry.
    const weathered=usesWeatheredCottage(id);
    const plasterStyle=cottagePlasterStyle(id,x,z);
    const shell=(id:string,x:number,base:number,z:number,w:number,h:number,d:number,tint:number,roof=false)=>{
      if(!weathered){wall(id,x,base,z,w,h,d,tint);return;}
      const o={id,minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,minY:base,maxY:base+h};
      obstacles.push(o);exteriors.addSurface(o,tint,roof,plasterStyle);
    };
    // Open passage front to back, two window bays and a roof accessible from outside.
    for(const s of [-1,1]) {
      const u=x+s*4.5,v=z+s*4;
      for(const k of [-1,1]) shell(id,x+k*2.7,0,v,3.6,3.24,.22,tint);
      shell(id,x,2.4,v,1.82,.84,.22,tint);
      shell(id,u,0,z,.24,1,8,tint);
      shell(id,u,2.35,z,.24,.91,8,tint);
      for(const k of [-1,1]) shell(id,u,1,z+k*2.65,.24,1.36,2.7,tint);
      b.box(u,1,z,.48,.12,2.91,trim);
      b.box(x,3.08,v,9.48,.13,.46,trim);
      for(const k of [-1,1]) b.box(x+k*.92,1.2,v,.13,2.4,.32,trim);
    }
    shell(id,x,3.23,z,9.6,.22,8.6,trim,true);
    if(weathered)exteriors.addOpeningRelief(x,z);
    const central=id.startsWith('cottage');
    if(central){
      interiors.add(group,obstacles,x,z,id,sun);
      // Low wooden skirting follows solid wall edges and never obstructs either passage.
      for(const side of [-1,1])b.box(x+side*4.39,.12,z,.07,.18,7.7,0x7d634d);
    }else{
      b.box(x,.019,z,8.85,.038,8,0x8e8272);
      wall(id,x-3,0,z-2,1.45,1.12,.81,0x674532);
      b.box(x-3,1.12,z-2,1.62,.1,.96,0x926e4e);
      const door=new THREE.Mesh(new THREE.BoxGeometry(1.78,2.4,.14),new THREE.MeshStandardMaterial({color:0x2c5962}));
      door.position.set(x,1.2,z+4);
      door.castShadow=true;
      group.add(door);
      obstacles.push({id:id+'-door',door:true,mesh:door,minX:x-.89,maxX:x+.89,minZ:z+3.93,maxZ:z+4.07,maxY:2.4});
    }
    if (stairs) for(let step=1;step<=16;step++) {
      wall(id+'-step',x+5.38,0,z+4.6-step*.43,1.55,step*3.45/16,.44,step%2?0x65777a:0x596365);
    }
    if(sun){
      wall(id+'-tank',x-2.9,3.45,z-2,1.65,1.6,1.65,0x223443);
      for(let j=0;j<5;j++)b.box(x-2.9,3.62+j*.32,z-2,1.72,.06,1.72,trim);
      for(let j=0;j<3;j++) b.box(x+j*1.04,3.69,z-2,1,.12,2,0x274660,-.11);
      if(!central){
        wall(id+'-bed',x+2.8,0,z+2.4,2.3,.54,1.35,0x5a3c29);
        b.box(x+2.8,.58,z+2.4,2.26,.14,1.31,0xbda17e);
        b.box(x+3.55,.7,z+2.4,.48,.15,.91,0xeee9dc);
      }
      b.box(x,2.99,z,.12,.47,.12,trim);
      b.box(x,2.74,z,1.44,.06,.19,trim);
    }
    place(x+2.2,z-1,true);
  };
  for(const [x,z] of [[-24,24],[-24,44],[24,24],[24,44],[-42,34],[42,34]]) house(x,z,x>0?0xd5ae78:0xd4cbb2,'cottage'+x+z,true);
  if(extended) {
    (sun?sunSites:coastSites).forEach(([name,cx,cz],i)=>{
      if (!sun && (i===3 || i===7)) return;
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
      if(sun){
        const sign=new THREE.Group();sign.name=name;group.add(sign);
        sign.userData.districtSignIndex=i;
        for(const s of [-1,1])b.box(cx+s*2.7,1.45,cz-7,.1,2.9,.1,trim);
        place(cx,cz-10,true);
      }
      if(sun && i===1){
        addRoyalFort(group,obstacles,name,cx,cz);
      }else if(sun && [2,17].includes(i)){
        addRailDistrict(group,obstacles,name,cx,cz,concreteMaterial);
      }else if(sun && [8,22].includes(i)){
        addCivicTowerDistrict(group,obstacles,name,cx,cz,concreteMaterial);
      }else if(sun && [10,18].includes(i)){
        if(i===10)addFarmDistrict(group,name,cx,cz);
        else addOrchardDistrict(group,obstacles,name,cx,cz,leafTexture);
      }else if(sun && [3,7,14,16].includes(i)){
        addMarketDistrict(group,obstacles,name,cx,cz,woodMaterial);
      }else if(i===0){
        addCityDistrict(group,obstacles,name,cx,cz,tint,concreteMaterial,roadMaterial);
      }else if((sun&&[4,20].includes(i))||(!sun&&i===5)){
        addIndustrialDistrict(group,obstacles,name,cx,cz,industrialSteel??=createIndustrialSteel(),concreteMaterial);
      }else if(sun&&[13,21].includes(i)){
        addCampusDistrict(group,obstacles,name,cx,cz,concreteMaterial);
      }else if ((sun?[24]:[13]).includes(i)) {
        for(let k=0;k<4;k++) {
          const h=i===0?13+k*3:7;
          const x=cx-36+k*22,z=cz+44;
          wall(name+k,x,0,z,14,h,11,tint);
          for(let y=2;y<h;y+=3) for(let s of [-1,1]) b.box(x,y,z+s*5.51,12,1.4,.1,0x293f4a);
          b.box(x,h+.27,z,14.5,.61,11.6,trim);
        }
      } else if(i===(sun?9:1)){
        addHarborDistrict(group,obstacles,name,cx,cz,roadMaterial);
      } else if (i===(sun?5:2)) {
        addAirstripDistrict(group,name,cx,cz,roadMaterial);
      } else if ((sun?[6,12]:[4,9,14]).includes(i)) {
        addObservatoryDistrict(group,obstacles,name,cx,cz+35,concreteMaterial);
      } else if(i===(sun?15:12)) {
        addSolarDistrict(group,obstacles,name,cx,cz,concreteMaterial);
      } else if((sun&&[11,19,23].includes(i))||(!sun&&i===11)){
        addRetainingDistrict(group,obstacles,name,cx,cz,concreteMaterial,roadMaterial);
      } else {
        for(let k=-3;k<4;k++) wall(name+k,cx+k*7,0,cz+38,4,2.8+(k%2===0 ? 2.8:0),9,k%2?rust:trim);
      }
    });
    if(sun)addDistrictSignage(group,sunSites);
    // Seeded stands of trees across the slopes. Cluster instancing keeps bounds local.
    const trunk=new THREE.CylinderGeometry(.17,.32,5,6);
    // Dense photographic leaf clusters on intersecting cards.
    const cards=leafTexture?[
      new THREE.PlaneGeometry(2.15,2.05),
      new THREE.PlaneGeometry(2.2,2.05).rotateY(Math.PI/3),
      new THREE.PlaneGeometry(2.2,2.05).rotateY(2*Math.PI/3),
      new THREE.PlaneGeometry(2.15,2.0).rotateX(1.15).rotateY(.4),
      new THREE.PlaneGeometry(2.0,2.15).rotateX(-1.2).rotateY(1.4),
    ]:null;
    const leaves=cards?mergeGeometries(cards)!:new THREE.DodecahedronGeometry(1,0);
    cards?.forEach(g=>g.dispose());
    const foliage=leafTexture?
      new THREE.MeshBasicMaterial({map:leafTexture,alphaTest:.48,side:THREE.DoubleSide,depthWrite:true}):
      new THREE.MeshStandardMaterial({roughness:.94,flatShading:true});
    const barkMaterial=createWoodlandBarkMaterial(),woodland:ForestTree[]=[];
    let seed=381;
    const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
    const t=new THREE.Object3D();
    const edge=sun?1250:1000;
    for(let x=-edge;x<edge;x+=250) for(let z=-edge;z<edge;z+=250) {
      const canopy=new THREE.InstancedMesh(leaves,foliage,96), bark=new THREE.InstancedMesh(trunk,barkMaterial,96);
      let count=0;
      for(let i=0;i<96;i++) {
        let u=x+random()*250,v=z+random()*250;
          // Concentrate existing tree budget in natural woodland groups rather than a uniform scatter.
          let best=terrainBiome(u,v,sun).forest;
          for(let j=0;j<2;j++){const a=x+random()*250,b=z+random()*250,score=terrainBiome(a,b,sun).forest;
            if(score>best){u=a;v=b;best=score;}}
          const h=elevation(u,v,sun);
        if(h<.12)continue;
        const scale=.8+random()*.9;
        t.position.set(u,h+1.8*scale,v);
        t.scale.setScalar(scale);
        t.updateMatrix();
        bark.setMatrixAt(count,t.matrix);
        bark.setColorAt(count,new THREE.Color(0xffffff));
        t.position.y+=scale*3;
        const crownFactor=2+random()*2;
        t.scale.set(scale*2.4,scale*crownFactor,scale*2.4);
        t.updateMatrix();
        canopy.setMatrixAt(count,t.matrix);
        canopy.setColorAt(count,leafTexture?new THREE.Color(0xffffff).lerp(new THREE.Color(0x829b63),random()*.46):new THREE.Color().setHSL(.18+random()*.118,.32,.2+random()*.13));
        obstacles.push({id:'trunk',minX:u-.25,maxX:u+.25,minZ:v-.25,maxZ:v+.25,minY:h-1,maxY:h+4*scale});
        woodland.push({x:u,y:h,z:v,scale,crownFactor,bark,canopy,index:count});
        count++;
      }
      canopy.count=bark.count=count;
      if(count){canopy.name='woodland-far-cards';bark.name='woodland-far-bark';group.add(canopy,bark);}
    }
    registerWoodland(group,woodland);
  }
  b.build(group,undefined,220);
  walls.build(group,concreteMaterial,220);
  exteriors.finish(group,concreteMaterial,industrialSteel??=createIndustrialSteel(),coastalPhoto);
  interiors.finish(group);
}
