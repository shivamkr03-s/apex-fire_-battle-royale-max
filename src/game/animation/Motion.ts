import * as THREE from 'three';

export const movementClips = ['idle', 'stride', 'sprint', 'crouch', 'reload', 'heal'].map((state, i) => {
  const duration = [3.9, .72, .48, 3, 1.4, 2.8][i];
  const amplitude = [.01, .018, .023, .012, .008, .013][i];
  return new THREE.AnimationClip(state, duration, [
    new THREE.VectorKeyframeTrack('torso.scale', [0, duration * .44, duration],
      [1, 1, 1, 1 + amplitude, 1 + amplitude, 1 + amplitude, 1, 1, 1], THREE.InterpolateSmooth),
  ]);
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
