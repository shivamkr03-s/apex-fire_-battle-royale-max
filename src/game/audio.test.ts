import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SoundEngine, frequencyOf, lobbyBar, normalizedVolume, LOBBY_BAR_SECONDS } from './audio';

test('original eight-bar score loops, is varied and leaves deliberate motif rests', () => {
  const bars = Array.from({ length: 8 }, (_, i) => lobbyBar(i));
  assert.equal(LOBBY_BAR_SECONDS, 3.6);
  assert.deepEqual(lobbyBar(8), bars[0]);
  assert.deepEqual(lobbyBar(-1), bars[7]);
  assert.deepEqual(lobbyBar(NaN), bars[0]);
  assert.ok(new Set(bars.map(b => b.chord.join(','))).size >= 6);
  assert.ok(bars.some(b => b.motif.length === 0));
  assert.ok(bars.flatMap(b => Array.from(b.chord)).every(n => frequencyOf(n) > 80 && frequencyOf(n) < 1000));
  assert.equal(frequencyOf(69), 440);
});

test('volume normalization safely clamps zero, excess and non-finite saved values', () => {
  assert.equal(normalizedVolume(0), 0);
  assert.equal(normalizedVolume(-1), 0);
  assert.equal(normalizedVolume(1.2), 1);
  assert.equal(normalizedVolume(.35), .35);
  assert.equal(normalizedVolume(NaN), 0);
  assert.equal(normalizedVolume(Infinity), 0);
});

class Param {
  value = 0;
  setValueAtTime(v: number) { this.value = v; return this; }
  setTargetAtTime(v: number) { return this.setValueAtTime(v); }
  linearRampToValueAtTime(v: number) { return this.setValueAtTime(v); }
  exponentialRampToValueAtTime(v: number) {
    assert.ok(v > 0 && Number.isFinite(v), 'exponential ramp stays strictly positive');
    return this.setValueAtTime(v);
  }
  cancelScheduledValues() { return this; }
}
class Node extends EventTarget {
  gain = new Param(); frequency = new Param(); Q = new Param();
  threshold = new Param(); knee = new Param(); ratio = new Param(); attack = new Param(); release = new Param();
  connections: Node[] = [];
  started = false;
  stopped = false;
  connect(node: Node) { this.connections.push(node); return node; }
  disconnect() { this.connections = []; }
  start() { this.started = true; }
  stop() { this.stopped = true; }
}
class FakeContext extends EventTarget {
  static instances: FakeContext[] = [];
  state = 'running';
  sampleRate = 1000;
  currentTime = 1;
  destination = new Node();
  gains: Node[] = [];
  sources: Node[] = [];
  constructor() { super(); FakeContext.instances.push(this); }
  resume() { this.state = 'running'; this.dispatchEvent(new Event('statechange')); return Promise.resolve(); }
  createBuffer(_channels: number, n: number) { const data = new Float32Array(n); return { getChannelData: () => data }; }
  createGain() { const n = new Node(); this.gains.push(n); return n; }
  createDynamicsCompressor() { return new Node(); }
  createBiquadFilter() { return new Node(); }
  createBufferSource() { const n = new Node(); this.sources.push(n); return n; }
  createOscillator() { const n = new Node(); this.sources.push(n); return n; }
}
test('gesture unlock, one score scheduler, independent sliders, mute and background cleanup', () => {
  const oldWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const oldDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const timers = new Map<number, () => void>();
  let id = 0;
  const win = Object.assign(new EventTarget(), {
    AudioContext: FakeContext,
    setInterval: (fn: () => void) => { timers.set(++id, fn); return id; },
    clearInterval: (key: number) => timers.delete(key),
  });
  const doc = Object.assign(new EventTarget(), { hidden: false });
  Object.defineProperty(globalThis, 'window', { configurable: true, value: win });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: doc });
  try {
    FakeContext.instances.length = 0;
    const engine = new SoundEngine();
    engine.setVolumes(1, .7, .5);
    engine.startLobbyAmbience();
    assert.equal(FakeContext.instances.length, 0, 'no context on a gesture-less autostart');
    win.dispatchEvent(new Event('pointerup'));
    assert.equal(FakeContext.instances.length, 1);
    const ctx = FakeContext.instances[0];
    assert.equal(timers.size, 1);
    const firstScore = ctx.sources.length;
    assert.ok(firstScore >= 7, 'score and breeze sources created');
    engine.startLobbyAmbience();
    assert.equal(timers.size, 1);
    assert.equal(ctx.sources.length, firstScore);
    engine.setVolumes(1, .7, 0);
    assert.equal(timers.size, 0, 'zero lobby slider stops scheduling');
    assert.ok(ctx.sources.every(n => n.stopped), 'all ambient voices cancelled');
    engine.startMatchAmbience();
    assert.equal(timers.size, 0, 'match ambience does not schedule lobby music');
    assert.ok(ctx.sources.slice(firstScore).some(n => n.started && !n.stopped));
    assert.equal(ctx.gains[3].connections[0], ctx.gains[1], 'match wind uses SFX bus');
    engine.setVolumes(1, 0, .4);
    assert.ok(ctx.sources.every(n => n.stopped));
    const zeroSfxCount = ctx.sources.length;
    engine.playUiClick();
    assert.equal(ctx.sources.length, zeroSfxCount, 'no effect voices at zero SFX');
    engine.startLobbyAmbience();
    assert.equal(timers.size, 1, 'music independently restored');
    assert.equal(ctx.gains[3].connections[0], ctx.gains[2], 'lobby uses music bus');
    engine.setMuted(true);
    assert.equal(ctx.gains[0].gain.value, 0);
    assert.equal(timers.size, 0);
    engine.setMuted(false);
    assert.equal(timers.size, 1);
    doc.hidden = true;
    doc.dispatchEvent(new Event('visibilitychange'));
    assert.equal(timers.size, 0);
    doc.hidden = false;
    doc.dispatchEvent(new Event('visibilitychange'));
    assert.equal(timers.size, 1);
    // Background scheduling never queues missed bars.
    const count = ctx.sources.length;
    ctx.currentTime += 200;
    for (const cb of timers.values()) cb();
    assert.ok(ctx.sources.length - count <= 7, 'only one new bar after a throttled callback');
    engine.stopLobbyAmbience();
    assert.equal(timers.size, 0);
    assert.equal(FakeContext.instances.length, 1);
  } finally {
    if (oldWindow) Object.defineProperty(globalThis, 'window', oldWindow);
    else delete (globalThis as any).window;
    if (oldDocument) Object.defineProperty(globalThis, 'document', oldDocument);
    else delete (globalThis as any).document;
  }
});

test('saved master mute suppresses context and ambience; unmute restores the exact independent mix atomically',()=>{
 const oldWindow=Object.getOwnPropertyDescriptor(globalThis,'window'),oldDocument=Object.getOwnPropertyDescriptor(globalThis,'document');
 const timers=new Map<number,()=>void>();let id=0;
 const win=Object.assign(new EventTarget(),{AudioContext:FakeContext,setInterval:(fn:()=>void)=>{timers.set(++id,fn);return id;},clearInterval:(key:number)=>timers.delete(key)});
 const doc=Object.assign(new EventTarget(),{hidden:false});
 Object.defineProperty(globalThis,'window',{configurable:true,value:win});Object.defineProperty(globalThis,'document',{configurable:true,value:doc});
 try{
  FakeContext.instances.length=0;const engine=new SoundEngine();
  const p={masterVolume:.4,audioMuted:true,sfxVolume:.2,bgmVolume:.8};
  engine.applyAudioPreferences(p);engine.startLobbyAmbience();win.dispatchEvent(new Event('pointerup'));engine.playUiClick();
  assert.equal(FakeContext.instances.length,0,'saved mute creates no context and no effects');
  engine.applyAudioPreferences({...p,audioMuted:false},true);
  const ctx=FakeContext.instances[0];assert.ok(ctx);assert.equal(timers.size,1);
  assert.equal(ctx.gains[0].gain.value,.4);assert.equal(ctx.gains[1].gain.value,.2);assert.equal(ctx.gains[2].gain.value,.8);
  engine.applyAudioPreferences({...p,masterVolume:.6,sfxVolume:.3,bgmVolume:.7});
  assert.equal(engine.isMuted(),true);assert.equal(ctx.gains[0].gain.value,0);assert.equal(ctx.gains[1].gain.value,.3);assert.equal(ctx.gains[2].gain.value,.7);assert.equal(timers.size,0);
  const oldSourceCount=ctx.sources.length;engine.playUiClick();assert.equal(ctx.sources.length,oldSourceCount);
  engine.applyAudioPreferences({...p,masterVolume:.6,sfxVolume:.3,bgmVolume:.7,audioMuted:false},true);
  assert.equal(ctx.gains[0].gain.value,.6);assert.equal(ctx.gains[1].gain.value,.3);assert.equal(ctx.gains[2].gain.value,.7);assert.equal(timers.size,1);
  engine.applyAudioPreferences({...p,masterVolume:0,audioMuted:false});assert.equal(ctx.gains[0].gain.value,0);assert.equal(timers.size,0);
  engine.applyAudioPreferences({...p,masterVolume:.5,audioMuted:false},true);assert.equal(ctx.gains[0].gain.value,.5);assert.equal(timers.size,1);
  engine.stopLobbyAmbience();assert.equal(timers.size,0);assert.equal(FakeContext.instances.length,1);
 }finally{
  if(oldWindow)Object.defineProperty(globalThis,'window',oldWindow);else delete (globalThis as any).window;
  if(oldDocument)Object.defineProperty(globalThis,'document',oldDocument);else delete (globalThis as any).document;
 }
});
