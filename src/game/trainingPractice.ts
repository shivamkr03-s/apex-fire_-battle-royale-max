export interface TrainingPracticeData {
 walkedMeters:number;
 cameraDegrees:number;
 jumps:number;
 activeSeconds:number;
}
export interface PracticeObservation extends TrainingPracticeData {mapOpened:boolean;bagOpened:boolean}
export const emptyPractice=():TrainingPracticeData=>({walkedMeters:0,cameraDegrees:0,jumps:0,activeSeconds:0});
export const practiceTargets={walkedMeters:12,cameraDegrees:90,jumps:1} as const;
export function observedPractice(raw:TrainingPracticeData|undefined,mapOpened:boolean,bagOpened:boolean):PracticeObservation{
 return {...(raw??emptyPractice()),mapOpened,bagOpened};
}
export type PracticeStepId='move'|'look'|'jump'|'map'|'bag';
export function practiceSteps(data:PracticeObservation){
 const finite=(n:number)=>Number.isFinite(n)?Math.max(0,n):0;
 return [
  {id:'move' as const,title:'Explore on foot',value:Math.min(practiceTargets.walkedMeters,Math.floor(finite(data.walkedMeters))),target:practiceTargets.walkedMeters,unit:'m'},
  {id:'look' as const,title:'Look around',value:Math.min(practiceTargets.cameraDegrees,Math.floor(finite(data.cameraDegrees))),target:practiceTargets.cameraDegrees,unit:'°'},
  {id:'jump' as const,title:'Try jump / vault',value:Math.min(practiceTargets.jumps,Math.floor(finite(data.jumps))),target:practiceTargets.jumps,unit:''},
  {id:'map' as const,title:'Open the map',value:data.mapOpened?1:0,target:1,unit:''},
  {id:'bag' as const,title:'Open the backpack',value:data.bagOpened?1:0,target:1,unit:''},
 ].map(s=>({...s,complete:s.value>=s.target}));
}
export function practiceSummary(data:PracticeObservation){
 const steps=practiceSteps(data),complete=steps.filter(s=>s.complete).length;
 return {steps,complete,total:steps.length,next:steps.find(s=>!s.complete),activeSeconds:Math.max(0,Math.floor(Number.isFinite(data.activeSeconds)?data.activeSeconds:0))};
}
