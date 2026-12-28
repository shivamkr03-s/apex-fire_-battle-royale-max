// Five preview thumbnails are CPU renders of the game's licensed tactical
// rigs, not external concept images. The live preview shows the chosen outfit.
const atlas='/operator-portraits.jpg';
const previewIds=['phantom','kira','ryder','sora','titan'] as const;
export function operatorPortrait(id:string){const index=previewIds.findIndex(x=>x===id);return index<0?null:{url:atlas,position:(index*25)+'% 50%',index};}
