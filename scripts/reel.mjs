// Regression stills from the live Three scene. No browser, DOM or GPU required.
// An approximate Lambert lighting pass and depth shadows replace the WebGL shader pipeline.
import * as T from 'three';
import fs from 'node:fs';
import {loadTexture,frame} from './pixels.mjs';
import {CombatEngine} from '../src/game/three/CombatEngine.ts';
import {buildHumanRig,animateHumanRig} from '../src/game/three/characterBuilder.ts';
import {CHARACTERS,OUTFIT_BUNDLES,WEAPONS} from '../src/game/catalog.ts';

const atlas=loadTexture('terrain');
const mips=[atlas];
while(mips.at(-1).w>=80) {
  const src=mips.at(-1),w=(src.w/4|0)*2;
  const pixels=new Uint8Array(w*w*3);
  for(let y=0;y<w;y++)for(let x=0;x<w;x++)for(let c=0;c<3;c++){
    const j=(Math.floor(y*src.w/w)*src.w+Math.floor(x*src.w/w))*3+c;
    pixels[(y*w+x)*3+c]=(src.pixels[j]+src.pixels[j+3]+src.pixels[j+src.w*3]+src.pixels[j+src.w*3+3])/4;
  }
  mips.push({w,h:w,pixels});
}
const names=['sandstone','tarmac','grass','cobble'];
const n=Number(process.env.SS||2),W=640*n,H=360*n,S=768;
const R=new T.Vector3(),N=new T.Vector3(),sun=new T.Vector3(1,1,.875).normalize();
const gamma=Array.from({length:256},(_,v)=>(v/255)**2.2);
const tone=x=>Math.min(255,Math.pow(Math.max(0,(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14)),.42)*255);
const mirror=x=>Math.abs((x-2*Math.floor(x/2))-1);
function pass(scene,camera,shadow,lobby,light,depthMap) {
  const w=shadow?S:W,h=shadow?S:H;
  const zbuf=new Float32Array(w*h).fill(Infinity);
  const rgb=shadow?null:new Uint8Array(w*h*3);
  camera.updateMatrixWorld();scene.updateMatrixWorld(true);
  const vp=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const frustum=new T.Frustum().setFromProjectionMatrix(vp);
  const inverse=vp.clone().invert().elements;
  const sunVp=light.projectionMatrix.clone().multiply(light.matrixWorldInverse).elements;
  const back=lobby&&!shadow?loadTexture('oasis'):null;
  if(!shadow)for(let i=0;i<w*h;i++){
    const x=i%w,y=i/w|0;
    if(back){
      const j=3*(Math.floor(x/w*back.w)+Math.floor(y/h*back.h)*back.w);
      for(let c=0;c<3;c++)rgb[i*3+c]=back.pixels[j+c];
    }else{
      const f=Math.exp(-Math.max(0,.55-y/h)*3.6);
      rgb[i*3]=43+f*162;rgb[i*3+1]=109+f*113;rgb[i*3+2]=162+f*68;
    }
  }
  const world=new T.Matrix4(),instance=new T.Matrix4(),normal=new T.Matrix3();
  const color=new T.Color(),shade=new T.Color(),pos=new T.Vector3(),sphere=new T.Sphere();
  const projected=new T.Vector4();
  let vert=new Float64Array(0);
  const stride=11;
  function render(mesh,mat,matrix,tint) {
    const geo=mesh.geometry,attrs=geo.attributes,points=attrs.position,uv=attrs.uv,col=attrs.color;
    if(!points||!mat?.visible||mat.opacity<.3||mat.map?.name==='contactShadow')return;
    if(!(mesh instanceof T.SkinnedMesh)){
      if(!geo.boundingSphere)geo.computeBoundingSphere();
      sphere.copy(geo.boundingSphere).applyMatrix4(matrix);
      if(!frustum.intersectsSphere(sphere))return;
    }
    if(vert.length<(points.count+3)*stride)vert=new Float64Array((points.count+3)*stride);
    if(!shadow)normal.getNormalMatrix(matrix);
    const tile=names.indexOf(mat.map?.name);
    shade.copy(mat.color??new T.Color(0xffffff)).multiply(tint);
    for(let i=0;i<points.count;i++){
      const k=stride*i;
      if(mesh.isSkinnedMesh) mesh.getVertexPosition(i,pos);else pos.fromBufferAttribute(points,i);
      pos.applyMatrix4(matrix);
      projected.set(pos.x,pos.y,pos.z,1).applyMatrix4(vp);
      const v=1/projected.w;
      vert[k]=(1+projected.x*v)*w*.5;
      vert[k+1]=(1-projected.y*v)*h*.5;
      vert[k+2]=projected.z*v;
      if(shadow)continue;
      vert[k+3]=v;
      if(attrs.normal)N.fromBufferAttribute(attrs.normal,i).applyNormalMatrix(normal);
      else N.set(0,1,0);
      vert[k+4]=N.dot(sun);
      vert[k+5]=N.y;
      vert[k+6]=shade.r*(col?col.getX(i):1);
      vert[k+7]=shade.g*(col?col.getY(i):1);
      vert[k+8]=shade.b*(col?col.getZ(i):1);
      if(uv){vert[k+9]=uv.getX(i)*v;vert[k+10]=uv.getY(i)*v;}
    }
    const idx=geo.index?.array, count=idx?.length??points.count;
    for(let i=0;i<count;i+=3){
      const a=(idx?idx[i]:i)*stride,b=(idx?idx[i+1]:i+1)*stride,c=(idx?idx[i+2]:i+2)*stride;
      if(!shadow && (vert[a+3]<=0 || vert[b+3]<=0 || vert[c+3]<=0 || Math.min(vert[a+2],vert[b+2],vert[c+2])< -1)){
        const poly=[];
        let slot=points.count*stride;
        for(const [j,k] of [[a,b],[b,c],[c,a]]){
          const wa=1/vert[j+3],wb=1/vert[k+3],near=camera.near+.002;
          if(wa>=near)poly.push(j);
          if((wa>=near)===(wb>=near))continue;
          const alpha=(near-wa)/(wb-wa);
          for(let d=0;d<stride;d++){
            const p=vert[j+d],q=vert[k+d];
            vert[slot+d]=(d<3||d>=9)?((1-alpha)*p*wa+alpha*q*wb)/near:p+(q-p)*alpha;
          }
          vert[slot+3]=1/near;
          poly.push(slot);
          slot+=stride;
        }
        for(let j=2;j<poly.length;j++)triangle(poly[0],poly[j-1],poly[j]);
      }else triangle(a,b,c);
    }
    function triangle(a,b,c){
      const ax=vert[a],ay=vert[a+1],bx=vert[b],by=vert[b+1],cx=vert[c],cy=vert[c+1];
      const da=vert[a+2],db=vert[b+2],dc=vert[c+2];
      if(Math.min(da,db,dc)>1||Math.max(da,db,dc)<-1)return;
      const left=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),right=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)));
      const top=Math.max(0,Math.ceil(Math.min(ay,by,cy))),bottom=Math.min(h-1,Math.floor(Math.max(ay,by,cy)));
      if(left>right||top>bottom)return;
      const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
      if(Math.abs(det)<1e-8)return;
      const f=1/det;
      for(let y=top;y<=bottom;y++){
        for(let x=left;x<=right;x++){
          const u=((by-cy)*(x-cx)+(cx-bx)*(y-cy))*f;
          if(u<0)continue;
          const v=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))*f;
          if(v<0||v+u>1)continue;
          const t=1-u-v;
          const d=da*u+db*v+dc*t,k=x+w*y;
          if(d>1||d< -1||d>=zbuf[k])continue;
          zbuf[k]=d;
          if(shadow)continue;
          const z=1/(u*vert[a+3]+v*vert[b+3]+t*vert[c+3]);
          let r=u*vert[a+6]+v*vert[b+6]+t*vert[c+6];
          let g=u*vert[a+7]+v*vert[b+7]+t*vert[c+7];
          let blue=u*vert[a+8]+v*vert[b+8]+t*vert[c+8];
          if(tile>=0&&uv){
            const atlas=mips[Math.min(mips.length-1,Math.max(0,Math.floor(Math.log2(z*80/h))))];
            const s=(1-mirror((u*vert[a+9]+v*vert[b+9]+t*vert[c+9])*z))*(atlas.w/2-6)+3;
            const j=mirror((u*vert[a+10]+v*vert[b+10]+t*vert[c+10])*z)*(atlas.h/2-6)+3;
            const o=((Math.floor(j)+(tile>>1)*atlas.h/2)*atlas.w+Math.floor(s)+(tile%2)*atlas.w/2)*3;
            r*=gamma[atlas.pixels[o]];g*=gamma[atlas.pixels[o+1]];blue*=gamma[atlas.pixels[o+2]];
          }
          const nd=vert[a+4]*u+vert[b+4]*v+vert[c+4]*t;
          const ny=vert[a+5]*u+vert[b+5]*v+vert[c+5]*t;
          const xx=2*x/w-1,yy=1-2*y/h;
          const wx=(inverse[0]*xx+inverse[4]*yy+inverse[8]*d+inverse[12])*z;
          const wy=(inverse[1]*xx+inverse[5]*yy+inverse[9]*d+inverse[13])*z;
          const wz=(inverse[2]*xx+inverse[6]*yy+inverse[10]*d+inverse[14])*z;
          const m=sunVp;
          const lx=Math.round((m[0]*wx+m[4]*wy+m[8]*wz+m[12]+1)*.5*S);
          const ly=Math.round((1-(m[1]*wx+m[5]*wy+m[9]*wz+m[13]))*.5*S);
          const lz=m[2]*wx+m[6]*wy+m[10]*wz+m[14];
          let direct=Math.max(nd,0);
          if(direct && lx>0&&ly>0&&lx<S-1&&ly<S-1) {
            let samples=0;
            for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)if(depthMap[lx+i+(ly+j)*S]<lz-.0002)samples++;
            direct*=1-samples/9;
          }
          const sky=(lobby?.65:.4)+.18*ny;
          const lightR=sky*.9+direct*1.2,lightG=sky+direct,lightB=sky*1.24+direct*.75;
          const fog=1-Math.exp(-Math.pow(z*(camera.far>800?.00155:.009),2));
          const em=mat.emissive, strength=mat.emissiveIntensity??1;
          rgb[k*3]=tone(r*lightR+(em?em.r*strength:0))*(1-fog)+fog*205;
          rgb[k*3+1]=tone(g*lightG+(em?em.g*strength:0))*(1-fog)+fog*222;
          rgb[k*3+2]=tone(blue*lightB+(em?em.b*strength:0))*(1-fog)+fog*232;
        }
      }
    }
  }
  scene.traverseVisible(o=>{
    if(!o.isMesh||o.isShaderMaterial||o.material?.isShaderMaterial)return;
    const mat=Array.isArray(o.material)?o.material[0]:o.material;
    if(o.isInstancedMesh){
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,instance);
        color.set(0xffffff);
        if(o.instanceColor)o.getColorAt(i,color);
        render(o,mat,world.multiplyMatrices(o.matrixWorld,instance),color);
      }
    }else render(o,mat,o.matrixWorld,color.set(0xffffff));
  });
  return shadow?zbuf:rgb;
}
function output(name,{scene,camera},lobby=false,extent=37){
  const light=new T.OrthographicCamera(-extent,extent,extent,-extent,.01,410);
  const target=camera.getWorldDirection(new T.Vector3()).multiplyScalar(lobby?3:9).add(camera.position);
  light.position.copy(target).addScaledVector(sun,210);light.lookAt(target);
  const shadows=pass(scene,light,true,lobby,light,null);
  const pixels=pass(scene,camera,false,lobby,light,shadows);
  const dest=new Uint8Array(640*360*3);
  for(let y=0;y<360;y++)for(let x=0;x<640;x++)for(let c=0;c<3;c++){
    let val=0;
    for(let j=0;j<n;j++)for(let i=0;i<n;i++)val+=pixels[((y*n+j)*W+x*n+i)*3+c];
    dest[(y*640+x)*3+c]=val/(n*n);
  }
  frame('.qa/reel/'+name+'.png',640,360,dest);
  if(+name%10===0)console.log(name);
}
fs.mkdirSync('release',{recursive:true});
let seed=124869;
Math.random=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,16/9,.1,220);
  const rig=buildHumanRig(CHARACTERS[0],OUTFIT_BUNDLES.find(o=>o.id==='golden_oni'),WEAPONS.find(w=>w.id==='m4a1_draco'),1,{detailed:true});
  rig.root.rotation.y=-.24;
  scene.add(rig.root);
  for(let i=0;i<24;i++){
  rig.root.rotation.y=-.95+.056*i;
  animateHumanRig(rig,{time:i/12,moveSpeed:0,isAiming:false,isJumping:false,isCrouching:false,isKnocked:false,fireKick:0});
  camera.position.set(-.3+.01*i,1.23,3.42-.045*i);
  camera.lookAt(-.3+.01*i,1.06+i*.007,0);
  output(i,{scene,camera},true,2);}
}
function game(mapId,mode){
  return new CombatEngine(null,{mode,mapId,playerName:'Preview',characterId:'phantom',outfitId:'golden_oni',primaryWeaponId:'m4a1_draco',evoLevel:1,graphicsPreset:'high',sensitivity:1,sfxVolume:0,onHudUpdate(){},onMatchFinished(){}});
}

const drop=game('ember_coast','br_ranked');
drop.advanceSimulation(869);drop.triggerJump();drop.setTouchLook(-26,40);
drop.advanceSimulation(100);
for(let i=24;i<44;i++){
  drop.setTouchLook(-8,3);
  if(i===37)drop.deployParachute();
  output(i,drop.advanceSimulation(8),false,85);
}
drop.dispose();
const ground=game('ember_coast','training');
ground.setTouchMove(0,-1);
ground.setTouchLook(-92,20);
ground.advanceSimulation(62);
for(let i=44;i<72;i++){
  if(i===52)ground.triggerJump();
  ground.setTouchLook(3,0);
  output(i,ground.advanceSimulation(5));
}
ground.dispose();
