import * as THREE from 'three';
import {buildAtriumContact} from './architecturalContact';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {GraphicsPreset} from '../catalog';
import type {ProceduralTexturePack} from './materials';

/** The visual reference is a quality target, not an image or a copied design.
 * Original volumetric Meridian Atrium: layered machined stone arch, city beyond,
 * actual floor/contact shadows and a restrained, metal-edged exhibition platform. */
export function useCinematicLobbyStage(preset:GraphicsPreset,software:boolean){
  return preset!=='low'&&!software;
}
// The first V4 device image showed diffuse foreground fill and washed-out
// distant architecture. Keep one warm key and cool rear rim, reduce the
// front-fill/hemisphere contribution, and retain the exact same light count.
export const ATRIUM_LIGHT={hemi:.58,key:2.65,rim:1.4,fill:.48,environment:.48,fog:0x6b8192,fogDensity:.026} as const;
export const ATRIUM_ARCH={x:0,y:1.38,z:-5.4,inner:1.94,outer:2.49};
const toRad=Math.PI/180;

/** Consolidate each material into one draw batch. Photo surfaces use world-scale
 * UVs; merged independent parts retain their vertex colour and bevel normals. */
class Batch {
  private readonly pieces:THREE.BufferGeometry[]=[];
  constructor(readonly metres=1){}
  add(g:THREE.BufferGeometry,color:number|string){
    if(g.index){const old=g;g=g.toNonIndexed();old.dispose();}
    const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;
    const c=new THREE.Color(color), colors=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const ax=Math.abs(n.getX(i)),ay=Math.abs(n.getY(i)),az=Math.abs(n.getZ(i));
      if(ay>ax&&ay>az)uv.setXY(i,x/this.metres,z/this.metres);
      else if(ax>az)uv.setXY(i,z/this.metres,y/this.metres);
      else uv.setXY(i,x/this.metres,y/this.metres);
      colors.set([c.r,c.g,c.b],i*3);
    }
    g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    this.pieces.push(g);
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,color:number|string){
    this.add(new THREE.BoxGeometry(w,h,d).translate(x,y,z),color);
  }
  cylinder(x:number,y:number,z:number,top:number,bottom:number,h:number,color:number|string,s=64){
    this.add(new THREE.CylinderGeometry(top,bottom,h,s).translate(x,y,z),color);
  }
  flatRing(inner:number,outer:number,y:number,color:number|string,s=96){
    this.add(new THREE.RingGeometry(inner,outer,s).rotateX(-Math.PI/2).translate(0,y,0),color);
  }
  /** An individual curved architectural stone with an actual chamfered profile.
   * XY ring profile extrudes along depth, not a screen-aligned flat decal. */
  arch(cx:number,cy:number,z:number,inner:number,outer:number,start:number,end:number,depth:number,bevel:number,color:number|string,steps=5){
    const a=start*toRad,b=end*toRad,shape=new THREE.Shape();
    for(let i=0;i<=steps;i++){
      const t=a+(b-a)*i/steps,x=Math.cos(t)*outer,y=Math.sin(t)*outer;
      if(i===0)shape.moveTo(x,y);else shape.lineTo(x,y);
    }
    for(let i=steps;i>=0;i--){const t=a+(b-a)*i/steps;shape.lineTo(Math.cos(t)*inner,Math.sin(t)*inner);}
    shape.closePath();
    this.add(new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1,curveSegments:1,steps:1}).translate(cx,cy,z-depth/2),color);
  }
  finish(parent:THREE.Group,name:string,material:THREE.Material,receive=true){
    if(!this.pieces.length){material.dispose();return;}
    const g=mergeGeometries(this.pieces,false)!;
    this.pieces.forEach(p=>p.dispose());this.pieces.length=0;
    g.computeBoundingSphere();g.computeBoundingBox();
    const mesh=new THREE.Mesh(g,material);mesh.name=name;mesh.receiveShadow=receive;
    // Set pieces behind the character don't enter the dynamic shadow pass:
    // main avatar/contact floor still receive the real existing key-light shadow.
    mesh.castShadow=false;
    parent.add(mesh);
  }
}
function surface(tex:ProceduralTexturePack,kind:'concrete'|'tarmac',roughness:number,metalness=0){
  const p=tex.photo?.[kind];
  return new THREE.MeshStandardMaterial({
    color:0xffffff,vertexColors:true,map:p?.map??(kind==='tarmac'?tex.tarmac:null),
    normalMap:p?.normalMap??null,roughnessMap:p?.roughnessMap??null,
    normalScale:new THREE.Vector2(kind==='tarmac'?.34:.48,kind==='tarmac'?.34:.48),
    roughness,metalness,
  });
}
function standard(roughness:number,metalness:number){
  return new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness,metalness});
}

/** Build a genuine static 3D exhibition environment. No screenshot, external URL,
 * extra GL/context, reflection camera, postprocess target or shader compilation
 * beyond standard PBR. Medium uses fewer arch slices and city window details. */
export function buildCinematicLobbyStage(scene:THREE.Scene,tex:ProceduralTexturePack,preset:GraphicsPreset){
  const high=preset==='high'||preset==='ultra';
  const stage=new THREE.Group();stage.name='meridian-atrium';scene.add(stage);
  scene.background=new THREE.Color(0x8499aa);
  scene.fog=new THREE.FogExp2(ATRIUM_LIGHT.fog,ATRIUM_LIGHT.fogDensity);
  const stone=new Batch(1.65), paving=new Batch(2.45), metal=new Batch(), black=new Batch();
  const skyline=new Batch(), farSkyline=new Batch(), lamps=new Batch();
  // A massive, uninterrupted, wet-look photographically textured floor.
  // Contact plane sits only millimetres below the old y=0 avatar origin.
  paving.add(new THREE.PlaneGeometry(62,54).rotateX(-Math.PI/2).translate(0,-.012,-18),0xaebbc2);
  stone.cylinder(0,-.05,0,1.78,1.91,.096,0xd0d0c8);
  metal.cylinder(0,-.033,0,1.83,1.94,.028,0x697c82);
  metal.flatRing(1.66,1.79,.006,0x879ba1);
  black.flatRing(1.59,1.66,.004,0x27404a);
  metal.flatRing(1.28,1.30,.003,0xb4a988);
  black.flatRing(.83,.84,.003,0x375165);
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16,r=1.71;
    const plate=new THREE.BoxGeometry(.095,.008,.025).rotateY(-a).translate(Math.cos(a)*r,.009,Math.sin(a)*r);
    metal.add(plate,i%4===0?0xcac9bd:0x556a70);
  }
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8,r=1.76;
    lamps.add(new THREE.BoxGeometry(.055,.009,.018).rotateY(-a).translate(Math.cos(a)*r,.009,Math.sin(a)*r),i%4===0?0xbce8e8:0x789eae);
  }
  // Actual floor plate joints, receding walkway inlays and tiny guide lamps.
  for(let i=-5;i<=5;i++){
    const x=i*2.35;if(i===0)continue;
    black.box(x,-.008,-7,.013,.006,22,0x314a50);
  }
  for(let i=-5;i<=2;i++){
    const z=i*2.35;
    if(Math.abs(z)<2)continue;
    black.box(0,-.008,z,24,.006,.017,0x314a50);
  }
  for(const side of [-1,1]){
    metal.box(side*3.42,-.007,-6.15,.09,.008,12.4,0x91a0a0);
    black.box(side*3.58,-.006,-6.15,.026,.006,12.4,0x283b45);
    for(let i=0;i<8;i++)lamps.box(side*3.43,-.001,-1.75-i*1.24,.06,.008,.24,0xbad6dc);
  }

  // The monumental semicircular frame has chamfered stone voussoirs over
  // recessed curved steel, alternating trim segments and deep flanking pilasters.
  const A=ATRIUM_ARCH,start=-26,end=206,segments=high?24:16;
  for(let i=0;i<segments;i++){
    const a=start+(end-start)*i/segments,b=start+(end-start)*(i+1)/segments;
    black.arch(A.x,A.y,A.z-.17,1.86,2.55,a,b,.50,.018,0x344856,4);
    stone.arch(A.x,A.y,A.z+.13,A.inner,A.outer,a+.40,b-.40,.51,.027,
      [0xd7d7cc,0xbebfba,0xcaccc8,0xc3c4bb][i%4],high?5:3);
    metal.arch(A.x,A.y,A.z+.45,2.45,2.53,a+.08,b-.08,.12,.010,0x8f978d,4);
    metal.arch(A.x,A.y,A.z+.44,1.87,1.95,a+.08,b-.08,.14,.010,0x879397,4);
    if(high&&i%2===0)metal.arch(A.x,A.y,A.z+.44,2.22,2.26,a+1.1,b-1.1,.018,.003,0x899595,3);
    if(i%4===1)lamps.arch(A.x,A.y,A.z+.53,1.89,1.91,a+1.4,b-1.4,.02,0,0x90b9ca,3);
  }
  // Second, deeper framed portal with true parallax through the first opening.
  for(let i=0;i<12;i++){
    const a=start+(end-start)*i/12,b=start+(end-start)*(i+1)/12;
    stone.arch(0,1.58,-8.15,2.15,2.63,a+.65,b-.65,.38,.012,0x7c969e,4);
    metal.arch(0,1.58,-7.88,2.12,2.19,a+.12,b-.12,.09,.005,0x758c93,4);
  }
  // Entrance jambs and substantial bases are deliberately outside all player
  // and squad stand positions; the center stays usefully clear when zooming/orbiting.
  for(const side of [-1,1]){
    const x=side*2.44;
    stone.box(x,.18,-5.23,.95,.36,1.10,0xbec6c5);
    stone.box(x,.43,-5.31,.72,.16,.85,0xd0d1c9);
    stone.box(x,.96,-5.42,.54,.98,.66,0xbfc7ca);
    black.box(x,.92,-5.056,.22,.68,.047,0x3a515c);
    metal.box(x,.94,-5.023,.075,.59,.028,0x859b9f);
    stone.box(x,1.44,-5.43,.78,.17,.82,0xcfd0c7);
    // Layered tall wing walls with shadow-recesses and ribbed metal faces.
    const corner=side*4.20;
    stone.box(side*4.64,1.65,-6.27,2.06,3.30,.77,0xa8b1b3);
    for(let j=0;j<3;j++){
      const xx=corner+side*j*.62;
      black.box(xx,1.63,-5.83,.39,2.67,.18,0x354852);
      stone.box(xx-side*.235,1.65,-5.69,.13,2.90,.25,0xcbd1cd);
      metal.box(xx,1.61,-5.712,.18,2.37,.05,0x687e89);
      if(j!==2)lamps.box(xx,1.68,-5.675,.028,1.38,.022,0x6fadb9);
    }
    stone.box(side*4.62,.15,-5.77,2.2,.30,1.16,0xbdc7c9);
    stone.box(side*4.62,3.20,-5.79,2.20,.23,1.17,0xc6cac1);
    // Deep balustrades, separated by the open view down the center.
    for(let i=0;i<6;i++){
      const xx=side*(3.4+i*.65),zz=-10.32-i*.22;
      stone.box(xx,.36,zz,.18,.72,.18,0xa7b9bf);
      metal.box(xx,.77,zz,.70,.09,.14,0x6d838d);
    }
  }

  // Architectural tower silhouettes, tapered crowns, offset volumes, windows
  // and subtle illuminated floors. Variable heights/depths build real perspective
  // without a billboard; fog naturally attenuates the distant city.
  let seed=74113;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let row=0;row<2;row++){
    const batch=row===0?skyline:farSkyline;
    for(let i=0;i<15;i++){
      const x=(i-7)*2.75+(row?1.05:0),z=-19-row*11-random()*5;
      const w=1.05+random()*1.18,d=1.65+random()*.75,h=3.7+random()*7.2+row*.9;
      const color=row?0x526c80:[0x405d6a,0x465f70,0x526977,0x466775][i%4];
      batch.box(x,h/2-.4,z,w,h,d,color);
      batch.box(x,h-.1,z,w*.80,.59,d*.82,color);
      if(i%3!==1){
        batch.box(x,h+.31,z,w*.28,.72,d*.25,color);
        if(high&&row===0&&i%2===0)lamps.box(x,h+.72,z,.08,.055,.08,0x9bdce4);
      }
      if(row===0){
        for(let l=1;l<Math.floor(h/.63);l++){
          const y=l*.63;
          for(let j=0;j<(high?3:2);j++){
            if((i+l+j)%5===0)continue;
            const xx=x+((j-(high?1:.5))*w*.245);
            lamps.box(xx,y,z+d*.5+.006,w*.13,.080,.010,(i+l+j)%4===0?0xaaa78e:0x557f91);
          }
          if(l%3===0)batch.box(x,y-.22,z+.01,w*1.025,.09,d*1.02,color);
        }
      }else if(high){
        for(let l=1;l<Math.floor(h/.92);l++)if((i+l)%3!==0)
          lamps.box(x,l*.92,z+d*.5+.006,w*.58,.065,.010,0x53788b);
      }
    }
  }
  paving.finish(stage,'atrium-wet-photographic-floor',surface(tex,'tarmac',.50,.06));
  // Architecture has its own grey concrete PBR atlas tile, not the floor's asphalt.
  stone.finish(stage,'atrium-beveled-stone-and-portico',surface(tex,'concrete',.84,.03));
  metal.finish(stage,'atrium-machined-metal-trim',standard(.38,.61));
  black.finish(stage,'atrium-dark-insets',standard(.68,.30));
  skyline.finish(stage,'atrium-near-3d-city',standard(.86,.12),false);
  farSkyline.finish(stage,'atrium-far-3d-city',standard(.91,.06),false);
  lamps.finish(stage,'atrium-restrained-light-inlays',new THREE.MeshBasicMaterial({color:0xffffff,vertexColors:true}),false);

  stage.add(buildAtriumContact());

  // Real three-dimensional sky dome; vertex-coloured atmospheric gradient.
  const skyGeo=new THREE.SphereGeometry(84,24,12);
  const skyColors=new Float32Array(skyGeo.attributes.position.count*3),p=skyGeo.attributes.position;
  const horizon=new THREE.Color(0x8da6b8),zenith=new THREE.Color(0x354f69),lower=new THREE.Color(0x647d8c);
  for(let i=0;i<p.count;i++){
    const y=p.getY(i)/84;
    const c=y>=0?horizon.clone().lerp(zenith,Math.sqrt(Math.min(1,y))):horizon.clone().lerp(lower,Math.min(1,-2*y));
    skyColors.set([c.r,c.g,c.b],i*3);
  }
  skyGeo.setAttribute('color',new THREE.BufferAttribute(skyColors,3));
  const sky=new THREE.Mesh(skyGeo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false,depthWrite:false,toneMapped:false}));
  sky.name='atrium-sky-dome';sky.renderOrder=-50;sky.frustumCulled=false;stage.add(sky);

  return stage;
}
