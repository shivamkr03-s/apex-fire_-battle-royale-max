// The title scene already requests its own selected visible hero. Only the
// separate high-to-field Golden Oni model needs prewarming for a future match.
// Avoid competition with title assets on a first visit or data-saving network.
export type WarmupInput = {screen:string;hero:string;outfit:string;preset:string;readyToPlay?:boolean;saveData?:boolean;visible?:boolean};
export function shouldWarmMatchAsset({screen,hero,outfit,preset,readyToPlay,saveData,visible=true}:WarmupInput):boolean {
  if(hero!=='phantom'||outfit!=='golden_oni')return false;
  if(readyToPlay)return true;
  // Low title/lobby already uses the very same field model.
  return screen==='lobby'&&preset!=='low'&&visible&&!saveData;
}

/** Allow a just-requested cosmetic a short head start before the synchronous
 * world build. Never make a slow/hung asset prevent starting a match. */
export function awaitMatchAsset(job:Promise<unknown>|undefined,ms=800):Promise<void> {
  if(!job)return Promise.resolve();
  return new Promise(resolve=>{
    const timer=setTimeout(resolve,ms);
    const finish=()=>{clearTimeout(timer);resolve();};
    void job.then(finish,finish);
  });
}
