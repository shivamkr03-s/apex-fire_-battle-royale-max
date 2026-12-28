import type { WeaponCategory } from './catalog';
import type {SettingsState} from './types';
import { CUE_VARIANTS, renderGameActionCue } from './gameAudioCues';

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
// Distinct original match bed: low-register, sparse and deliberately unintrusive.
export const MATCH_BAR_SECONDS = 4.8;
const MATCH_CHORDS = [[38, 50, 57], [41, 53, 60], [36, 48, 55], [43, 50, 58], [38, 50, 60], [41, 53, 57], [36, 48, 58], [45, 52, 60]] as const;
export function matchBar(index: number) {
  const step = Number.isFinite(index) ? Math.trunc(index) : 0;
  return MATCH_CHORDS[(step % MATCH_CHORDS.length + MATCH_CHORDS.length) % MATCH_CHORDS.length];
}
export const MAX_ACTION_VOICES = 24;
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
  private scoreBus: GainNode | null = null;
  private breezeActive = false;
  private cueBuffers = new Map<string, AudioBuffer>();
  private nextCueVariant = 0;
  private actionVoices = new Set<AudioScheduledSourceNode>();
  private unlocked = false;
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
    if (gesture) this.unlocked = true;
    if (!this.unlocked) { this.bindGesture(); return null; }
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
      this.scoreBus = ctx.createGain();
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -12;
      limiter.knee.value = 18;
      limiter.ratio.value = 4;
      limiter.attack.value = 0.008;
      limiter.release.value = 0.22;
      this.sfxBus.connect(this.masterBus);
      this.musicBus.connect(this.masterBus);
      this.ambienceBus.connect(this.musicBus);
      this.scoreBus.connect(this.musicBus);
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
      if (gesture && (!this.resumePending || ctx.state === 'suspended')) {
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
    return this.masterVol > 0 && this.sfxVol > 0 && !(typeof document !== 'undefined' && document.hidden) ? this.ensureContext() : null;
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

  private onVisibility = () => {
    if (typeof document !== 'undefined' && document.hidden) this.stopActionVoices();
    this.syncAmbience();
  };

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
    this.masterVol=normalizedVolume(master);
    this.sfxVol=normalizedVolume(sfx);
    this.musicVol=normalizedVolume(music);
    this.muted=muted;
    this.updateMix();
    if (this.muted || this.masterVol === 0 || this.sfxVol === 0) this.stopActionVoices();
    // A genuine settings interaction can unlock audio after starting muted,
    // while loading saved preferences must never create a context by itself.
    if(gesture&&!muted&&this.masterVol>0&&(this.sfxVol>0||this.musicVol>0))this.ensureContext(true);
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

  public playGunshot(category: WeaponCategory, distance=0, pan=0, blocked=false) {
    const ctx = this.effectContext();
    if (!ctx) return;
    const d = Number.isFinite(distance) ? Math.max(0, distance) : 0;
    const p = Number.isFinite(pan) ? Math.max(-1, Math.min(1, pan)) : 0;
    // Bound simultaneous game voices even with densely populated bot rounds.
    // Remote action cues may be skipped; nearby player feedback has priority.
    if (this.actionVoices.size >= MAX_ACTION_VOICES) {
      if (d > .5) return;
      const oldest = this.actionVoices.values().next().value;
      if (oldest) { this.actionVoices.delete(oldest); try { oldest.stop(); } catch { /* already ended */ } }
    }
    const variant = this.nextCueVariant++ % CUE_VARIANTS;
    this.nextCueVariant %= CUE_VARIANTS;
    const key = `${category}:${variant}`;
    let cue = this.cueBuffers.get(key);
    if (!cue) {
      const samples = renderGameActionCue(category, ctx.sampleRate, variant);
      cue = ctx.createBuffer(1, samples.length, ctx.sampleRate);
      cue.getChannelData(0).set(samples);
      this.cueBuffers.set(key, cue);
    }
    const source = ctx.createBufferSource();
    source.buffer = cue;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = blocked ? 620 : Math.max(1700, 13000 / (1 + d * .021));
    filter.Q.value = .35;
    const volume = ctx.createGain();
    volume.gain.value = (blocked ? .24 : .85) / (1 + d * .095);
    const stereo = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
    source.connect(filter).connect(volume);
    if (stereo) { stereo.pan.value = p; volume.connect(stereo).connect(this.sfxBus!); }
    else volume.connect(this.sfxBus!);
    this.track(source, stereo ? [filter, volume, stereo] : [filter, volume], this.actionVoices);
    source.start(ctx.currentTime);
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

  private stopActionVoices() {
    for (const voice of this.actionVoices) {
      try { voice.stop(); } catch { /* already ended */ }
    }
    this.actionVoices.clear();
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
    osc.connect(tone).connect(env).connect(this.scoreBus!);
    this.track(osc, [tone, env], this.scheduledVoices);
    osc.start(at);
    osc.stop(at + sustain + .02);
  }

  private scheduleBar(at: number) {
    if (this.activeScene === 'match') {
      const notes = matchBar(this.barIndex++);
      // Sparse low strings/bass and a muted, occasional plucked accent. The
      // restrained voice gains keep action SFX clearly above the score.
      this.scoreVoice(notes[0], at, MATCH_BAR_SECONDS + .3, .043, 'sine');
      this.scoreVoice(notes[1], at + .36, MATCH_BAR_SECONDS + .18, .017, 'triangle');
      this.scoreVoice(notes[2], at + 2.35, .64, .018, 'sine', true);
      return;
    }
    const bar = lobbyBar(this.barIndex++);
    // Original cinematic low strings, warm open-interval pads and soft high
    // shimmers. Voicing is gently staggered for movement, not a static beep.
    this.scoreVoice(bar.chord[0], at, LOBBY_BAR_SECONDS + .52, .088, 'sine');
    this.scoreVoice(bar.chord[1], at + .1, LOBBY_BAR_SECONDS + .31, .040, 'triangle');
    bar.chord.slice(2).forEach((n, i) => this.scoreVoice(n, at + .08 + i * .11, LOBBY_BAR_SECONDS + .35, .030 - i * .003, i === 2 ? 'sine' : 'triangle'));
    bar.motif.forEach((n, i) => this.scoreVoice(n, at + .9 + i * 1.35, 1.18, .038, 'sine', true));
  }

  private scheduleAhead() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.activeScene === 'quiet' || this.muted || this.musicVol === 0 || this.masterVol === 0 || (typeof document !== 'undefined' && document.hidden)) return;
    const now = ctx.currentTime;
    // After background throttling, discard missed bars rather than queuing a
    // burst of audio. Exactly one bar is scheduled per callback.
    if (this.nextBar < now - .35) this.nextBar = now + .08;
    if (this.nextBar < now + .28) {
      this.scheduleBar(this.nextBar);
      this.nextBar += this.activeScene === 'match' ? MATCH_BAR_SECONDS : LOBBY_BAR_SECONDS;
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

  private fadeIn(bus: GainNode) {
    const now = this.ctx!.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setValueAtTime(0, now);
    bus.gain.linearRampToValueAtTime(1, now + .25);
  }

  private fadeOut(bus: GainNode | null, collection: Set<AudioScheduledSourceNode>) {
    if (!this.ctx || !bus) return;
    const now = this.ctx.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setTargetAtTime(0, now, .016);
    for (const source of collection) {
      try { source.stop(now + .07); } catch { /* already stopped */ }
    }
    collection.clear();
  }

  private stopScore() {
    if (this.lobbyLoopTimer !== null) {
      if (typeof window !== 'undefined') window.clearInterval(this.lobbyLoopTimer);
      this.lobbyLoopTimer = null;
    }
    this.fadeOut(this.scoreBus, this.scheduledVoices);
  }

  private stopBreeze() {
    if (!this.breezeActive) return;
    this.fadeOut(this.ambienceBus, this.ambienceSources);
    this.breezeActive = false;
  }

  private stopScheduledAmbience() {
    this.stopScore();
    this.stopBreeze();
    this.activeScene = 'quiet';
  }

  private syncAmbience() {
    const ctx = this.ctx;
    const wantsScore = this.musicVol > 0;
    const wantsBreeze = this.scene === 'lobby' ? this.musicVol > 0 : this.sfxVol > 0;
    if (this.muted || this.scene === 'quiet' || this.masterVol === 0 || (!wantsScore && !wantsBreeze)
      || (typeof document !== 'undefined' && document.hidden)) {
      this.stopScheduledAmbience();
      this.unbindGesture();
      return;
    }
    if (!ctx || ctx.state !== 'running' || !this.ambienceBus || !this.scoreBus) {
      this.bindGesture();
      return;
    }
    this.unbindGesture();
    if (this.scene !== this.activeScene) {
      this.stopScheduledAmbience();
      this.ambienceBus.disconnect();
      this.ambienceBus.connect(this.scene === 'lobby' ? this.musicBus! : this.sfxBus!);
      this.activeScene = this.scene;
      this.barIndex = 0;
    }
    if (wantsBreeze && !this.breezeActive) {
      this.fadeIn(this.ambienceBus);
      this.startBreeze(this.scene);
      this.breezeActive = true;
    } else if (!wantsBreeze) this.stopBreeze();
    if (wantsScore && this.lobbyLoopTimer === null) {
      this.fadeIn(this.scoreBus);
      this.nextBar = ctx.currentTime + .09;
      this.scheduleAhead();
      this.lobbyLoopTimer = window.setInterval(() => this.scheduleAhead(), 200);
    } else if (!wantsScore && this.lobbyLoopTimer !== null) this.stopScore();
  }

  public setAmbience(scene: AmbienceScene) {
    if (scene !== this.scene) this.stopActionVoices();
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
