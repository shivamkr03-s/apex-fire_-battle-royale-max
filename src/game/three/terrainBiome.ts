/** Stable world-space terrain variation. No per-frame work or extra draw calls. */
export function terrainNoise(x:number,z:number,seed:number){
  const ix=Math.floor(x),iz=Math.floor(z),dx=x-ix,dz=z-iz;
  const smooth=(v:number)=>v*v*(3-2*v),u=smooth(dx),v=smooth(dz);
  const hash=(a:number,b:number)=>{let h=Math.imul(a,374761393)^Math.imul(b,668265263)^Math.imul(seed,1442695041);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;};
  const a=hash(ix,iz)*(1-u)+hash(ix+1,iz)*u,b=hash(ix,iz+1)*(1-u)+hash(ix+1,iz+1)*u;
  return a*(1-v)+b*v;
}
export function terrainBiome(x:number,z:number,sun:boolean){
  const seed=sun?713:299;
  const warp=(terrainNoise(x/370,z/370,seed+7)-.5)*170;
  const wet=.62*terrainNoise((x+warp)/215,(z-warp)/215,seed)+.25*terrainNoise(x/79,z/79,seed+2)+.13*terrainNoise(x/25,z/25,seed+4);
  const rock=.66*terrainNoise((x-warp)/330,(z+warp)/330,seed+13)+.34*terrainNoise(x/91,z/91,seed+5);
  return {wet,rock,forest:Math.max(.12,Math.min(1,(wet-.2)*1.65))};
}
