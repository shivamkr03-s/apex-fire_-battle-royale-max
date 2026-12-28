// Original avatar-gallery choreography. This is a display pose, not a
// simulation stance; the already-existing cosmetic prop transform is reused.
export type GalleryPosture={
  hipX:number; hipYaw:number; hipRoll:number;
  torsoPitch:number; torsoYaw:number; torsoRoll:number;
  headYaw:number; headRoll:number; footPitch:number;
};
export function galleryPosture(time:number):GalleryPosture{
  const t=Number.isFinite(time)?time:0;
  const breathe=Math.sin(t*1.38),settle=Math.sin(t*.57);
  return {
    // A slight asymmetrical weight distribution instead of a stiff mannequin.
    hipX:.026+.009*settle,
    hipYaw:-.065+.022*settle,
    hipRoll:-.034+.009*settle,
    torsoPitch:-.025+.008*breathe,
    torsoYaw:.055+.024*settle,
    torsoRoll:.034-.007*settle,
    headYaw:-.024+.018*Math.sin(t*.73),
    headRoll:.027+.011*settle,
    footPitch:.065+.009*settle,
  };
}

// Small display-only finger silhouette changes for the existing avatar rig.
// The constants are deliberately independent of the selected fictional prop.
export const galleryFingerCurl=(digit:number,segment:number,weight:number)=>
  (digit===0?.16:segment===0?.21:segment===1?.40:.26)*
  (.9+Math.min(4,Math.max(0,digit))*.035)*Math.min(1,Math.max(0,weight));
