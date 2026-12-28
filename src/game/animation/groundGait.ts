// Original, presentation-only gait. Speed is the engine's existing normalized
// movement magnitude; this module never changes simulation velocity or timing.
const clamp=(v:number,min:number,max:number)=>Math.min(max,Math.max(min,Number.isFinite(v)?v:0));
const smooth=(v:number)=>{const t=clamp(v,0,1);return t*t*(3-2*t);};

export function groundCadence(speed:number,crouch:number){
  const move=clamp(speed,0,1.45);
  const weight=smooth(move/.48);
  const run=smooth((move-.83)/.62);
  return Math.PI*2*(weight*.54+move*.94+run*.10)*(1-.16*clamp(crouch,0,1));
}

export function groundGait(phase:number,speed:number,crouch:number,forward=1,strafe=0){
  phase=Number.isFinite(phase)?phase:0;
  crouch=clamp(crouch,0,1);
  const move=clamp(speed,0,1.45);
  const weight=smooth(move/.48);
  const run=smooth((move-.83)/.62)*(1-crouch);
  const f=clamp(forward,-1,1),l=clamp(strafe,-1,1);
  // Direction blends forward/backward strides and lateral steps while keeping
  // their amplitudes bounded during a diagonal input.
  const norm=Math.max(1,Math.hypot(f,l));
  const reach=Math.sin(phase);
  const forwardWeight=Math.abs(f)/norm;
  const legs=([-1,1] as const).map(side=>{
    const swing=Math.max(0, Math.cos(phase)*side);
    // A rounded swing arc brings the shorter leg through rather than keeping
    // a straight knee on the return. Faster gait exaggerates the knee lift.
    const raised=smooth(swing);
    // A small stance flex around contact keeps the legs from looking locked.
    // Side-stepping has a gentler swing than the forward run cycle.
    const load=Math.max(0,-Math.cos(phase)*side);
    const flex=load*load*(.085+.045*run)*weight;
    return {
      hipPitch:-.10-.715*crouch-side*.13*(1-weight*.82)
        - reach*side*(.42+.12*run)*move*f/norm - raised*weight*(.17+.10*forwardWeight+.18*run),
      hipRoll:side*(.128+.05*crouch) - reach*side*.32*move*l/norm,
      knee:.18+1.41*crouch+flex+raised*weight*(.57+.18*forwardWeight+.47*run),
      toe:weight*(raised*(.16+.12*run)-load*.055),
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

/** Cosmetic direction damping only. Keeps reversal/diagonal inputs from
 * snapping the model's hips without changing its simulation position. */
export function blendGroundDirection(previousForward:number,previousStrafe:number,forward:number,strafe:number,dt:number){
  const f=clamp(forward,-1,1),s=clamp(strafe,-1,1),norm=Math.max(1,Math.hypot(f,s));
  const blend=1-Math.exp(-12*clamp(dt,0,.08));
  return {forward:clamp(previousForward,-1,1)+(f/norm-clamp(previousForward,-1,1))*blend,
    strafe:clamp(previousStrafe,-1,1)+(s/norm-clamp(previousStrafe,-1,1))*blend};
}
