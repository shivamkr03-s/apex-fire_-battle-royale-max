// Original, presentation-only gait. Speed is the engine's existing normalized
// movement magnitude; this module never changes simulation velocity or timing.
const clamp=(v:number,min:number,max:number)=>Math.min(max,Math.max(min,v));
const smooth=(v:number)=>{const t=clamp(v,0,1);return t*t*(3-2*t);};

export function groundCadence(speed:number,crouch:number){
  const move=clamp(speed,0,1.45);
  const weight=smooth(move/.48);
  return Math.PI*2*(weight*.68+move*.92)*(1-.16*crouch);
}

export function groundGait(phase:number,speed:number,crouch:number,forward=1,strafe=0){
  const move=clamp(speed,0,1.45);
  const weight=smooth(move/.48);
  const run=smooth((move-.83)/.62)*(1-crouch);
  const f=clamp(forward,-1,1),l=clamp(strafe,-1,1);
  // Direction blends forward/backward strides and lateral steps while keeping
  // their amplitudes bounded during a diagonal input.
  const norm=Math.max(1,Math.hypot(f,l));
  const reach=Math.sin(phase);
  const legs=([-1,1] as const).map(side=>{
    const swing=Math.max(0, Math.cos(phase)*side);
    // A rounded swing arc brings the shorter leg through rather than keeping
    // a straight knee on the return. Faster gait exaggerates the knee lift.
    const raised=swing*swing;
    return {
      hipPitch:-.10-.715*crouch-side*.13
        - reach*side*(.42+.12*run)*move*f/norm - raised*weight*(.27+.19*run),
      hipRoll:side*(.128+.05*crouch) - reach*side*.32*move*l/norm,
      knee:.18+1.41*crouch+raised*weight*(.75+.47*run),
      toe:raised*weight*(.18+.12*run),
    };
  });
  return {
    legs, run, weight, reach,
    // Pelvis follows the supporting side; counter-roll belongs to the torso.
    sway:.021*reach*weight*(1-.4*crouch),
    hipRoll:.022*reach*weight*(1-.45*crouch),
    hipYaw:.082*reach*weight*(1-.35*run),
  };
}
