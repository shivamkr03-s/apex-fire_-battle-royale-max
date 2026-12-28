import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export type DistrictSite=readonly [string,number,number];
const WIDTH=384,HEIGHT=84,GUTTER=4,COLS=5;
const CELL_W=WIDTH+GUTTER*2,CELL_H=HEIGHT+GUTTER*2;
export function districtAtlasLayout(count:number){
 return {width:COLS*CELL_W,height:Math.max(1,Math.ceil(count/COLS))*CELL_H};
}
export function districtUV(index:number,u:number,v:number,count:number){
 const {width,height}=districtAtlasLayout(count);
 const x=(index%COLS)*CELL_W+GUTTER,y=Math.floor(index/COLS)*CELL_H+GUTTER;
 // Use half-texel inset and a painted same-colour gutter, no neighbour text.
 return [(x+.5+u*(WIDTH-1))/width,1-(y+.5+(1-v)*(HEIGHT-1))/height] as const;
}
const atlasByDocument=new WeakMap<Document,{signature:string;canvas:HTMLCanvasElement}>();
function atlas(doc:Document,sites:readonly DistrictSite[]){
 const signature=sites.map(s=>s[0]).join('\n'),existing=atlasByDocument.get(doc);
 if(existing?.signature===signature)return existing.canvas;
 const canvas=doc.createElement('canvas'),{width,height}=districtAtlasLayout(sites.length);canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext('2d');if(!ctx)return null;
 ctx.fillStyle='#143e38';ctx.fillRect(0,0,width,height);
 for(const [i,[name]] of sites.entries()){
  const x=(i%COLS)*CELL_W+GUTTER,y=Math.floor(i/COLS)*CELL_H+GUTTER;
  ctx.strokeStyle='#efdfb1';ctx.lineWidth=3;ctx.strokeRect(x+3,y+3,WIDTH-6,HEIGHT-6);
  ctx.fillStyle='#f9f4da';ctx.textAlign='center';ctx.font='bold 28px sans-serif';ctx.fillText(name,x+WIDTH/2,y+36,WIDTH-24);
  ctx.font='24px sans-serif';ctx.fillText('सूर्यगढ़  •  '+String(i+1).padStart(2,'0'),x+WIDTH/2,y+69,WIDTH-24);
 }
 atlasByDocument.set(doc,{signature,canvas});return canvas;
}
function boardGeometry(index:number,count:number,x:number,z:number){
 const g=new THREE.BoxGeometry(6,1.31,.12),uv=g.attributes.uv,normal=g.attributes.normal,colors=new Float32Array(uv.count*3);
 for(let i=0;i<uv.count;i++){
  const face=Math.abs(normal.getZ(i))>.9;
  const [u,v]=districtUV(index,face?uv.getX(i):.002,face?uv.getY(i):.002,count);uv.setXY(i,u,v);
  const shade=face?1:.42;colors.set([shade,shade,shade],i*3);
 }
 g.setAttribute('color',new THREE.BufferAttribute(colors,3));g.translate(x,3.24,z-7);g.clearGroups();return g;
}
/** Every real district label remains at its original center. One atlas and
 * four spatial batches avoid 25 canvases/materials/draw submissions. Renderer
 * textures remain independently owned even when their CPU canvas is reused. */
export function addDistrictSignage(parent:THREE.Group,sites:readonly DistrictSite[]){
 const d=new THREE.Group();d.name='suryagarh-district-signage';d.userData.signCount=sites.length;parent.add(d);
 const canvas=typeof document!=='undefined'?atlas(document,sites):null;
 const map=canvas?new THREE.CanvasTexture(canvas):new THREE.DataTexture(new Uint8Array([20,62,56,255]),1,1);
 map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.ClampToEdgeWrapping;map.needsUpdate=true;
 if(canvas){map.generateMipmaps=true;map.minFilter=THREE.LinearMipmapLinearFilter;}
 const mat=new THREE.MeshStandardMaterial({map,vertexColors:true,roughness:.8});mat.addEventListener('dispose',()=>map.dispose());
 const batches:THREE.BufferGeometry[][]=[[],[],[],[]];
 for(const [i,[,x,z]] of sites.entries())batches[(x>=0?1:0)+(z>=0?2:0)].push(boardGeometry(i,sites.length,x,z));
 for(const [i,parts] of batches.entries())if(parts.length){
  const geo=mergeGeometries(parts)!;parts.forEach(p=>p.dispose());geo.computeBoundingSphere();geo.computeBoundingBox();
  const mesh=new THREE.Mesh(geo,mat);mesh.name='district-sign-quadrant-'+i;mesh.userData.signCount=parts.length;d.add(mesh);
 }
 d.userData.atlasDimensions=districtAtlasLayout(sites.length);return d;
}
