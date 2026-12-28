import * as THREE from 'three';

// Artistic feedback only. No scene queries, game objects, or collision state.
// The deployed solid wall is visible immediately; only a short cosmetic scan
// passes over it. Crimson particles are abstract and do not depict injuries.
const DEPLOY_SECONDS=.46, HIT_SECONDS=.26;
const WALL_CAP=5,HIT_CAP=14,WALL_POINTS=10,HIT_POINTS=4;
const POINT_CAP=WALL_CAP*WALL_POINTS+HIT_CAP*HIT_POINTS;
const LINE_CAP=WALL_CAP*6*2;
type WallBurst={x:number;y:number;z:number;yaw:number;age:number;color:THREE.Color};
type HitBurst={x:number;y:number;z:number;age:number;phase:number};
const amber=new THREE.Color(0xffd1a6),cyan=new THREE.Color(0x73d9f5),rose=new THREE.Color(0xff819d);
const softCrimson=new THREE.Color(0xda3d60);
const finite=(p:{x:number;y:number;z:number})=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z);

/** Two batched draws, fixed-size buffers and no textures or lights. */
export class CombatPresentationFx {
 readonly root=new THREE.Group();
 private readonly walls:WallBurst[]=[];
 private readonly hits:HitBurst[]=[];
 private hitPhase=0;
 private disposed=false;
 private readonly pointsGeometry=new THREE.BufferGeometry();
 private readonly linesGeometry=new THREE.BufferGeometry();
 private readonly pointPosition=new Float32Array(POINT_CAP*3);
 private readonly pointColor=new Float32Array(POINT_CAP*3);
 private readonly pointAlpha=new Float32Array(POINT_CAP);
 private readonly pointSize=new Float32Array(POINT_CAP);
 private readonly linePosition=new Float32Array(LINE_CAP*3);
 private readonly lineColor=new Float32Array(LINE_CAP*3);
 private readonly pointsMaterial=new THREE.ShaderMaterial({
  transparent:true,depthWrite:false,depthTest:true,
  vertexShader:`
   attribute vec3 fxColor;attribute float fxAlpha;attribute float fxSize;
   varying vec3 vColor;varying float vAlpha;
   void main(){
    vec4 eye=modelViewMatrix*vec4(position,1.0);
    gl_Position=projectionMatrix*eye;
    gl_PointSize=clamp(fxSize*220.0/max(1.0,-eye.z),1.5,11.0);
    vColor=fxColor;vAlpha=fxAlpha;
   }`,
  fragmentShader:`
   varying vec3 vColor;varying float vAlpha;
   void main(){
    float r=length(gl_PointCoord-vec2(.5));
    float alpha=(1.0-smoothstep(.19,.5,r))*vAlpha;
    if(alpha<.015)discard;
    gl_FragColor=vec4(vColor,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 });
 private readonly linesMaterial=new THREE.LineBasicMaterial({
  color:0xffffff,vertexColors:true,transparent:true,opacity:.8,depthWrite:false,
  depthTest:true,blending:THREE.AdditiveBlending
 });
 private readonly points:THREE.Points;
 private readonly lines:THREE.LineSegments;
 constructor(){
  this.root.name='cosmetic-combat-presentation';
  const dynamic=(data:Float32Array,size:number)=>new THREE.BufferAttribute(data,size).setUsage(THREE.DynamicDrawUsage);
  this.pointsGeometry.setAttribute('position',dynamic(this.pointPosition,3));
  this.pointsGeometry.setAttribute('fxColor',dynamic(this.pointColor,3));
  this.pointsGeometry.setAttribute('fxAlpha',dynamic(this.pointAlpha,1));
  this.pointsGeometry.setAttribute('fxSize',dynamic(this.pointSize,1));
  this.linesGeometry.setAttribute('position',dynamic(this.linePosition,3));
  this.linesGeometry.setAttribute('color',dynamic(this.lineColor,3));
  this.pointsGeometry.setDrawRange(0,0);this.linesGeometry.setDrawRange(0,0);
  this.points=new THREE.Points(this.pointsGeometry,this.pointsMaterial);
  this.lines=new THREE.LineSegments(this.linesGeometry,this.linesMaterial);
  this.points.name='presentation-soft-particles';this.lines.name='presentation-shield-scan';
  // Positions change inside fixed-size attributes. There is no stable bound.
  this.points.frustumCulled=this.lines.frustumCulled=false;
  this.points.visible=this.lines.visible=false;
  this.root.add(this.points,this.lines);
 }
 deploy(pos:{x:number;y:number;z:number},yaw:number,team:'A'|'B'){
  if(this.disposed||!finite(pos)||!Number.isFinite(yaw))return;
  if(this.walls.length>=WALL_CAP)this.walls.shift();
  this.walls.push({x:pos.x,y:pos.y,z:pos.z,yaw,age:0,color:team==='A'?cyan:rose});
 }
 hit(pos:{x:number;y:number;z:number}){
  if(this.disposed||!finite(pos))return;
  if(this.hits.length>=HIT_CAP)this.hits.shift();
  this.hits.push({x:pos.x,y:pos.y,z:pos.z,age:0,phase:(this.hitPhase++%17)*.713});
 }
 update(dt:number){
  if(this.disposed)return;
  const elapsed=Number.isFinite(dt)?Math.max(0,dt):0;
  if(!this.walls.length&&!this.hits.length&&!this.points.visible&&!this.lines.visible)return;
  for(let i=this.walls.length-1;i>=0;i--){this.walls[i].age+=elapsed;if(this.walls[i].age>=DEPLOY_SECONDS)this.walls.splice(i,1);}
  for(let i=this.hits.length-1;i>=0;i--){this.hits[i].age+=elapsed;if(this.hits[i].age>=HIT_SECONDS)this.hits.splice(i,1);}
  let n=0,l=0;
  const point=(x:number,y:number,z:number,color:THREE.Color,alpha:number,size:number)=>{
   const i=n*3;this.pointPosition[i]=x;this.pointPosition[i+1]=y;this.pointPosition[i+2]=z;
   this.pointColor[i]=color.r;this.pointColor[i+1]=color.g;this.pointColor[i+2]=color.b;
   this.pointAlpha[n]=alpha;this.pointSize[n]=size;n++;
  };
  for(const wall of this.walls){
   const t=wall.age/DEPLOY_SECONDS,ease=1-Math.pow(1-t,2);
   const scan=.12+2.04*ease;
   const fade=Math.sin(Math.PI*Math.min(1,t+.07))*(1-t*.3);
   const cos=Math.cos(wall.yaw),sin=Math.sin(wall.yaw);
   const vertex=(x:number,y:number,z:number,gain:number)=>{
    const i=l*3;
    this.linePosition[i]=wall.x+x*cos+z*sin;
    this.linePosition[i+1]=wall.y+y;
    this.linePosition[i+2]=wall.z-x*sin+z*cos;
    this.lineColor[i]=wall.color.r*gain;
    this.lineColor[i+1]=wall.color.g*gain;
    this.lineColor[i+2]=wall.color.b*gain;l++;
   };
   const segment=(x1:number,y1:number,z1:number,x2:number,y2:number,z2:number,gain:number)=>{
    vertex(x1,y1,z1,gain);vertex(x2,y2,z2,gain);
   };
   // Edge scan on BOTH faces with small raised illuminated tabs. The solid
   // wall remains unchanged, so the existing cover is never invisible.
   for(const side of [-1,1]){
    const z=side*.441;
    segment(-1.76,scan,z,1.76,scan,z,fade*.94);
    segment(-1.76,scan,z,-1.76,Math.max(.03,scan-.26),z,fade*.55);
    segment(1.76,scan,z,1.76,Math.max(.03,scan-.26),z,fade*.55);
   }
   for(let k=0;k<WALL_POINTS;k++){
    const side=k%2===0?1:-1;
    const x=-1.6+3.2*(k+.5)/WALL_POINTS;
    const z=side*(.40+.34*t+.055*Math.sin(k*2.35));
    const y=scan+.08*Math.cos(k*3.1)-.22*t;
    point(wall.x+x*cos+z*sin,wall.y+Math.max(.05,y),wall.z-x*sin+z*cos,k%3===0?amber:wall.color,Math.max(0,(1-t)*.79),.065+.01*(k%3));
   }
  }
  for(const hit of this.hits){
   const t=hit.age/HIT_SECONDS;
   const fade=(1-t)*(1-t)*.76;
   // Tiny soft crimson color pulses, not a wound, splash, or blood decal.
   for(let k=0;k<HIT_POINTS;k++){
    const a=hit.phase+k*Math.PI*.5;
    const radius=.035+.11*t;
    point(hit.x+Math.cos(a)*radius,hit.y+.04+.06*t+(k%2)*.025,hit.z+Math.sin(a)*radius,softCrimson,fade,.064*(1-.35*t));
   }
  }
  this.pointsGeometry.setDrawRange(0,n);this.linesGeometry.setDrawRange(0,l);
  this.points.visible=n>0;this.lines.visible=l>0;
  if(n)for(const attr of ['position','fxColor','fxAlpha','fxSize'])this.pointsGeometry.getAttribute(attr).needsUpdate=true;
  if(l)for(const attr of ['position','color'])this.linesGeometry.getAttribute(attr).needsUpdate=true;
 }
 clear(){
  this.walls.length=0;this.hits.length=0;
  this.points.visible=this.lines.visible=false;
  this.pointsGeometry.setDrawRange(0,0);this.linesGeometry.setDrawRange(0,0);
 }
 dispose(){
  if(this.disposed)return;
  this.clear();this.disposed=true;this.root.removeFromParent();
  this.pointsGeometry.dispose();this.linesGeometry.dispose();
  this.pointsMaterial.dispose();this.linesMaterial.dispose();
 }
}
