// Original scene placement + runtime for a verified CC0 skinned horse.
// Decorative wildlife remains non-mountable and outside combat state. Visible
// local horses expose a separate cosmetic transport-contact proxy only.
const horseAsset87='/web-assets/quaternius-horse87-00433d6a01df850e.glb';
const horseAnchors87={
 suryagarh:[[-395,455],[-450,490],[510,625],[42,64]],
 ember_coast:[[-395,455],[42,70],[420,-420]],
 emerald_island:[[42,45],[-45,38]],
 kestrel_key:[[30,28],[-32,22],[15,-30]]
};
function horseGround87(world,x,z){
 const y=world.groundHeightAt?.(x,z)??0;
 return Number.isFinite(y)?y:null;
}
function horseClear87(obstacles,x,z,y,margin=1.5){
 return !obstacles.some(o=>o.maxY>y-.2&&(o.minY??0)<y+2.4&&x>=o.minX-margin&&x<=o.maxX+margin&&z>=o.minZ-margin&&z<=o.maxZ+margin);
}
function horseRoutes87(world,map){
 const plans=[],anchors=horseAnchors87[map]||[],limit=world.arenaRadius??88,all=world.obstacles||[];
 function route(cx,cz,r,seed){
  if(Math.hypot(cx,cz)+r+7>limit||plans.some(p=>Math.hypot(p.x-cx,p.z-cz)<r+p.radius+4))return null;
  const local=all.filter(o=>o.minX<cx+r+3&&o.maxX>cx-r-3&&o.minZ<cz+r+3&&o.maxZ>cz-r-3);
  for(let i=0;i<24;i++){
   const a=i*Math.PI/12,x=cx+Math.sin(a)*r,z=cz+Math.cos(a)*r,y=horseGround87(world,x,z);
   if(y===null||!horseClear87(local,x,z,y)||!horseFleetClear9(world,{x,y,z}))return null;
   for(const [dx,dz] of [[.8,0],[-.8,0],[0,.8],[0,-.8]]){const support=horseGround87(world,x+dx,z+dz);if(support===null||Math.abs(support-y)>.39)return null;}
  }
  return {x:cx,z:cz,radius:r,angle:(seed*.97+.8)%6.2831853,seed};
 }
 for(const [index,[x,z]] of anchors.entries()){
  let found=null;
  for(let offset=0;offset<=24&&!found;offset+=6)for(let bearing=0;bearing<8&&!found;bearing++){
   if(offset===0&&bearing>0)break;
   const a=bearing*Math.PI/4+index*.31;
   for(const r of [5.2,3.8]){found=route(x+Math.cos(a)*offset,z+Math.sin(a)*offset,r,index);if(found)break;}
  }
  if(found)plans.push(found);
 }
 return plans;
}
function horsePose87(route,world,angle){
 const x=route.x+Math.sin(angle)*route.radius,z=route.z+Math.cos(angle)*route.radius,y=horseGround87(world,x,z);
 return {x,y:y??0,z,yaw:Math.atan2(Math.cos(angle),-Math.sin(angle))};
}
function horseFleetClear9(world,point){
 return fleetClear9({type:'horse'},point,world.fleetVehicleSnapshot9??world.vehicles??[]);
}
function horseClock87(state,world,dt){
 // Bounded delta prevents teleports when a tab becomes visible again.
 const d=Math.min(.1,Math.max(0,Number(dt)||0));
 state.elapsed=(state.elapsed+d)%20;
 const t=state.elapsed,amount=t<12?Math.min(1,t/.7,(12-t)/.7):0;
 const next=state.angle+(1.18*amount*d)/state.route.radius;
 const p=horsePose87(state.route,world,next);
 const recent=(world.obstacles||[]).some(o=>(o.destructible||o.kind==='ice')&&!horseClear87([o],p.x,p.z,p.y))||!horseFleetClear9(world,p);
 if(!recent)state.angle=next;
 const mode=amount>.08&&!recent?'Walk':t>=12&&t<18?'Eating':'Idle';
 return {mode,speed:!recent?1.18*amount:0,pose:horsePose87(state.route,world,state.angle),dt:d};
}
function makeHorseWild87(world,map,enabled,screen){
 if(!enabled||!horseAnchors87[map]||!world?.group||typeof document==='undefined')return null;
 let disposed=false,loaded=false,animals=[];
 const localContacts=map!=='kestrel_key'&&Array.isArray(world.vehicles);
 if(localContacts)world.wildlifeFleet9=[];
 if(screen)screen.dataset.horseWildlife='loading';
 const pending=new v8().setMeshoptDecoder(y5).loadAsync(horseAsset87);
 pending.then(gltf=>{
  if(disposed){ck(gltf.scene);return;}
  const clips=Object.fromEntries(gltf.animations.filter(a=>['Idle','Walk','Eating'].includes(a.name)).map(a=>[a.name,a]));
  if(!clips.Idle||!clips.Walk||!clips.Eating){ck(gltf.scene);if(screen)screen.dataset.horseWildlife='invalid-clips';return;}
  const plans=horseRoutes87(world,map);
  for(const route of plans){
   const root=new G(),mesh=g8(gltf.scene);mesh.updateMatrixWorld(true);
   const box=new xl().setFromObject(mesh,true),height=box.getSize(new U()).y;
   if(!Number.isFinite(height)||height<.05)continue;
   const center=box.getCenter(new U()),scale=(2.22+route.seed%3*.035)/height;
   // Asset's native direction is +Z. Ground/centering uses measured skinned bounds.
   mesh.scale.setScalar(scale);mesh.position.set(-center.x*scale,-box.min.y*scale+.018,-center.z*scale);
   mesh.traverse(m=>{if(m.isMesh){m.geometry=m.geometry.clone();m.material=Array.isArray(m.material)?m.material.map(v=>v.clone()):m.material.clone();m.castShadow=false;m.receiveShadow=true; m.frustumCulled=true;}});
   root.name='horse87-wild-wander';root.userData.horseWildlife=true;root.add(mesh);root.visible=false;
   const mixer=new mv(mesh),actions=Object.fromEntries(Object.entries(clips).map(([key,clip])=>[key,mixer.clipAction(clip)]));
   actions.Idle.play();
   const state={route,root,mesh,mixer,actions,mode:'Idle',elapsed:route.seed*3.7,angle:route.angle};
   const pose=horsePose87(route,world,state.angle);root.position.set(pose.x,pose.y,pose.z);root.rotation.y=pose.yaw;
   state.contact={position:root.position,type:'horse',id:'wildlife-'+route.seed};world.group.add(root);animals.push(state);
  }
  ck(gltf.scene);loaded=true;if(screen)screen.dataset.horseWildlife=String(animals.length);
 }).catch(()=>{if(!disposed&&screen)screen.dataset.horseWildlife='asset-unavailable'});
 return {
  tick(dt,viewer,preset,airborne=false,software=false){
   if(!loaded||disposed)return;if(!viewer){for(const a of animals)a.root.visible=false;if(localContacts)world.wildlifeFleet9=[];if(screen)screen.dataset.horseVisible='0';return;}
   const radius=software||preset==='low'?42:preset==='medium'?65:104;
   const budget=software||preset==='low'?1:preset==='medium'?2:3;
   const nearest=airborne?[]:animals.map(a=>[a,Math.hypot(a.root.position.x-viewer.x,a.root.position.z-viewer.z)]).filter(a=>a[1]<radius&&horseFleetClear9(world,a[0].root.position)).sort((a,b)=>a[1]-b[1]).slice(0,budget).map(a=>a[0]);
   const show=new Set(nearest);
   for(const animal of animals){
    animal.root.visible=show.has(animal);if(!animal.root.visible)continue;
    const frame=horseClock87(animal,world,dt);
    if(frame.mode!==animal.mode){const next=animal.actions[frame.mode],old=animal.actions[animal.mode];next.enabled=true;next.reset().play().crossFadeFrom(old,.45,false);animal.mode=frame.mode;}
    if(animal.mode==='Walk')animal.actions.Walk.setEffectiveTimeScale(Math.max(.4,Math.min(1.1,frame.speed/1.18)));
    animal.root.position.set(frame.pose.x,frame.pose.y,frame.pose.z);animal.root.rotation.y=frame.pose.yaw;
    animal.mixer.update(frame.dt);
   }
   if(localContacts)world.wildlifeFleet9=nearest.map(a=>a.contact);
   if(screen&&screen.dataset.horseVisible!==String(nearest.length))screen.dataset.horseVisible=String(nearest.length);
  },
  dispose(){if(disposed)return;disposed=true;if(localContacts)world.wildlifeFleet9=[];for(const a of animals){a.mixer.stopAllAction();a.mixer.uncacheRoot(a.mesh);a.root.removeFromParent();ck(a.root);}animals=[];}
 };
}
