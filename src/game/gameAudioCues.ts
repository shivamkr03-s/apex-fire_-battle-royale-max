import type { WeaponCategory } from './catalog';

/** Original stylized game audio, synthesized into a reusable mono cue. These
 * are aesthetic presets for fictional inventory categories, not recordings. */
const CUES: Record<WeaponCategory, { duration: number; brightness: number; body: number; heft: number }> = {
  rifle: {duration: .31, brightness: 1, body: .042, heft: .88},
  marksman: {duration: .37, brightness: .94, body: .052, heft: .94},
  smg: {duration: .24, brightness: 1.2, body: .028, heft: .74},
  shotgun: {duration: .43, brightness: .77, body: .068, heft: 1},
  sniper: {duration: .48, brightness: .81, body: .078, heft: 1},
  pistol: {duration: .27, brightness: 1.14, body: .035, heft: .77},
  melee: {duration: .23, brightness: .72, body: .044, heft: .48},
};
export const CUE_VARIANTS = 3;

export function renderGameActionCue(category: WeaponCategory, sampleRate: number, variant = 0): Float32Array {
  const sr = Number.isFinite(sampleRate) ? Math.max(1000, Math.min(192000, Math.round(sampleRate))) : 48000;
  const style = CUES[category] ?? CUES.rifle;
  const variantId = Number.isFinite(variant) ? (Math.trunc(variant) % CUE_VARIANTS + CUE_VARIANTS) % CUE_VARIANTS : 0;
  const samples = new Float32Array(Math.ceil(sr * style.duration));
  let seed = (0x8c243d17 ^ (Object.keys(CUES).indexOf(category) + 11) * 65537 ^ (variantId + 1) * 0x2371) >>> 0;
  const rand = () => {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    return (seed >>> 0) / 0x80000000 - 1;
  };
  const coeff = (hz: number) => 1 - Math.exp(-2 * Math.PI * Math.min(sr * .45, hz) / sr);
  const dark = coeff(120), middle = coeff(850), bright = coeff(6100 * style.brightness);
  let bass = 0, mids = 0, top = 0, peak = 0;
  const reflectionA = Math.round(sr * (.062 + variantId * .004));
  const reflectionB = Math.round(sr * (.137 + variantId * .007));
  for (let i = 0; i < samples.length; i++) {
    const t = i / sr;
    const n = rand();
    bass += dark * (n - bass); mids += middle * (n - mids); top += bright * (n - top);
    const attack = Math.min(1, t / .0011);
    const fade = Math.max(0, Math.min(1, (style.duration - t) / .028));
    // A short bright snap, irregular rich impact and a soft environmental tail.
    // No long synth note: the sound is transient, with decaying texture.
    const snap = (top - mids * .42) * Math.exp(-t / .0045) * .83 * style.brightness;
    const thud = (mids * .83 + bass * 1.65) * Math.exp(-t / style.body) * style.heft;
    const warm = Math.sin(Math.PI * 2 * (68 + variantId * 5) * t + .1)
      * Math.exp(-t / (style.body * .63)) * .17 * style.heft;
    const air = (mids * .65 + top * .22) * Math.exp(-t / .10) * .19;
    const reflections = (i >= reflectionA ? samples[i - reflectionA] * .087 : 0)
      + (i >= reflectionB ? samples[i - reflectionB] * .034 : 0);
    const value = (category === 'melee' ? (air + thud * .46) * Math.sin(Math.PI * Math.min(1, t / .19))
      : (snap + thud + warm + air) * attack) * fade + reflections * fade;
    // Smooth saturation avoids hard digital clipping in dense action scenes.
    samples[i] = Math.tanh(value * 1.35);
    peak = Math.max(peak, Math.abs(samples[i]));
  }
  const scale = (category === 'melee' ? .52 : .88) / Math.max(.18, peak);
  for (let i = 0; i < samples.length; i++) samples[i] *= scale;
  samples[0] = samples[samples.length - 1] = 0;
  return samples;
}
