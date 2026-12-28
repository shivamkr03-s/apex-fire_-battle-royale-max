import * as THREE from 'three';
import type {BuiltWorld,ObstacleBox} from './worldBuilder';
import type {PhotoSurface,ProceduralTexturePack} from './materials';
import {tile} from './landscape';
import {buildArchitecturalContact} from './architecturalContact';
import {archPanel,buildMeridianPlanterArt,compactMeridianShell,CourtInstances,shellBox} from './meridianArchitecture';
import {createIndustrialSteel} from './industrialDistrict';

/** An original compact urban exhibition court. Every substantial object uses
 * a visible solid box with matching scene bounds; decor is shallow/flush,
 * not a hidden collider. No new combat rules or simulated mechanics. */
export type CourtBlock={id:string;x:number;z:number;width:number;depth:number;height:number;style:'facade'|'planter'|'service'|'boundary'};
export const MERIDIAN_RADIUS=39;
export const meridianCourtBlocks:readonly CourtBlock[]=[
 ...[-1,1].flatMap(x=>[-1,1].map(z=>({id:`meridian-hall-${x}-${z}`,x:22*x,z:13*z,width:12,depth:14,height:7.1,style:'facade' as const}))),
 ...[-1,1].flatMap(x=>[-1,1].map(z=>({id:`meridian-planter-${x}-${z}`,x:7*x,z:11*z,width:3.8,depth:3.8,height:.92,style:'planter' as const}))),
 ...[-1,1].map(x=>({id:`meridian-service-${x}`,x:17*x,z:0,width:3.4,depth:7,height:2.65,style:'service' as const})),
 {id:'meridian-kiosk',x:0,z:0,width:5.2,depth:4.6,height:2.45,style:'service'},
 ...[-1,1].flatMap(s=>[
  {id:`meridian-boundary-x-${s}`,x:40*s,z:0,width:1.5,depth:82,height:3.3,style:'boundary' as const},
  {id:`meridian-boundary-z-${s}`,x:0,z:40*s,width:79,depth:1.5,height:3.3,style:'boundary' as const},
 ]),
];

type Frame={x:number;y:number;z:number;w:number;h:number;d:number;c:number};
class Parts{
 private data:Frame[]=[];
 box(x:number,y:number,z:number,w:number,h:number,d:number,c:number){this.data.push({x,y,z,w,h,d,c});}
 build(name:string,material:THREE.MeshStandardMaterial,shadow=false){
  const geo=new THREE.BoxGeometry(1,1,1),mesh=new THREE.InstancedMesh(geo,material,this.data.length);
  for(const [i,p] of this.data.entries()){
   const m=new THREE.Matrix4().makeScale(p.w,p.h,p.d).setPosition(p.x,p.y,p.z);
   mesh.setMatrixAt(i,m);mesh.setColorAt(i,new THREE.Color(p.c));
  }
  mesh.name=name;mesh.castShadow=shadow;mesh.receiveShadow=true;mesh.computeBoundingBox();mesh.computeBoundingSphere();return mesh;
 }
}
const surface=(photo:PhotoSurface|undefined,fallback:THREE.Texture,color:number,roughness=.82)=>{
 const mat=new THREE.MeshStandardMaterial({map:photo?.map??fallback,normalMap:photo?.normalMap??null,roughnessMap:photo?.roughnessMap??null,color,roughness:photo?1:roughness});
 mat.normalScale.set(.48,.48);return mat;
};
function ground(group:THREE.Group,tex:ProceduralTexturePack){
 const photo=tex.photo;
 const asphalt=surface(photo?.tarmac,tex.tarmac,0xb9b9b3,.92),paver=surface(photo?.cobble,tex.cobble,0xe2d3bb,.9);
 const concrete=surface(photo?.concrete,tex.cobble,0xc5c6bd,.87);
 const slab=(name:string,x:number,z:number,w:number,d:number,y:number,mat:THREE.Material,scale=3.4)=>{
  const mesh=new THREE.Mesh(tile(new THREE.BoxGeometry(w,.10,d),scale),mat);
  mesh.name=name;mesh.position.set(x,y-.05,z);mesh.receiveShadow=true;group.add(mesh);
 };
 // Flush asphalt under the entire yard, tiled exhibition square, then four
 // side concourses. Distinct textures are deliberately physical-scale UVs.
 slab('meridian-weathered-asphalt',0,0,88,88,0,asphalt,4.5);
 slab('meridian-court-pavers',0,0,27,27,.014,paver,2.8);
 for(const s of [-1,1]){
  slab('meridian-side-concourse-'+s,31*s,0,10.2,77,.012,concrete,3.15);
  slab('meridian-entrance-apron-'+s,0,32*s,49,11,.014,concrete,3.15);
 }
 const marks=new Parts(),grates=new Parts();
 // Pavers have mechanical expansion joints and paired drainage grates; no
 // collision, floor level or playable surface change.
 for(const s of [-1,1]){
  for(const z of [-28,-20,-12,-4,4,12,20,28]){
   marks.box(25.9*s,.019,z,.12,.008,5.6,0xd8ceae);
   grates.box(27.2*s,.020,z,.56,.01,1.18,0x5d6260);
   for(let j=0;j<7;j++)grates.box(27.2*s,.027,z-.49+j*.16,.49,.008,.052,0x292e31);
  }
  for(let x=-18;x<=18;x+=4){
   marks.box(x,.020,25.8*s,2.1,.008,.12,0xb4ad98);
   marks.box(x,.020,27.7*s,2.1,.008,.075,0xaea58c);
  }
 }
 // Glazed stone color bands, segmented decorative plaza perimeter and
 // faded pedestrian crossing stripes painted on the asphalt aprons.
 for(const side of [-1,1]){
   for(let i=-12;i<=12;i+=1.25){
    marks.box(i,.020,side*12.68,1.11,.008,.34,0x999582);
    marks.box(side*12.68,.020,i,.34,.008,1.11,0x999582);
   }
   marks.box(0,.022,side*13.18,26.45,.007,.085,0xc6b99c);
   marks.box(side*13.18,.022,0,.085,.007,26.45,0xc6b99c);
   for(let i=-3.8;i<=3.8;i+=.93)marks.box(i,.014,side*20.8,.52,.008,2.42,0xc8c5ad);
 }
 for(let a=-12;a<=12;a+=3){
  marks.box(a,.018,0,.04,.006,26.8,0x6a6b60);
  marks.box(0,.019,a,26.8,.006,.04,0x6a6b60);
 }
 group.add(marks.build('meridian-flush-paving-seams',new THREE.MeshStandardMaterial({roughness:.91})),grates.build('meridian-iron-drainage',new THREE.MeshStandardMaterial({metalness:.30,roughness:.75})));
}
function signMaterial(){
 let texture:THREE.Texture;
 if(typeof document!=='undefined'){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
  const ctx=canvas.getContext('2d');
  if(ctx){
   ctx.fillStyle='#173431';ctx.fillRect(0,0,512,128);
   ctx.strokeStyle='#d0b38a';ctx.lineWidth=3;ctx.strokeRect(8,8,496,112);
   ctx.fillStyle='#ece0c8';ctx.textAlign='center';ctx.font='700 36px sans-serif';ctx.fillText('MERIDIAN COURT',256,53,476);
   ctx.font='22px sans-serif';ctx.fillStyle='#c6ad8b';ctx.fillText('EXHIBITION DISTRICT  •  04',256,91,476);
   texture=new THREE.CanvasTexture(canvas);
  }else texture=new THREE.DataTexture(new Uint8Array([23,52,49,255]),1,1);
 }else texture=new THREE.DataTexture(new Uint8Array([23,52,49,255]),1,1);
 texture.colorSpace=THREE.SRGBColorSpace;texture.needsUpdate=true;
 const mat=new THREE.MeshStandardMaterial({map:texture,roughness:.74,color:texture instanceof THREE.DataTexture?0x35514a:0xffffff});
 mat.addEventListener('dispose',()=>texture.dispose());return mat;
}
function cityHorizon(group:THREE.Group,tex:ProceduralTexturePack){
 const blocks=new Parts(),glass=new Parts(),caps=new Parts();
 // Original, low-detail city blocks outside the playable boundary. Multiple
 // stepped massing patterns, parapet profiles and real segmented opaque glass
 // catch sunlight from ground cameras without introducing playable objects.
 for(let i=0;i<16;i++){
  const a=i*Math.PI/8+.16,r=65+(i%4)*8,x=Math.cos(a)*r,z=Math.sin(a)*r;
  const w=7+(i%3)*2,d=8+(i%4),h=12+(i*7%16);
  const k=i%4,tint=[0x9e9f90,0x7e8a8d,0xc6bbae,0x9b9e91][k],frame=[0xa9a79c,0x8d9a94,0xaaa18f,0xa6ac9f][k];
  // Architectural podium, mid-tower blocks and inset upper penthouse.
  const topInset=k===1?.78:k===3?.64:.84,mainHeight=h*(k===1?.77:k===3?.64:.87);
  blocks.box(x,1.4,z,w+1.7,4.8,d+.8,frame);
  blocks.box(x,(mainHeight+3.75)/2,z,w,mainHeight-3.75,d,tint);
  const offset=k===3?.42:0;
  blocks.box(x+offset,(mainHeight+h)/2,z,w*topInset,h-mainHeight,d*topInset,tint);
  caps.box(x,mainHeight,z,w+.07,.19,d+.07,frame);
  caps.box(x+offset,h-.12,z,w*topInset+.06,.24,d*topInset+.06,0x81776b);
  caps.box(x,h+.37,z,w*.43,.79,d*.39,0x757a73);
  for(let level=4.6;level<mainHeight-.6;level+=2.65){
   for(const side of [-1,1]){
    // Different patterns: glass ribbons broken by structural piers,
    // repeated vertical-reflectance windows, warm sandstone base frames.
    const shade=[0x576d73,0x58757b,0x687c80,0x51626a][(i+Math.round(level)+side+4)%4];
    const nc=k===1?3:2;
    for(let j=0;j<nc;j++){
     const u=(j-(nc-1)/2)*(w/nc),v=(j-(nc-1)/2)*(d/nc);
     glass.box(x+u,level,z+side*(d/2+.008),w/nc*.83,1.36,.016,shade);
     glass.box(x+side*(w/2+.008),level,z+v,.016,1.36,d/nc*.83,shade);
    }
    if(Math.round(level)%2===0){
     caps.box(x,level+.87,z+side*(d/2+.012),w,.065,.027,frame);
     caps.box(x+side*(w/2+.012),level+.87,z,.027,.065,d,frame);
    }
   }
  }
  const level=(mainHeight+h)/2;
  for(const side of [-1,1]){
   glass.box(x+offset,level,z+side*(d*topInset/2+.009),w*topInset*.82,1.02,.017,0x627478);
   glass.box(x+offset+side*(w*topInset/2+.009),level,z,.017,1.02,d*topInset*.82,0x627478);
  }
 }
 const root=new THREE.Group();root.name='meridian-original-city-horizon';
 // Visible ground foundation around the court so distant architecture has
 // context in the real orbit preview as well as low ground-level views.
 const foundation=new THREE.Mesh(tile(new THREE.BoxGeometry(204,.14,204),6.6),surface(tex.photo?.concrete,tex.cobble,0x8e938b,.97));
 foundation.name='meridian-distant-city-foundation';foundation.position.y=-.19;foundation.receiveShadow=true;root.add(foundation);
 // Shallow surrounding avenue markings are outside the arena, not an
 // additional playable collision surface.
 const roadMat=surface(tex.photo?.tarmac,tex.tarmac,0xabaeaa,.94);
 for(const side of [-1,1]){
  const road=new THREE.Mesh(tile(new THREE.BoxGeometry(9,.06,148),5.2),roadMat);
  road.name='meridian-surrounding-avenue';road.position.set(49*side,-.112,0);road.receiveShadow=true;root.add(road);
 }
 root.add(blocks.build('distant-stepped-limestone-city',new THREE.MeshStandardMaterial({roughness:.91})),glass.build('distant-segmented-window-bands',new THREE.MeshStandardMaterial({roughness:.53,metalness:.16})),caps.build('distant-roof-and-facade-relief',new THREE.MeshStandardMaterial({roughness:.88})));group.add(root);
}

export function buildMeridianCourt(tex:ProceduralTexturePack):BuiltWorld{
 const group=new THREE.Group();group.name='meridian-fight-court';
 const obstacles:ObstacleBox[]=[],photo=tex.photo;
 ground(group,tex);
 const coastal=tex.coastalPhoto;
 const mat={
  white:surface(coastal?.whitePlaster??photo?.concrete,tex.cobble,0xeae2d0,.87),
  blue:surface(coastal?.bluePlaster??photo?.concrete,tex.cobble,0xe7ded1,.87),
  planter:surface(photo?.concrete,tex.cobble,0xc5c2b3,.93),
  service:surface(coastal?.whitePlaster??photo?.concrete,tex.cobble,0xd4d0be,.83),
  boundary:surface(coastal?.whitePlaster??photo?.concrete,tex.cobble,0xc0c3b1,.93),
  masonry:surface(photo?.concrete,tex.cobble,0xc9b79c,.85),
  soil:surface(photo?.grass,tex.grass,0x77735c,.99),
  roof:surface(photo?.tarmac,tex.tarmac,0xb7a998,.88),
  steel:createIndustrialSteel(),
 };
 mat.steel.vertexColors=false;
 const relief=new Parts(),metal=new Parts(),masonry=new Parts(),roofTrim=new Parts(),windows=new Parts();
 const archFrames=new CourtInstances(archPanel(true)),archGlass=new CourtInstances(archPanel());
 const sign=signMaterial(),planters=meridianCourtBlocks.filter(b=>b.style==='planter');
 let signCount=0;
 for(const b of meridianCourtBlocks){
  const {x,z,width:w,depth:d,height:h,style,id}=b;
  // Visible structure as a group with real modeled recesses and cornices.
  // The group itself retains the exact pre-upgrade AABB (tested per solid).
  const solid=new THREE.Group();solid.name=id;group.add(solid);
  const box=(name:string,x0:number,y:number,z0:number,width:number,height:number,depth:number,m:THREE.Material,uv=2.3)=>
   shellBox(solid,name,x0,y,z0,width,height,depth,m,uv);
  const o={id,minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,minY:0,maxY:h,mesh:solid};obstacles.push(o);
  // Facade elements use a measured inward recess, never extending beyond the
  // existing envelope. The arched panes are opaque and backed by solid wall.
  const face=(batch:Parts,axis:'x'|'z',side:number,u:number,y:number,width:number,height:number,shade:number,th=.055,inset=.04)=>{
   batch.box(axis==='x'?x+side*(w/2-inset):x+u,y,axis==='z'?z+side*(d/2-inset):z+u,
     axis==='x'?th:width,height,axis==='z'?th:width,shade);
  };
  if(style==='planter'){
   // Recessed real soil and lower mosaic rim, 4 stone corner pilasters retain
   // exact original collider's top. Curved foliage fills the bed to the same
   // height, never extends across the walking surface.
   box('meridian-planter-stone-foundation',x,.13,z,w,.26,d,mat.planter,1.2);
   const edge=.19,rim=.56,bodyH=rim-.26;
   for(const s of [-1,1]){
    box('meridian-open-planter-side',x+s*(w/2-edge/2),.26+bodyH/2,z,edge,bodyH,d,mat.planter,1.2);
    box('meridian-open-planter-side',x,.26+bodyH/2,z+s*(d/2-edge/2),w-edge*2,bodyH,edge,mat.planter,1.2);
    for(const t of [-1,1])box('meridian-planter-corner-pier',x+s*(w/2-.155),(.26+h)/2,z+t*(d/2-.155),.31,h-.26,.31,mat.masonry,1.1);
   }
   box('meridian-recessed-planted-soil',x,.29,z,w-edge*2,.14,d-edge*2,mat.soil,1.3);
   for(const axis of ['x','z'] as const)for(const s of [-1,1]){
    const span=axis==='x'?d:w;
    face(masonry,axis,s,0,.26,span-.62,.21,0x537a74,.052,-.008);
    face(relief,axis,s,0,.535,span-.62,.085,0xc6bca4,.047,-.012);
    for(let u=-span*.38;u<span*.38;u+=.42)face(metal,axis,s,u,.26,.017,.20,0x95a39a,.024,-.026);
   }
   compactMeridianShell(solid);continue;
  }
  if(style==='boundary'){
   // New alternating stone courses, framed repeating columns and coping.
   box('meridian-boundary-plaster-mass',x,(h-.25)/2,z,w-.06,h-.25,d-.06,mat.boundary);
   box('meridian-wall-stone-plinth',x,.22,z,w,.44,d,mat.masonry,1.7);
   box('meridian-wall-profiled-coping',x,h-.125,z,w,.25,d,mat.masonry,1.5);
   for(const axis of ['x','z'] as const)for(const s of [-1,1]){
    const span=axis==='x'?d:w;
    for(let j=-span/2+.78;j<span/2-.40;j+=3.2)face(relief,axis,s,j,1.68,.18,2.46,0xb8b09b,.07,.018);
    face(masonry,axis,s,0,1.33,span-.12,.085,0x978e76,.055,.026);
    face(relief,axis,s,0,2.89,span-.09,.115,0xd3cbb7,.065,.017);
   }
   compactMeridianShell(solid);continue;
  }
  const isHall=style==='facade',baseMat=isHall?(x*z>0?mat.white:mat.blue):mat.service;
  const inset=isHall?.23:.13;
  // Lower plinth spans original extent; main volume recessed for true depth.
  box('meridian-structure-stone-plinth',x,.28,z,w,.56,d,mat.masonry,1.35);
  box('meridian-recessed-photographic-wall',x,(h-.31)/2,z,w-inset*2,h-.31,d-inset*2,baseMat,2.55);
  // Roof deck and raised rails occupy the old full-height envelope; no taller
  // rooftop objects. Photographic tarmac/steel and standing-seam relief.
  const roofOff=isHall?.16:.12;
  box('meridian-photographic-roof-deck',x,h-roofOff-.065,z,w,.13,d,isHall?mat.roof:mat.steel,2.0);
  for(const s of [-1,1]){
   box('meridian-roof-parapet-coping',x+s*(w/2-.12),h-roofOff/2,z,.24,roofOff,d,mat.masonry,1.4);
   box('meridian-roof-parapet-coping',x,h-roofOff/2,z+s*(d/2-.12),w-.48,roofOff,.24,mat.masonry,1.4);
  }
  for(let u=-w/2+.46;u<w/2-.35;u+=isHall?1.3:.42)roofTrim.box(x+u,h-roofOff+.025,z,.052,.05,d-.53,isHall?0x685b51:0x87928d);
  for(const axis of ['x','z'] as const)for(const s of [-1,1]){
   const span=axis==='x'?d:w;
   // Strong shaded base courses and terracotta/bronze projecting cornices.
   face(masonry,axis,s,0,.64,span-.04,.21,0xa49d86,.14,.073);
   face(relief,axis,s,0,h-.33,span-.025,.26,0xd0bea2,.20,.105);
   face(metal,axis,s,0,h-.47,span-.045,.07,0xa06f52,.18,.102);
   if(isHall){
    face(relief,axis,s,0,3.23,span-.03,.28,0xd4c4a7,.22,.115);
    face(masonry,axis,s,0,3.07,span-.12,.075,0xa08a72,.19,.107);
    face(metal,axis,s,0,6.36,span-.075,.075,0x927759,.14,.084);
   }
   const count=isHall?Math.floor(span/3.02):Math.max(1,Math.floor(span/2.1)),step=span/(count+.35);
   for(let i=0;i<count;i++){
    const u=(i-(count-1)/2)*step;
    // Vertical pilasters now have true thickness and bevel-like layered bases.
    face(relief,axis,s,u-step*.465,h*.49,.28,h*.79,0xd6c7ad,.19,isHall?.095:.095);
    face(masonry,axis,s,u-step*.465,.82,.35,.27,0xb9ae95,.215,.111);
    if(isHall){
     for(const [base,ht] of [[.91,2.10],[3.77,2.22]] as const){
      const aw=step*.72;
      const yaw=axis==='z'?(s===1?0:Math.PI):(s===1?Math.PI/2:-Math.PI/2);
      const fx=(inset:number)=>axis==='x'?x+s*(w/2-inset):x+u;
      const fz=(inset:number)=>axis==='z'?z+s*(d/2-inset):z+u;
      const frame=[0xd7cab2,0xb39c7d,0xc7b9a0][(i+(s>0?1:0))%3];
      // Physical arch profile and recessed inner opaque glass. The dark
      // inset does not suggest a walkable or open doorway.
      archFrames.place(fx(.22),base,fz(.22),aw,ht,.145,frame,yaw);
      archGlass.place(fx(.142),base+ht*.085,fz(.142),aw*.82,ht*.835,.022,[0x405855,0x496768,0x3a545d,0x5b6d69][(i+(s>0?1:0)+(axis==='x'?1:0))%4],yaw);
      // Metal sash, inset decorative glass ribbon and weathered stone sill.
      face(metal,axis,s,u,base+(ht-.18)*.48,.055,ht*.68,0xa79b7d,.025,.095);
      face(metal,axis,s,u,base+ht*.42,aw-.31,.052,0x9b967e,.025,.095);
      face(relief,axis,s,u,base-.025,aw+.08,.12,0xc2b498,.24,.124);
      face(masonry,axis,s,u,base-.095,aw-.08,.04,0x918975,.19,.112);
     }
    }else{
     const shade=[0x446462,0x526d69,0x3c5859][i%3],pw=step*.72;
     face(metal,axis,s,u,1.38,pw,1.48,0x314345,.10,.09);
     face(windows,axis,s,u,1.38,pw-.12,1.31,shade,.032,.039);
     for(let k=0;k<7;k++)face(metal,axis,s,u,.84+k*.17,pw-.18,.045,0x546969,.055,.030);
     face(relief,axis,s,u,.62,pw+.06,.093,0xc3b99c,.18,.091);
    }
   }
  }
  // New concourse-facing enamel plaques between levels, no overlap with
  // glazing. Original canvas text, tinted headless fallback.
  if(isHall)for(const s of [z>0?-1:1]){
   const board=new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w-.8,5.65),.58),sign);
   board.position.set(x,3.53,z+s*(d/2-.025));board.rotation.y=s===1?0:Math.PI;
   board.name='original-meridian-enamel-plaque';group.add(board);signCount++;
  }
  compactMeridianShell(solid);
 }
 const details=new THREE.Group();details.name='meridian-facade-pbr-and-detail';
 details.add(
  relief.build('meridian-layered-stone-cornices',new THREE.MeshStandardMaterial({roughness:.86}),true),
  masonry.build('meridian-patina-and-base-panels',new THREE.MeshStandardMaterial({roughness:.89})),
  metal.build('meridian-bronze-window-and-louver-frames',new THREE.MeshStandardMaterial({roughness:.61,metalness:.40})),
  windows.build('meridian-service-opaque-glazing',new THREE.MeshStandardMaterial({roughness:.35,metalness:.23,envMapIntensity:.68})),
  archFrames.build('meridian-modeled-arched-window-relief',new THREE.MeshStandardMaterial({roughness:.82}),true),
  archGlass.build('meridian-arched-opaque-glazing',new THREE.MeshStandardMaterial({roughness:.26,metalness:.27,envMapIntensity:.7})),
  roofTrim.build('meridian-standing-seam-roof-relief',new THREE.MeshStandardMaterial({roughness:.69,metalness:.28}))
 );
 group.add(buildMeridianPlanterArt(planters,tex));
 const contact=buildArchitecturalContact(obstacles,()=>0);contact.name='meridian-architectural-contact';
 group.add(details,contact);cityHorizon(group,tex);
 group.userData.originalMeridianCourt=true;group.userData.enamelPlaqueCount=signCount;
 // Four clear starting positions per side support existing local 4v4 and 1v1
 // without changing those modes' match logic.
 const spawn=(side:number)=>[-6,-2,2,6].map(x=>new THREE.Vector3(x,0,side*29));
 return {group,obstacles,spawnPointsA:spawn(1),spawnPointsB:spawn(-1),lootSpots:[],vehicles:[],arenaRadius:MERIDIAN_RADIUS,safeZoneMaxRadius:MERIDIAN_RADIUS,skyColor:0x9eb5c5,fogColor:0xc4bcb2,groundHeightAt:()=>0,animatedParts:[]};
}
