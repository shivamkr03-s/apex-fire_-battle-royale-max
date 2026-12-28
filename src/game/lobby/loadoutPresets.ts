import {CHARACTERS} from '../catalog/characters';
import {OUTFIT_BUNDLES} from '../catalog/outfits';
import {WEAPONS} from '../catalog/weapons';
import {PETS} from '../catalog/lobby';

export type CosmeticPatch={characterId?:string;outfitId?:string;petId?:string;weaponId?:string};
export type LoadoutKit=Required<CosmeticPatch>;
export const LOADOUT_STORAGE_KEY='apex.presets';
type KitStorage=Pick<Storage,'getItem'|'setItem'>;
export function loadPresets(storage?:Pick<KitStorage,'getItem'>):Record<string,LoadoutKit>{
 try{
  const stored=JSON.parse((storage??localStorage).getItem(LOADOUT_STORAGE_KEY)||'{}');
  if(!stored||typeof stored!=='object')return {};
  const kits:Record<string,LoadoutKit>={};
  for(const slot of ['1','2','3']){
   const kit=stored[slot];
   if(kit&&CHARACTERS.some(x=>x.id===kit.characterId)&&OUTFIT_BUNDLES.some(x=>x.id===kit.outfitId)&&
    PETS.some(x=>x.id===kit.petId)&&WEAPONS.some(x=>x.id===kit.weaponId)){
    kits[slot]={characterId:kit.characterId,outfitId:kit.outfitId,petId:kit.petId,weaponId:kit.weaponId};
   }
  }
  return kits;
 }catch{return {};}
}
export function persistPresets(kits:Record<string,LoadoutKit>,storage?:Pick<KitStorage,'setItem'>):boolean{
 try{(storage??localStorage).setItem(LOADOUT_STORAGE_KEY,JSON.stringify(kits));return true;}
 catch{return false;}
}
