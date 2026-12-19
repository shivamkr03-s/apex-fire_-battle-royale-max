import type { WeaponCategory } from './catalog';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private masterVol = 0.65;
  private sfxVol = 0.85;
  private musicVol = 0.3;
  private noiseBuffer: AudioBuffer | null = null;
  private lobbyLoopTimer: number | null = null;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      // Build reusable white noise buffer
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sr * 0.5, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) this.stopLobbyAmbience();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolumes(master: number, sfx: number, music: number) {
    this.masterVol = Math.max(0, Math.min(1, master));
    this.sfxVol = Math.max(0, Math.min(1, sfx));
    this.musicVol = Math.max(0, Math.min(1, music));
  }

  private gainVal(scale: number): number {
    return this.masterVol * this.sfxVol * scale;
  }

  public playUiClick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.045);
    g.gain.setValueAtTime(this.gainVal(0.16), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playEquip() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [520, 780].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      g.gain.setValueAtTime(this.gainVal(0.18), now + idx * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.09);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.1);
    });
  }

  public playGunshot(category: WeaponCategory,distance=0,pan=0,blocked=false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const pitchVar = 0.92 + Math.random() * 0.16;

    const space=ctx.createStereoPanner();
    space.pan.value=Math.max(-1,Math.min(1,pan));
    const volume=ctx.createGain();
    volume.gain.value=(blocked?.2:1)/(1+distance*.11);
    const lowpass=ctx.createBiquadFilter();
    lowpass.frequency.value=blocked?420:Math.max(2100,14000-distance*160);
    space.connect(volume).connect(lowpass).connect(ctx.destination);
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
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = isHeadshot ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(isHeadshot ? 1560 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(isHeadshot ? 2340 : 420, now + 0.07);
    g.gain.setValueAtTime(this.gainVal(isHeadshot ? 0.3 : 0.18), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playGlooWall() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.14);
    g.gain.setValueAtTime(this.gainVal(0.32), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playReload() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.18].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(i === 0 ? 440 : 660, now + offset);
      g.gain.setValueAtTime(this.gainVal(0.12), now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.045);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.05);
    });
  }

  public playFootstep() {
    const ctx = this.ensureContext();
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
    src.connect(filter).connect(g).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.06);
  }

  public playBooyahFanfare(won: boolean) {
    const ctx = this.ensureContext();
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
      osc.connect(g).connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.38);
    });
  }

  public startLobbyAmbience() {
    if (this.lobbyLoopTimer !== null || this.muted) return;
    const playBar = () => {
      if (this.muted) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const chord = [146.83, 220.0, 261.63]; // Dm7 warm desert theme
      chord.forEach((f) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now);
        const vol = this.masterVol * this.musicVol * 0.045;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(vol, now + 0.4);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
        osc.connect(g).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 2.5);
      });
    };
    this.lobbyLoopTimer = window.setInterval(playBar, 2800);
  }

  public stopLobbyAmbience() {
    if (this.lobbyLoopTimer !== null) {
      clearInterval(this.lobbyLoopTimer);
      this.lobbyLoopTimer = null;
    }
  }
}

export const soundEngine = new SoundEngine();
