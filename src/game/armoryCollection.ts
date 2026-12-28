import type {WeaponCategory,WeaponDef} from './catalog';
export type ArmoryFilter='all'|'evo'|WeaponCategory;
export function filterArmory(items:ReadonlyArray<WeaponDef>,filter:ArmoryFilter,query=''):WeaponDef[]{
  const words=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return items.filter(item=>{
    if(filter==='evo'&&!item.isEvo)return false;
    if(filter!=='all'&&filter!=='evo'&&item.category!==filter)return false;
    const searchable=[item.name,item.skinName,item.category,item.rarity,item.isEvo?'evo':'',cosmeticFinishLabel(item)].join(' ').toLowerCase();
    return words.every(word=>searchable.includes(word));
  });
}
export function armoryLevels(item:WeaponDef,owned:number|undefined,preview:number|null){
  const max=item.isEvo?Math.max(1,item.maxEvoLevel):1;
  const clamp=(level:number|undefined)=>Math.max(1,Math.min(max,Number.isFinite(level)?Math.round(level!):1));
  const current=clamp(owned);
  const inspected=preview===null?current:clamp(preview);
  return {current,inspected,max,previewOnly:inspected!==current};
}
export function cosmeticFinishLabel(item:WeaponDef){
  if(item.id==='scythe_grim')return 'Astral amethyst exhibition finish · preview only';
  if(item.isEvo)return 'Luminous collector finish';
  if(item.rarity==='artifact')return 'Collector alloy finish';
  if(item.rarity==='mythic')return 'Satin alloy finish';
  return 'Classic brushed finish';
}
