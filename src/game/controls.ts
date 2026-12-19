export const actions = {
  KeyW:'Forward', KeyA:'Left', KeyS:'Back', KeyD:'Right',
  ShiftLeft:'Sprint', Space:'Jump / drop', KeyC:'Crouch', KeyX:'Shoulder',
  KeyF:'Interact', KeyR:'Reload', KeyE:'Ability', KeyQ:'Barrier',
  Digit1:'Primary', Digit2:'Secondary', Digit3:'Melee', Digit4:'Heal',
  KeyV:'Bandage', Tab:'Backpack', KeyM:'Map',
} as const;

type Bindings = Record<string,string>;
const getKey=(bindings:Bindings|undefined,action:string) =>
  Object.keys(bindings ?? {}).find(code=>bindings?.[code]===action) ?? action;

export function keyLabel(bindings:Bindings|undefined,action:string) {
  return getKey(bindings,action).replace(/^(?:Key|Digit)/,'').replace('ShiftLeft','Shift');
}

// Store physical key to action as a permutation. A conflict swaps both actions.
export function rebind(bindings:Bindings={},action:string,code:string):Bindings {
  const previous=getKey(bindings,action);
  if(code===previous)return bindings;
  const next={...bindings,[previous]:bindings[code]??code,[code]:action};
  for(const key in next)if(next[key]===key)delete next[key];
  return next;
}
