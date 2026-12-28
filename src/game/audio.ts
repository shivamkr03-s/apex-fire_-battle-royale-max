import type { WeaponCategory } from './catalog';
import type {SettingsState} from './types';

export type AmbienceScene = 'quiet' | 'lobby' | 'match';

// Original, deliberately sparse coastal-command score (not sampled from any game).
export const LOBBY_BAR_SECONDS = 3.6;
const CHORDS = [
  [50, 57, 60, 64, 65], [46, 53, 57, 60, 62],
  [43, 50, 53, 57, 58], [48, 55, 58, 62, 64],
  [50, 57, 60, 64, 65], [53, 60, 64, 67, 69],
  [46, 53, 57, 60, 62], [45, 52, 55, 60, 64],
] as const;
const MOTIFS = [
  [69, 72], [], [65, 67], [64], [69, 74], [72], [69], [],
] as const;
export const frequencyOf = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
export function lobbyBar(index: number) {
  const step = Number.isFinite(index) ? Math.trunc(index) : 0;
  const i = (step % CHORDS.length + CHORDS.length) % CHORDS.length;
  return { chord: CHORDS[i], motif: MOTIFS[i] };
}
export const normalizedVolume = (v: number) => Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private masterVol = 0.65;
  private sfxVol = 0.85;
  private musicVol = 0.3;
  private noiseBuffer: AudioBuffer | null = null;
  private breezeBuffer: AudioBuffer | null = null;
  private masterBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private ambienceBus: GainNode | null = null;
  private scene: AmbienceScene = 'quiet';
  private activeScene: AmbienceScene = 'quiet';
  private lobbyLoopTimer: number | null = null;
  private nextBar = 0;
  private barIndex = 0;
  private scheduledVoices = new Set<AudioScheduledSourceNode>();
  private ambienceSources = new Set<AudioScheduledSourceNode>();
  private resumePending = false;
  private gestureBound = false;
  private visibilityBound = false;

  private ensureContext(gesture = false): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx({ latencyHint: 'interactive' });
      } catch {
        try { this.ctx = new AudioCtx(); } catch { return null; }
      }
      const ctx = this.ctx;
      this.masterBus = ctx.createGain();
      this.sfxBus = ctx.createGain();
      this.musicBus = ctx.createGain();
      this.ambienceBus = ctx.createGain();
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -12;
      limiter.knee.value = 18;
      limiter.ratio.value = 4;
      limiter.attack.value = 0.008;
      limiter.release.value = 0.22;
      this.sfxBus.connect(this.masterBus);
      this.musicBus.connect(this.masterBus);
      this.ambienceBus.connect(this.musicBus);
      this.masterBus.connect(limiter).connect(ctx.destination);
      this.updateMix(true);
      const sr = ctx.sampleRate;
      const buf = ctx.createBuffer(1, sr * 0.5, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
      // A small, reusable seamless noise bed; the lowpass/filter creates texture.
      const breeze = ctx.createBuffer(1, sr * 3, sr);
      const bd = breeze.getChannelData(0);
      for (let i = 0; i < bd.length; i++) {
        const taper = Math.min(1, i / (sr * .06), (bd.length - 1 - i) / (sr * .06));
        bd[i] = (Math.random() * 2 - 1) * taper;
      }
      this.breezeBuffer = breeze;
      ctx.addEventListener('statechange', () => {
        if (ctx.state === 'running') this.syncAmbience();
        else {
          this.stopScheduledAmbience();
          this.bindGesture();
        }
      });
    }
    const ctx = this.ctx;
    if (ctx.state !== 'running') {
      this.bindGesture();
      if (!this.resumePending || gesture) {
        this.resumePending = true;
        void ctx.resume().then(() => this.syncAmbience()).catch(() => {}).finally(() => { this.resumePending = false; });
      }
      // Do not queue up gameplay sounds in a suspended mobile browser.
      return null;
    }
    this.unbindGesture();
    return ctx;
  }

  private effectContext(): AudioContext | null {
    return this.masterVol > 0 && this.sfxVol > 0 ? this.ensureContext() : null;
  }

  private unlock = () => {
    this.ensureContext(true);
    this.syncAmbience();
  };

  private bindGesture() {
    if (typeof window === 'undefined' || this.gestureBound || this.muted) return;
    window.addEventListener('pointerup', this.unlock, true);
    window.addEventListener('keydown', this.unlock, true);
    this.gestureBound = true;
  }

  private unbindGesture() {
    if (typeof window === 'undefined' || !this.gestureBound) return;
    window.removeEventListener('pointerup', this.unlock, true);
    window.removeEventListener('keydown', this.unlock, true);
    this.gestureBound = false;
  }

  private onVisibility = () => this.syncAmbience();

  private bindVisibility() {
    if (typeof document === 'undefined' || this.visibilityBound) return;
    document.addEventListener('visibilitychange', this.onVisibility);
    this.visibilityBound = true;
  }

  private updateMix(immediate = false) {
    const ctx = this.ctx;
    if (!ctx || !this.masterBus || !this.musicBus || !this.sfxBus) return;
    const changes = [
      [this.masterBus, this.muted ? 0 : this.masterVol],
      [this.musicBus, this.musicVol],
      [this.sfxBus, this.sfxVol],
    ] as const;
    for (const [node, target] of changes) {
      const now = ctx.currentTime;
      node.gain.cancelScheduledValues(now);
      if (immediate) node.gain.setValueAtTime(target, now);
      else node.gain.setTargetAtTime(target, now, .022);
    }
  }

  private applyMix(master:number,sfx:number,music:number,muted:boolean,gesture=false){
    const wasSilent=this.muted||this.masterVol===0;
    this.masterVol=normalizedVolume(master);
    this.sfxVol=normalizedVolume(sfx);
    this.musicVol=normalizedVolume(music);
    this.muted=muted;
    this.updateMix();
    // A genuine settings interaction can unlock audio after starting muted,
    // while loading saved preferences must never create a context by itself.
    if(gesture&&wasSilent&&!muted&&this.masterVol>0&&(this.sfxVol>0||this.musicVol>0))this.ensureContext(true);
    this.syncAmbience();
  }

  public setMuted(muted: boolean) {
    if(muted!==this.muted)this.applyMix(this.masterVol,this.sfxVol,this.musicVol,muted);
  }
  public isMuted(): boolean { return this.muted; }

  public setVolumes(master: number, sfx: number, music: number) {
    this.applyMix(master,sfx,music,this.muted);
  }

  public applyAudioPreferences(p:Pick<SettingsState,'masterVolume'|'audioMuted'|'sfxVolume'|'bgmVolume'>,gesture=false){
    this.applyMix(p.masterVolume??1,p.sfxVolume,p.bgmVolume,p.audioMuted===true,gesture);
  }

  // Per-voice envelopes are independent of the master/sfx gain, which also
  // means a zero-volume slider can never create an invalid exponential ramp.
  private gainVal(scale: number): number { return scale; }

  public playUiClick() {
    const ctx = this.effectContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.045);
    g.gain.setValueAtTime(this.gainVal(0.16), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g).connect(this.sfxBus!);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playEquip() {
    const ctx = this.effectContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [520, 780].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      g.gain.setValueAtTime(this.gainVal(0.18), now + idx * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.09);
      osc.connect(g).connect(this.sfxBus!);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.1);
    });
  }

  public playGunshot(category: WeaponCategory,distance=0,pan=0,blocked=false) {
    const ctx = this.effectContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const pitchVar = 0.92 + Math.random() * 0.16;

    const space=ctx.createStereoPanner();
    space.pan.value=Math.max(-1,Math.min(1,pan));
    const volume=ctx.createGain();
    volume.gain.value=(blocked?.2:1)/(1+distance*.11);
    const lowpass=ctx.createBiquadFilter();
    lowpass.frequency.value=blocked?420:Math.max(2100,14000-distance*160);
    space.connect(volume).connect(lowpass).connect(this.sfxBus!);
    // Noise crack
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = category === 'sniper' || category === 'shotgun' ? 'lowpass' : 'bandpass';
    filter.frequency.setValueAtTime(
      category === 'smg' ? 2200 * pitchVar : category === 'sniper' ? 950 * pitchVar : 1550 * pitchVar,
      now,
    );
    const ng = ctx.createGain();
    const dur = category === 'sniper' ? 0.24 : category === 'shotgun' ? 0.2 : category === 'smg' ? 0.075 : 0.11;
    ng.gain.setValueAtTime(this.gainVal(category === 'sniper' ? 0.55 : 0.36), now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter).connect(ng).connect(space);
    noise.start(now);
    noise.stop(now + dur);

    // Sub punch
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = category === 'sniper' ? 140 : category === 'shotgun' ? 120 : category === 'smg' ? 240 : 185;
    osc.frequency.setValueAtTime(baseFreq * pitchVar, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + dur * 0.85);
    og.gain.setValueAtTime(this.gainVal(0.4), now);
    og.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.85);
    osc.connect(og).connect(space);
    osc.start(now);
    osc.stop(now + dur);
  }

  public playHitmarker(isHeadshot: boolean) {
    const ctx = this.effectContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = isHeadshot ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(isHeadshot ? 1560 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(isHeadshot ? 2340 : 420, now + 0.07);
    g.gain.setValueAtTime(this.gainVal(isHeadshot ? 0.3 : 0.18), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(g).connect(this.sfxBus!);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playGlooWall() {
    const ctx = this.effectContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.14);
    g.gain.setValueAtTime(this.gainVal(0.32), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g).connect(this.sfxBus!);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playReload() {
    const ctx = this.effectContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.18].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(i === 0 ? 440 : 660, now + offset);
      g.gain.setValueAtTime(this.gainVal(0.12), now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.045);
      osc.connect(g).connect(this.sfxBus!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.05);
    });
  }

  public playFootstep() {
    const ctx = this.effectContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340 + Math.random() * 90, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(this.gainVal(0.08), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    src.connect(filter).connect(g).connect(this.sfxBus!);
    src.start(now);
    src.stop(now + 0.06);
  }

  public playBooyahFanfare(won: boolean) {
    const ctx = this.effectContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = won ? [523.25, 659.25, 783.99, 1046.5] : [392, 349.23, 311.13, 261.63];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.11);
      g.gain.setValueAtTime(this.gainVal(0.24), now + idx * 0.11);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.35);
      osc.connect(g).connect(this.sfxBus!);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.38);
    });
  }

  private track(source: AudioScheduledSourceNode, nodes: AudioNode[], collection: Set<AudioScheduledSourceNode>) {
    collection.add(source);
    source.addEventListener('ended', () => {
      collection.delete(source);
      source.disconnect();
      nodes.forEach(node => node.disconnect());
    }, { once: true });
  }

  private scoreVoice(midi: number, at: number, sustain: number, gain: number, type: OscillatorType, pluck = false) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    const tone = ctx.createBiquadFilter();
    osc.type = type;
    osc.frequency.value = frequencyOf(midi);
    tone.type = 'lowpass';
    tone.frequency.value = pluck ? 1600 : 850;
    tone.Q.value = .35;
    env.gain.setValueAtTime(.0001, at);
    env.gain.exponentialRampToValueAtTime(gain, at + (pluck ? .06 : .85));
    env.gain.exponentialRampToValueAtTime(.0001, at + sustain);
    osc.connect(tone).connect(env).connect(this.ambienceBus!);
    this.track(osc, [tone, env], this.scheduledVoices);
    osc.start(at);
    osc.stop(at + sustain + .02);
  }

  private scheduleBar(at: number) {
    const bar = lobbyBar(this.barIndex++);
    // Gentle low-register bed, slow open-interval string-like pads,
    // and an occasional high shimmer. No recordings or network fetches.
    this.scoreVoice(bar.chord[0], at, LOBBY_BAR_SECONDS + .42, .085, 'sine');
    this.scoreVoice(bar.chord[1], at, LOBBY_BAR_SECONDS + .32, .032, 'triangle');
    bar.chord.slice(2).forEach((n, i) => this.scoreVoice(n, at + i * .06, LOBBY_BAR_SECONDS + .38, .026, 'triangle'));
    bar.motif.forEach((n, i) => this.scoreVoice(n, at + .9 + i * 1.35, 1.18, .042, 'sine', true));
  }

  private scheduleAhead() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.activeScene !== 'lobby' || this.muted) return;
    const now = ctx.currentTime;
    // After a background/throttled callback, resume from now instead of
    // attempting to play every missed bar as a burst.
    if (this.nextBar < now - .35) this.nextBar = now + .08;
    if (this.nextBar < now + .28) {
      this.scheduleBar(this.nextBar);
      this.nextBar += LOBBY_BAR_SECONDS;
    }
  }

  private startBreeze(scene: 'lobby' | 'match') {
    const ctx = this.ctx!;
    if (!this.breezeBuffer) return;
    const noise = ctx.createBufferSource();
    noise.buffer = this.breezeBuffer;
    noise.loop = true;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = scene === 'lobby' ? 380 : 750;
    low.Q.value = .45;
    const high = ctx.createBiquadFilter();
    high.type = 'highpass';
    high.frequency.value = scene === 'lobby' ? 85 : 160;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, ctx.currentTime);
    env.gain.linearRampToValueAtTime(scene === 'lobby' ? .16 : .055, ctx.currentTime + .7);
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = scene === 'lobby' ? .12 : .19;
    const wobble = ctx.createGain();
    wobble.gain.value = scene === 'lobby' ? .055 : .018;
    lfo.connect(wobble).connect(env.gain);
    noise.connect(low).connect(high).connect(env).connect(this.ambienceBus!);
    this.track(noise, [low, high, env], this.ambienceSources);
    this.track(lfo, [wobble], this.ambienceSources);
    noise.start();
    lfo.start();
  }

  private stopScheduledAmbience() {
    if (this.lobbyLoopTimer !== null) {
      if (typeof window !== 'undefined') window.clearInterval(this.lobbyLoopTimer);
      this.lobbyLoopTimer = null;
    }
    if (this.ctx && this.ambienceBus) {
      const now = this.ctx.currentTime;
      const gain = this.ambienceBus.gain;
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(0, now, .016);
      for (const nodes of [this.scheduledVoices, this.ambienceSources]) {
        for (const source of nodes) {
          try { source.stop(now + .07); } catch { /* already stopped */ }
        }
        nodes.clear();
      }
    }
    this.activeScene = 'quiet';
  }

  private syncAmbience() {
    const ctx = this.ctx;
    if (this.muted || this.scene === 'quiet' || (typeof document !== 'undefined' && document.hidden)
      || (this.scene === 'lobby' && (this.musicVol === 0 || this.masterVol === 0))
      || (this.scene === 'match' && (this.sfxVol === 0 || this.masterVol === 0))) {
      this.stopScheduledAmbience();
      this.unbindGesture();
      return;
    }
    if (!ctx || ctx.state !== 'running' || !this.ambienceBus) {
      this.bindGesture();
      return;
    }
    this.unbindGesture();
    if (this.scene === this.activeScene) return;
    this.stopScheduledAmbience();
    const now = ctx.currentTime;
    this.ambienceBus.disconnect();
    // Match wind is an environmental effect, so the SFX slider governs it.
    this.ambienceBus.connect(this.scene === 'lobby' ? this.musicBus! : this.sfxBus!);
    const gain = this.ambienceBus.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(0, now);
    gain.linearRampToValueAtTime(1, now + .25);
    this.activeScene = this.scene;
    this.startBreeze(this.activeScene);
    if (this.activeScene === 'lobby') {
      this.nextBar = now + .09;
      this.scheduleAhead();
      this.lobbyLoopTimer = window.setInterval(() => this.scheduleAhead(), 200);
    }
  }

  public setAmbience(scene: AmbienceScene) {
    this.scene = scene;
    this.bindVisibility();
    this.syncAmbience();
  }

  public startLobbyAmbience() { this.setAmbience('lobby'); }
  public stopLobbyAmbience() { if (this.scene === 'lobby') this.setAmbience('quiet'); }
  public startMatchAmbience() { this.setAmbience('match'); }
  public stopMatchAmbience() { if (this.scene === 'match') this.setAmbience('quiet'); }
}

export const soundEngine = new SoundEngine();
