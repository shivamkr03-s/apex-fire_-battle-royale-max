import {setupOutdoorEnvironment,createOutdoorLights} from '../three/outdoorLighting';
import {TouchOwner,calibratedJoystick,calibratedTouchLook} from '../touchInput';
import {detachFieldOperator} from '../three/fieldOperator';
import * as T from 'three';
import {buildCombatWorld} from '../three/worldBuilder';
import {createConfiguredRenderer,releaseConfiguredRenderer,createTexturePack} from '../three/materials';
import {buildHumanRig,animateHumanRig,attachWeaponToRig,type HumanRig} from '../three/characterBuilder';
import {disposeTree} from '../animation/skin';
import {CHARACTERS, OUTFIT_BUNDLES} from '../catalog';
import {addSky} from '../three/landscape';
import {idleInput,loadout,mapId,move,tick,type Commands,type Snapshot,type Unit} from './arena';
import {intercept} from '../physics/space';
import {soundEngine} from '../audio';
import type {SettingsState} from '../types';

export function startArena(el:HTMLElement, initial:Snapshot, id:string, settings:SettingsState, send:(input:Commands)=>void) {
  const {renderer,isSoftwareGl}=createConfiguredRenderer(el,settings.graphicsPreset,settings.resolutionScale);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(settings.fieldOfView??64,el.clientWidth/el.clientHeight,.1,400);
  const tex=createTexturePack(renderer);
  const world=buildCombatWorld(mapId,tex);
  scene.add(world.group);
  const sky=addSky(scene,mapId),env=setupOutdoorEnvironment(scene,mapId,settings.graphicsPreset,isSoftwareGl);
  createOutdoorLights(scene,mapId);
  const rigs=new Map<string,HumanRig>();
  for(const p of initial.players) {
    const rig=buildHumanRig(CHARACTERS.find(c=>c.id===p.hero)??CHARACTERS[p.team==='Amber'?0:3],OUTFIT_BUNDLES.find(o=>o.id===p.outfit)??OUTFIT_BUNDLES[p.team==='Amber'?0:4],loadout[p.slot],1,{detailed:false,contactShadowTex:tex.contactShadow});
    rig.root.position.set(p.x,p.y,p.z);
    rigs.set(p.id,rig);scene.add(rig.root);
  }
  const local=(s:Snapshot)=>s.players.find(p=>p.id===id)!;
  let state=initial;
  let player:Unit={...local(state)};
  const control=idleInput(player.yaw);
  const keys=new Set<string>();
  let pending:Commands[]=[];
  let connectionActive=true;
  const movementOwner=new TouchOwner(),lookOwner=new TouchOwner();
  const fingers=new Map<number,{x:number;y:number;move:boolean}>();
  const events=new AbortController(), opts={signal:events.signal};
  function reset(){
    keys.clear();fingers.clear();movementOwner.reset();lookOwner.reset();
    Object.assign(control,{fire:false,aim:false,forward:0,side:0,sprint:false,jump:false,heal:false,reload:false});
  }
  function look(x:number,y:number){
    if(!Number.isFinite(x)||!Number.isFinite(y))return;
    control.yaw-=x*.0027*settings.sensitivity;
    control.pitch=T.MathUtils.clamp(control.pitch-y*.0027*settings.sensitivity,-.83,.83);
  }
  window.addEventListener('blur',reset,opts);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)reset();},opts);
  window.addEventListener('keydown',e=>{
    const code=settings.bindings?.[e.code]??e.code;
    keys.add(code);
    if(code==='Digit1'||code==='Digit2')control.slot=Number(code.slice(-1))-1;
    if(code==='KeyR')control.reload=true;
    if(code==='Space'&&!e.repeat)control.jump=true;
    if(code==='Digit4')control.heal=true;
    if(code==='KeyC'&&!e.repeat)control.crouch=!control.crouch;
  },opts);
  window.addEventListener('keyup',e=>keys.delete(settings.bindings?.[e.code]??e.code),opts);
  const canvas=renderer.domElement;
  canvas.addEventListener('contextmenu',e=>e.preventDefault(),opts);
  canvas.addEventListener('pointerdown',e=>{
    if(!connectionActive)return;
    if(e.pointerType!=='mouse'){
      const rect=canvas.getBoundingClientRect(),moveSide=e.clientX<rect.left+rect.width*.45,owner=moveSide?movementOwner:lookOwner;
      if(!owner.begin(e.pointerId))return;
      fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,move:moveSide});
      try{canvas.setPointerCapture(e.pointerId);}catch{}return;
    }
    if(!document.pointerLockElement)canvas.requestPointerLock?.()?.catch(()=>{});
    if(e.button===0)control.fire=true;
    if(e.button===2)control.aim=true;
  },opts);
  function end(e:PointerEvent){
    const finger=fingers.get(e.pointerId);if(finger?.move&&movementOwner.end(e.pointerId)){control.forward=0;control.side=0;}
    else if(finger&&!finger.move)lookOwner.end(e.pointerId);
    fingers.delete(e.pointerId);
    if(e.pointerType==='mouse'){
      if(e.button===0)control.fire=false;
      if(e.button===2)control.aim=false;
    }
  }
  window.addEventListener('pointerup',end,opts);
  window.addEventListener('pointercancel',end,opts);
  canvas.addEventListener('lostpointercapture',end,opts);
  window.addEventListener('pointermove',e=>{
    if(!connectionActive)return;
    const f=fingers.get(e.pointerId);
    if(f){
      if(f.move){
        const v=calibratedJoystick(f.x-e.clientX,f.y-e.clientY,Math.max(32,Math.min(55,canvas.clientWidth*.07)),settings);control.forward=v.y;control.side=v.x;
      }else{const adjusted=calibratedTouchLook((e.clientX-f.x)*2,(e.clientY-f.y)*2,settings);look(adjusted.dx,adjusted.dy);f.x=e.clientX;f.y=e.clientY;}
    } else if(e.pointerType==='mouse' && (document.pointerLockElement===canvas || control.fire || control.aim))look(e.movementX,e.movementY);
  },opts);
  window.addEventListener('resize',()=>{
    camera.aspect=el.clientWidth/el.clientHeight;camera.updateProjectionMatrix();
    renderer.setSize(el.clientWidth,el.clientHeight);
  },opts);
  let seq=player.seq;
  const timer=window.setInterval(()=>{
    if(!connectionActive)return;
    const c={...control, seq:++seq, sprint:keys.has('ShiftLeft') || control.forward>.93,
      forward: T.MathUtils.clamp(control.forward+Number(keys.has('KeyW'))-Number(keys.has('KeyS')),-1,1),
      side: T.MathUtils.clamp(control.side+Number(keys.has('KeyA'))-Number(keys.has('KeyD')),-1,1)};
    send(c);
    if(player.hp>0 && !state.countdown){
      pending.push(c);
      if(pending.length>10)pending.shift();
      move(player,c,world.obstacles);
    }
    control.heal=control.jump=control.reload=false;
  },tick*1000);
  let previous=performance.now(),raf=0;
  function frame(now:number){
    const dt=Math.min(.1,(now-previous)/1000);
    previous=now;sky.value=now*.001;
    for(const other of state.players){
      const me=other.id===id;
      const p=me?player:other;
      const rig=rigs.get(p.id)!;
      rig.root.visible=p.hp>0;
      const delta=new T.Vector3(p.x,p.y,p.z).sub(rig.root.position);
      const speed=Math.min(1.3,delta.length()*2.7);
      rig.root.position.addScaledVector(delta,1-Math.exp(-dt*19));
      rig.root.rotation.y=me?control.yaw:p.yaw;
      animateHumanRig(rig,{time:now/1000,moveSpeed:speed,isAiming:p.aim,isJumping:p.y>.01,isKnocked:false,
        pitch:me?control.pitch:p.pitch,isCrouching:p.crouch,reload:p.reload/loadout[p.slot].reloadTime,heal:p.healing/2.8,fireKick:Math.max(0,1-(now-(rig.root.userData.lastShot??-1000))/145)});
    }
    const pos=rigs.get(id)!.root.position.clone();pos.y+=player.crouch?1.12:1.5;
    const forward=new T.Vector3(Math.sin(control.yaw),Math.tan(control.pitch),Math.cos(control.yaw));
    const end=pos.clone().addScaledVector(forward,control.aim?-2:-3.5);
    end.x-=Math.cos(control.yaw)*.57;end.z+=Math.sin(control.yaw)*.57;end.y+=.42;
    camera.position.lerpVectors(pos,end,intercept(pos,end,world.obstacles,.17));
    camera.position.y=Math.max(.24,camera.position.y);
    camera.fov=T.MathUtils.damp(camera.fov,control.aim?36:settings.fieldOfView??64,14,dt);
    camera.updateProjectionMatrix();camera.lookAt(pos.addScaledVector(forward,23));
    renderer.render(scene,camera);
    raf=requestAnimationFrame(frame);
  }
  raf=requestAnimationFrame(frame);
  return {
    control,
    receive(s:Snapshot){
      for(const p of s.players){
        const old=state.players.find(n=>n.id===p.id);
        const rig=rigs.get(p.id)!;
        if(old?.slot!==p.slot)attachWeaponToRig(rig,loadout[p.slot],1);
        if(old && p.shots>old.shots){
          rig.root.userData.lastShot=performance.now();
          soundEngine.playGunshot(loadout[p.slot].category,Math.hypot(p.x-player.x,p.z-player.z));
        }
        if(p.id===id && old && p.damage>old.damage)soundEngine.playHitmarker(false);
      }
      player={...local(s)};
      if(state.round!==s.round){
        pending=[];control.yaw=player.yaw;control.pitch=0;control.slot=0;reset();
      }
      state=s;
      pending=pending.filter(c=>c.seq>player.seq);
      if(player.hp && !s.countdown)for(const c of pending)move(player,c,world.obstacles);
    },
    setConnectionActive(active:boolean){
      if(connectionActive===active)return;connectionActive=active;reset();pending=[];player={...local(state)};
    },
    dispose(){
      clearInterval(timer);cancelAnimationFrame(raf);events.abort();
      if(document.pointerLockElement===canvas)document.exitPointerLock();
      for(const rig of rigs.values())detachFieldOperator(rig);
      disposeTree(scene);env.dispose();tex.dispose();releaseConfiguredRenderer(renderer);
    },
  };
}