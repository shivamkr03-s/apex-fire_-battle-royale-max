import * as THREE from 'three';
import type {ProceduralTexturePack} from './materials';
import type {ObstacleBox} from './worldBuilder';

/** Original architectural finish for the existing solid coastal landmark.
 * It is an opaque exterior, not a walkable interior, and does not register
 * any collision or change the source obstacle. */
export function buildCoastalTowerArt(obstacle:ObstacleBox,tex:ProceduralTexturePack){
 const w=obstacle.maxX-obstacle.minX,d=obstacle.maxZ-obstacle.minZ,base=obstacle.minY??0,h=obstacle.maxY-base;
 const root=new THREE.Group();root.name='coastal-signal-tower-art';
 root.position.set((obstacle.minX+obstacle.maxX)/2,base,(obstacle.minZ+obstacle.maxZ)/2);
 const concrete=tex.photo?.concrete;
 const stone=new THREE.MeshStandardMaterial({map:concrete?.map??tex.cobble,normalMap:concrete?.normalMap??null,roughnessMap:concrete?.roughnessMap??null,vertexColors:true,roughness:concrete?1:.87,color:0xffffff});
 stone.normalScale.set(.42,.42);
 const metal=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.38});
 const glazing=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.34,metalness:.25,envMapIntensity:.72});
 type Part={m:THREE.Matrix4,c:THREE.Color};
 const panels:Part[]=[],trim:Part[]=[],glass:Part[]=[];
 const add=(list:Part[],x:number,y:number,z:number,sx:number,sy:number,sz:number,col:number)=>{
   const m=new THREE.Matrix4().makeScale(sx,sy,sz).setPosition(x,y,z);list.push({m,c:new THREE.Color(col)});
 };
 // Grounded shaft relief and weathered corner columns, precisely inside
 // the established visual surface envelope. All pane surfaces stay opaque.
 const grey=0xa7aaa2,fade=0x858b86,shadow=0x273239,oxide=0x70584a,glassCols=[0x435f68,0x4c6871,0x536f77,0x3c565e];
 for(let face=0;face<4;face++){
   const side=face%2===1,sign=face<2?1:-1,span=side?d:w,depth=side?w:d;
   const put=(list:Part[],u:number,y:number,out:number,width:number,height:number,thick:number,colour:number)=>{
    add(list,side?sign*(depth/2+out):u,y,side?u:sign*(depth/2+out),side?thick:width,height,side?width:thick,colour);
   };
   // Repeating seams from the existing tower base to the top ledge.
   for(const u of [-span*.43,span*.43]){
    put(panels,u,h*.47,.025,.36,h*.86,.055,grey);
    put(trim,u+(u<0?.18:-.18),h*.46,.061,.045,h*.84,.035,fade);
   }
   for(const y of [.32,h*.32,h*.58,h*.72,h*.94]){
    put(panels,0,y,.025,span-.09,.17,.065,y===.32?fade:grey);
    put(trim,0,y-.1,.06,span-.12,.033,.035,shadow);
   }
   // Lower narrow service windows, deep trim and offset internal-looking
   // opaque panes. The top has a wraparound band of tinted glazing.
   for(const y of [h*.23,h*.46]){
    for(const u of [-span*.18,span*.18]){
      put(trim,u,y,.026,.80,1.32,.06,shadow);
      put(glass,u,y,.062,.64,1.14,.025,glassCols[(face+(u>0?1:0))%4]);
      put(trim,u,y,.081,.035,1.18,.03,grey);
      put(trim,u,y-.60,.077,.83,.065,.06,fade);
    }
   }
   const paneW=(span-.58)/4, topY=h*.82;
   for(let i=0;i<4;i++){
    const u=(i-1.5)*paneW;
    put(trim,u,topY,.035,paneW-.025,h*.14,.065,shadow);
    put(glass,u,topY,.076,paneW-.12,h*.12,.022,glassCols[(face+i)%4]);
    put(trim,u,topY-.08,.092,paneW-.12,.046,.034,0x9aa9a7);
   }
   // Roof-level horizontal slats and two oxidized service panels.
   for(let j=0;j<5;j++)put(trim,0,h*.955+j*.073,.045,span-.62,.027,.043,j%2?0x4a5455:0x667171);
   for(const u of [-span*.30,span*.30])put(panels,u,h*.07,.035,.22,.54,.04,oxide);
 }
 const make=(name:string,parts:Part[],material:THREE.MeshStandardMaterial)=>{
   const geometry=new THREE.BoxGeometry(1,1,1);
   const batch=new THREE.InstancedMesh(geometry,material,parts.length);
   parts.forEach((p,i)=>{batch.setMatrixAt(i,p.m);batch.setColorAt(i,p.c);});
   batch.name=name;batch.castShadow=true;batch.receiveShadow=true;batch.computeBoundingBox();batch.computeBoundingSphere();return batch;
 };
 root.add(make('tower-weathered-concrete-bands',panels,stone),make('tower-metal-frames-and-louvers',trim,metal),make('tower-opaque-glazed-panes',glass,glazing));
 root.userData.parts=panels.length+trim.length+glass.length;
 root.userData.sourceObstacle=obstacle.id;
 return root;
}
