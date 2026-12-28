// Immutable CPU-only photo tiles shared across lobby/world renderers in one
// page. Every THREE.Texture remains scene-owned and independently disposable.
// No player data, GPU allocations, or whole decoded atlases are retained.
// Reserve 4.5 MiB for three additional photographed coastal surfaces, keeping
// the complete match tile set reusable within one strict CPU-side budget.
export const PHOTO_TILE_BUDGET=14*1024*1024;
export type PhotoTileSpec={id:string;size:number;column?:number;row?:number};
export class PhotoTileCache {
 private tiles=new Map<string,{canvas:HTMLCanvasElement;bytes:number}>();
 private inFlight=new Map<string,Promise<HTMLImageElement|null>>();
 private bytes=0;
 constructor(private doc:Document,private budget=PHOTO_TILE_BUDGET){}
 private source(url:string){
  const existing=this.inFlight.get(url);if(existing)return existing;
  const job=new Promise<HTMLImageElement|null>(resolve=>{
   try{
    const image=new Image();
    image.onload=()=>resolve(image.naturalWidth>0&&image.naturalHeight>0?image:null);
    image.onerror=()=>resolve(null);
    image.src=url;
   }catch{resolve(null);}
  });
  this.inFlight.set(url,job);void job.then(()=>{if(this.inFlight.get(url)===job)this.inFlight.delete(url);});
  return job;
 }
 private key(url:string,spec:PhotoTileSpec){return [url,spec.id,spec.size,spec.column,spec.row].join('|');}
 private read(key:string){
  const found=this.tiles.get(key);if(found){this.tiles.delete(key);this.tiles.set(key,found);}return found?.canvas;
 }
 private add(key:string,canvas:HTMLCanvasElement){
  const bytes=canvas.width*canvas.height*4;
  if(bytes>this.budget)return;
  while(this.bytes+bytes>this.budget&&this.tiles.size){
   const oldest=this.tiles.keys().next().value!;this.bytes-=this.tiles.get(oldest)!.bytes;this.tiles.delete(oldest);
  }
  this.tiles.set(key,{canvas,bytes});this.bytes+=bytes;
 }
 async acquire(url:string,specs:readonly PhotoTileSpec[]):Promise<(HTMLCanvasElement|null)[]>{
  const existing=specs.map(spec=>this.read(this.key(url,spec)));
  if(existing.every(Boolean))return existing as HTMLCanvasElement[];
  const image=await this.source(url);
  if(!image)return existing.map(tile=>tile??null);
  return specs.map((spec,i)=>{
   const key=this.key(url,spec),cached=existing[i]??this.read(key);if(cached)return cached;
   try{
    const canvas=this.doc.createElement('canvas');canvas.width=canvas.height=spec.size;
    const ctx=canvas.getContext('2d');if(!ctx)return null;
    if(spec.column!==undefined&&spec.row!==undefined){
     const cell=image.naturalWidth/3;
     ctx.drawImage(image,spec.column*cell,spec.row*cell,cell,cell,0,0,spec.size,spec.size);
    }else ctx.drawImage(image,0,0,spec.size,spec.size);
    this.add(key,canvas);return canvas;
   }catch{return null;}
  });
 }
 get retainedBytes(){return this.bytes;}
 get retainedTiles(){return this.tiles.size;}
}
const caches=new WeakMap<Document,PhotoTileCache>();
export function photoTileCache(doc:Document){
 let cache=caches.get(doc);if(!cache){cache=new PhotoTileCache(doc);caches.set(doc,cache);}return cache;
}
