// Original Apex decorative world simulation. Rapier only owns these small props:
// no player, vehicle, combat, damage, authored cover or server state is modified.
const DECOR_STEP=1/60;
const DECOR_SHAPES=Object.freeze([
 Object.freeze({kind:"crate",hx:.29,hy:.22,hz:.25,density:2.4}),
 Object.freeze({kind:"canister",hx:.17,hy:.245,hz:.17,density:1.8})
]);
class DecorPhysicsCore {
 constructor(R,cap=16) {
  this.R=R;this.cap=Math.max(1,Math.min(24,cap|0));this.world=new R.World({x:0,y:-9.81,z:0});
  this.world.timestep=DECOR_STEP;this.slots=[];this.accum=0;this.contacts=0;this.closed=false;
 }
 put(i,x,y,z,kind=0) {
  if(this.closed||i<0||i>=this.cap||!Number.isInteger(i)||![x,y,z].every(Number.isFinite)) return null;
  const R=this.R;const shape=DECOR_SHAPES[kind%2]||DECOR_SHAPES[0];const old=this.slots[i];
  if(old){this.world.removeRigidBody(old.body);this.world.removeCollider(old.floor,true)}
  // Approximate a small, level patch of the actual rendered floor. Keep this
  // collider exclusively inside the isolated decorative Rapier world.
  const floor=this.world.createCollider(R.ColliderDesc.cuboid(3.1,.12,3.1).setTranslation(x,y-.12,z).setFriction(.66));
  const body=this.world.createRigidBody(R.RigidBodyDesc.dynamic()
   .setTranslation(x,y+shape.hy+.012,z).setLinearDamping(.65).setAngularDamping(.92).setCanSleep(true));
  const desc=shape.kind==="crate"?R.ColliderDesc.cuboid(shape.hx,shape.hy,shape.hz):R.ColliderDesc.cylinder(shape.hy,shape.hx);
  this.world.createCollider(desc.setDensity(shape.density).setFriction(.48).setRestitution(.13),body);
  body.sleep();
  const slot={body,floor,shape,x,y,z,kind:kind%2,cooldown:0};this.slots[i]=slot;return slot;
 }
 kickNear(actor,speed=0) {
  if(this.closed||!actor||![actor.x,actor.y,actor.z,speed].every(Number.isFinite)||speed<.16)return 0;
  let hits=0;
  for(const slot of this.slots){
   if(!slot||slot.cooldown>0)continue;
   const p=slot.body.translation(),dx=p.x-actor.x,dz=p.z-actor.z,d=Math.hypot(dx,dz);
   // Only a near-ground moving actor can nudge a prop. Aerial transitions
   // or idle proximity never impart impulses.
   if(d>.74||Math.abs(p.y-actor.y)>.7)continue;
   const norm=Math.max(d,.08),mass=slot.body.mass(),ix=d>.025?dx/norm:1,iz=d>.025?dz/norm:0;
   const impulse=mass*Math.min(3.2,1.15+speed*.39);
   slot.body.applyImpulse({x:ix*impulse,y:.19*mass,z:iz*impulse},true);
   slot.body.applyTorqueImpulse({x:iz*.13*mass,y:.025*mass,z:-ix*.13*mass},true);
   slot.cooldown=.7;hits++;this.contacts++;
  }
  return hits;
 }
 advance(delta) {
  if(this.closed||!Number.isFinite(delta)||delta<=0)return 0;
  this.accum=Math.min(this.accum+delta,DECOR_STEP*4);
  let steps=0;
  while(this.accum+1e-9>=DECOR_STEP&&steps<4){
   this.world.step();
   for(const slot of this.slots)if(slot)slot.cooldown=Math.max(0,slot.cooldown-DECOR_STEP);
   this.accum=Math.max(0,this.accum-DECOR_STEP);steps++;
  }
  return steps;
 }
 close() {
  if(this.closed)return;
  this.closed=true;this.world.free();this.slots.length=0;this.accum=0;
 }
}
let apexDecorRapierPromise=null;
// The compatibility package includes WASM. The build's existing asset pass
// turns this URL into an embedded data URL in the offline app.
function loadDecorRapier(){
 if(!apexDecorRapierPromise)apexDecorRapierPromise=import("/web-assets/apex-rapier-v021.mjs").then(async R=>{await R.init();return R}).catch(e=>{apexDecorRapierPromise=null;throw e});
 return apexDecorRapierPromise;
}
function decorSurface(kind) {
 const canvas=document.createElement("canvas");canvas.width=256;canvas.height=256;
 const c=canvas.getContext("2d");let seed=kind?7145:407;
 const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 c.fillStyle=kind?"#5a655d":"#806a4a";c.fillRect(0,0,256,256);
 for(let j=0;j<3200;j++){c.fillStyle=kind?(j%2?"#15232014":"#b6bdb316"):(j%2?"#251c151d":"#d4b58d19");let x=rnd()*256,y=rnd()*256;c.fillRect(x,y,kind?1+rnd()*3:6+rnd()*36,1+rnd()*3)}
 if(!kind){
  for(let j=0;j<5;j++){c.fillStyle="#30251a80";c.fillRect(0,j*52,256,2);c.fillStyle="#d6b68b60";c.fillRect(0,j*52+3,256,1)}
  for(const x of [8,219]) {c.fillStyle="#55472d";c.fillRect(x,0,29,256);c.fillStyle="#b0996f";c.fillRect(x+1,0,1,256);c.fillStyle="#353b39";for(const y of [16,239]){c.beginPath();c.arc(x+14,y,3.5,0,Math.PI*2);c.fill()}}
  c.save();c.translate(133,135);c.rotate(-.03);c.fillStyle="#292929ad";c.font="bold 28px sans-serif";c.textAlign="center";c.fillText("A8",0,0);c.font="12px sans-serif";c.fillText("SERVICE",0,19);c.restore();
 } else {
  for(const y of [8,28,224,244]){c.fillStyle="#27342b";c.fillRect(0,y,256,5);c.fillStyle="#c0c0a25c";c.fillRect(0,y+1,256,1)}
  c.fillStyle="#b5a164";c.fillRect(0,122,256,22);c.fillStyle="#534d3c";c.font="bold 11px sans-serif";c.fillText("UTILITY / A8",9,137);c.fillText("UTILITY / A8",140,137);
  for(let j=0;j<40;j++){c.fillStyle="#272b2570";c.fillRect(rnd()*256,rnd()*256,1+rnd()*6,1+rnd()*10)}
 }
 const tex=new am(canvas);tex.colorSpace="srgb";tex.anisotropy=2;return tex;
}
class ApexDecorPhysics {
 constructor(game) {
  this.game=game;this.closed=false;this.cap=game.isSoftwareGl?0:game.config.graphicsPreset==="low"?6:game.config.graphicsPreset==="medium"?10:16;
  this.seed=27011;this.probeTime=0;this.last=null;this.items=[];
  const dataset=game.renderer.domElement.dataset;dataset.decorPhysics="loading";dataset.decorContacts="0";dataset.decorObjects="0";
  if(this.cap===0){dataset.decorPhysics="disabled-software";return}
  loadDecorRapier().then(R=>{
   if(this.closed)return;
   this.core=new DecorPhysicsCore(R,this.cap);this.createMeshes();dataset.decorPhysics="rapier";
  }).catch(()=>{if(!this.closed){dataset.decorPhysics="fallback";this.close(false)}});
 }
 rand(){return ((this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0)/4294967296)}
 createMeshes() {
  this.pose=new wc();
  const n=Math.ceil(this.cap/2);
  for(let kind=0;kind<2;kind++){
   const shape=DECOR_SHAPES[kind],tex=decorSurface(kind);
   const geometry=kind?new um(shape.hx,shape.hx*.99,shape.hy*2,12):new Y(shape.hx*2,shape.hy*2,shape.hz*2);
   const material=new X({map:tex,roughness:kind?.64:.91,metalness:kind?.5:.02});
   const mesh=new rp(geometry,material,n);mesh.name=kind?"A8 loose utility canisters":"A8 loose packing crates";mesh.count=n;
   mesh.castShadow=false;mesh.receiveShadow=true;mesh.frustumCulled=false;
   this.pose.scale.set(0,0,0);this.pose.updateMatrix();for(let j=0;j<n;j++)mesh.setMatrixAt(j,this.pose.matrix);
   this.items.push({mesh,tex,material,geometry});this.game.scene.add(mesh);
  }
 }
 candidate(p,index,first){
  const w=this.game.world;
  const r=Math.max(0,(w.arenaRadius||w.safeZoneMaxRadius||39)-1.8),maxAttempts=25;
  for(let j=0;j<maxAttempts;j++){
   const a=this.rand()*Math.PI*2,d=(first?1.25:9)+this.rand()*(first?11:7),x=p.x+Math.cos(a)*d,z=p.z+Math.sin(a)*d;
   if(Math.hypot(x,z)>r||Math.abs(x)>r||Math.abs(z)>r)continue;
   let y=w.groundHeightAt(x,z);if(!Number.isFinite(y)||Math.abs(y-p.y)>1.1)continue;
   if([[-1,0],[1,0],[0,-1],[0,1]].some(([dx,dz])=>Math.abs(w.groundHeightAt(x+dx,z+dz)-y)>.23))continue;
   if(w.obstacles.some(o=>x>o.minX-1.3&&x<o.maxX+1.3&&z>o.minZ-1.3&&z<o.maxZ+1.3))continue;
   if(this.core.slots.some((slot,i)=>slot&&i!==index&&Math.hypot(slot.x-x,slot.z-z)<1.7))continue;
   return [x,y,z];
  }
  return null;
 }
 step(dt) {
  if(this.closed||!this.core)return;
  try{this.update(dt)}catch{this.game.renderer.domElement.dataset.decorPhysics="fallback";this.close(false)}
 }
 update(dt){
  const g=this.game,p=g.player?.position;if(!p||![p.x,p.y,p.z].every(Number.isFinite))return;
  const ground=g.world.groundHeightAt(p.x,p.z),grounded=Math.abs(p.y-ground)<.8&&!g.player.vehicleId;
  const prior=this.last;
  const speed=prior?Math.min(10,Math.hypot(p.x-prior.x,p.z-prior.z)/Math.max(dt,.001)):0;
  this.last={x:p.x,z:p.z};
  this.probeTime-=dt;
  if(grounded&&this.probeTime<=0){
   this.probeTime=.8;
   let spawned=0;
   for(let i=0;i<this.cap;i++){
    const slot=this.core.slots[i],pos=slot?.body.translation();
    if(!slot||Math.hypot(pos.x-p.x,pos.z-p.z)>29||pos.y<slot.y-1.5){
     const next=this.candidate(p,i,!this.placedOnce);
     if(next){this.core.put(i,...next,i%2);spawned++}
     // Late placements are staggered. Initial placement establishes a
     // populated scene immediately, once the player is on the ground.
     if(this.placedOnce&&spawned>=2)break;
    }
   }
   this.placedOnce=true;
  }
  if(grounded&&g.phase==="active")this.core.kickNear(p,speed);
  this.core.advance(dt);
  for(let i=0;i<this.cap;i++){
   const slot=this.core.slots[i],mesh=this.items[i%2].mesh;
   if(slot){
    const pos=slot.body.translation(),q=slot.body.rotation();
    this.pose.position.set(pos.x,pos.y,pos.z);this.pose.quaternion.set(q.x,q.y,q.z,q.w);
    this.pose.scale.setScalar(pos.y<slot.y-.6?0:1);
   }else{this.pose.position.set(0,0,0);this.pose.scale.set(0,0,0)}
   this.pose.updateMatrix();mesh.setMatrixAt(Math.floor(i/2),this.pose.matrix);
  }
  for(const item of this.items)item.mesh.instanceMatrix.needsUpdate=true;
  const data=g.renderer.domElement.dataset;data.decorObjects=String(this.core.slots.filter(Boolean).length);data.decorContacts=String(this.core.contacts);
 }
 close(mark=true){
  if(this.closed)return;this.closed=true;this.core?.close();
  for(const {mesh,tex,material,geometry} of this.items){this.game.scene.remove(mesh);mesh.dispose?.();geometry.dispose();material.dispose();tex.dispose()}
  this.items.length=0;
  if(mark)this.game.renderer.domElement.dataset.decorPhysics="closed";
 }
}
