/** Original fictional collection items. This list contains cosmetics only. */
export const BARRIER_SKINS=[
  {id:'standard',name:'Flux Vanguard',subtitle:'Service issue',description:'Recessed alloy panels with a clear team-coloured insignia.',finish:'Satin alloy',colors:['#243c48','#75cfdd','#38bada']},
  {id:'glacial_crest',name:'Glacial Crest',subtitle:'Crystal atelier',description:'Faceted frost-blue plates, sculpted translucent-look highlights and luminous fracture inlays.',finish:'Opaque crystalline ceramic',colors:['#183c54','#93cfed','#d0eefc']},
  {id:'solar_obsidian',name:'Solar Obsidian',subtitle:'Forged atelier',description:'Obsidian-like geometric plates under weathered bronze ribs, with a gentle molten-colour pulse.',finish:'Burnished black alloy',colors:['#171e29','#c18d54','#f3b363']},
] as const;
export type BarrierSkinId=typeof BARRIER_SKINS[number]['id'];
export const normalizeBarrierSkin=(id:unknown):BarrierSkinId=>
  BARRIER_SKINS.find(s=>s.id===id)?.id??'standard';
export const barrierSkin=(id:unknown)=>BARRIER_SKINS.find(s=>s.id===normalizeBarrierSkin(id))!;
