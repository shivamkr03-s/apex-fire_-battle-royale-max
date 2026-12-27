import type { ObstacleBox } from '../three/worldBuilder';
import type { BrSquadMode } from '../types';
type Point = {x:number; y:number; z:number};
export const squadSize = (s?: BrSquadMode) => s === 'squad' ? 4 : s === 'duo' ? 2 : 1;
export function areAllies(a:{id:string;team:string}, b:{id:string;team:string}, br:boolean, size:number) {
  if (a.id === b.id) return true;
  if (!br || a.team === 'A' || b.team === 'A') return a.team === b.team;
  return Math.floor(Number(a.id.slice(6))/size) === Math.floor(Number(b.id.slice(6))/size);
}

export class Space {
  private grid = new Map<number,ObstacleBox[]>();
  constructor(boxes:ObstacleBox[]) { boxes.forEach(o=>this.insert(o)); }
  insert(o:ObstacleBox) {
    for (let x=Math.floor(o.minX/32); x<=Math.floor(o.maxX/32); x++)
      for (let z=Math.floor(o.minZ/32); z<=Math.floor(o.maxZ/32); z++) {
        const key=x*2048+z;
        const list=this.grid.get(key) ?? [];
        list.push(o);
        this.grid.set(key,list);
      }
  }
  near(x:number,z:number,r:number) {
    const found:ObstacleBox[]=[],seen=r>32?new Set<ObstacleBox>():null;
    for(let a=Math.floor((x-r)/32); a<=Math.floor((x+r)/32);a++)
      for(let b=Math.floor((z-r)/32); b<=Math.floor((z+r)/32);b++) {
        const list=this.grid.get(a*2048+b);
        if (list) for(const o of list) {
          if (o.opened || (o.hp??1)<=0 || o.minX>x+r || o.maxX<x-r || o.minZ>z+r || o.maxZ<z-r || (seen?seen.has(o):found.includes(o))) continue;
          seen?.add(o);found.push(o);
        }
      }
    return found;
  }
}

// Parametric slab test shared by bot vision, movement probes and network shots.
export function intercept(a:Point, b:Point, boxes:ObstacleBox[], pad=0) {
  let best=1;
  for(const o of boxes) {
    if (o.opened || (o.hp??1)<=0) continue;
    let min=0,max=best;
    for (const axis of ['x','z','y'] as const) {
      const low=(axis==='x'?o.minX:axis==='z'?o.minZ:o.minY??0)-pad;
      const high=(axis==='x'?o.maxX:axis==='z'?o.maxZ:o.maxY)+pad;
      const d=b[axis]-a[axis];
      if (Math.abs(d)<1e-7) {
        if(a[axis]<low || a[axis]>high) {max=-1; break;}
      } else {
        const l=(low-a[axis])/d, h=(high-a[axis])/d;
        min=Math.max(min,Math.min(l,h));
        max=Math.min(max,Math.max(l,h));
        if (max<min) break;
      }
    }
    if (max>=min) best=min;
  }
  return best;
}

export function groundAt(x:number,z:number,feet:number,near:ObstacleBox[],terrain:number) {
  let h=terrain;
  for(const o of near) if(!o.opened && o.maxY<=feet+.26 && o.maxY>h &&
    x>=o.minX && x<=o.maxX && z>=o.minZ && z<=o.maxZ) h=o.maxY;
  return h;
}

// Eight-connected local path search, bounded to avoid frame stalls in crowds.
export function route(from:Point, goal:Point, boxes:ObstacleBox[]) {
  const start={x:from.x,y:from.y+.5,z:from.z};
  const end={x:goal.x,y:start.y,z:goal.z};
  if (intercept(start,end,boxes,.5)===1) return end;
  type Node = Point & {g:number; h:number; first?:Point};
  const open:Node[]=[{...start,g:0,h:Math.hypot(end.x-start.x,end.z-start.z)}];
  const visited=new Set<number>();
  let best=open[0];
  for (let i=0;i<96 && open.length;i++) {
    open.sort((a,b)=>b.g+b.h-a.g-a.h);
    const n=open.pop()!;
    if (n.h<best.h) best=n;
    if (intercept(n,end,boxes,.5)===1) return n.first ?? end;
    for (const dx of [-1,0,1]) for(const dz of [-1,0,1]) {
      if (!dx && !dz) continue;
      const x=n.x+dx*1.5,z=n.z+dz*1.5;
      const code=Math.round(x*2)*10000+Math.round(z*2);
      const p={x,y:n.y,z};
      if (visited.has(code) || intercept(n,p,boxes,.5)<1) continue;
      visited.add(code);
      open.push({...p,g:n.g+Math.hypot(dx,dz)*1.5,h:Math.hypot(x-end.x,z-end.z),first:n.first??p});
    }
  }
  return best.first ?? end;
}
