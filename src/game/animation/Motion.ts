import * as THREE from 'three';

export const movementClips = ['idle', 'stride', 'sprint', 'crouch', 'reload', 'heal'].map((state, i) => {
  const duration = [3.9, .72, .48, 3, 1.4, 2.8][i];
  const times=Array.from({length:17},(_,k)=>duration*k/16);
  const tracks:THREE.KeyframeTrack[]=[];
  function rotate(name:string,pose:(t:number)=>number[]){
    tracks.push(new THREE.QuaternionKeyframeTrack(name+'.quaternion',times,times.flatMap(time=>{
      const [x,y,z]=pose(time/duration*Math.PI*2);
      return new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z)).toArray();
    })));
  }
  rotate('neck',t=>[.017*Math.cos(t)+(i>=4?.19*(1-Math.cos(t)):0),.043*Math.sin(t)*(i===4?4:1),.012*Math.sin(2*t)]);
  for(const side of ['left','right']){
    const s=side==='left'?1:-1;
    rotate(side+'Hand',t=>[.035*Math.cos(t),s*.045*Math.sin(t),i===4&&s>0?.32*(1-Math.cos(t)):0]);
    for(let j=0;j<4;j++)rotate(side+'Grip'+j,t=>[-.23-.032*j+(i>=4?.15:.025)*Math.sin(t+j*.32),0,0]);
    tracks.push(new THREE.VectorKeyframeTrack(side+'Eye.scale',[0,duration*.71,duration*.79,duration*.88,duration],
      [1,1,1,1,1,1,1,i===0?.025:1,1,1,1,1,1,1,1]));
  }
  return new THREE.AnimationClip(state,duration,tracks);
});

// The mixer supplies secondary spine motion. Gait, sights and the arm IK
// layer operate independently on the rotations of the same skeleton.
export class Motion {
  private mixer: THREE.AnimationMixer;
  private action?: THREE.AnimationAction;
  private state = '';
  crouch = 0;
  speed = 0;
  draw = 0;
  constructor(root: THREE.Object3D, private clips = movementClips) {
    this.mixer = new THREE.AnimationMixer(root);
  }
  step(dt: number, crouch: boolean, speed: number, reload: number, heal: number) {
    const state = heal ? 'heal' : reload ? 'reload' : crouch ? 'crouch' : speed > 1.18 ? 'sprint' : speed > .1 ? 'stride' : 'idle';
    if (this.state !== state) {
      const clip = this.clips.find(c => c.name === state) ?? movementClips.find(c => c.name === state)!;
      this.action?.fadeOut(.19);
      this.action = this.mixer.clipAction(clip).reset().fadeIn(.19).play();
      this.state = state;
    }
    this.mixer.update(dt);
    this.crouch = THREE.MathUtils.damp(this.crouch, Number(crouch), 16, dt);
    this.speed = THREE.MathUtils.damp(this.speed, speed, 17, dt);
    this.draw = Math.max(0, this.draw - dt * 3.8);
  }
}
