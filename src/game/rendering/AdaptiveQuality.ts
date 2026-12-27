/** Renderer quality controller. One sample per ~1 s, measured on rendered frames. */
export interface QualityState { slow: number; stable: number; }
export interface QualityResult { state: QualityState; ratio: number; changed: boolean; }
export const initialQualityState = (): QualityState => ({ slow: 0, stable: 0 });
export function adaptRenderQuality(
  state: QualityState, ratio: number, maxRatio: number, meanFrameMs: number, targetFps = 60,
  automatic = true
): QualityResult {
  const unchanged = (s: QualityState): QualityResult => ({ state: s, ratio, changed: false });
  if (!automatic || !Number.isFinite(meanFrameMs) || meanFrameMs <= 0 || !Number.isFinite(maxRatio) || !Number.isFinite(ratio) || ratio <= 0 || maxRatio <= 0) return unchanged(initialQualityState());
  const budget = 1000 / (Number.isFinite(targetFps) && targetFps > 0 ? targetFps : 60);
  const minRatio = Math.min(.65, maxRatio);
  const clamp = (v: number) => Math.max(minRatio, Math.min(maxRatio, v));
  let next = ratio;
  let s = { ...state };
  if (meanFrameMs > budget * 1.25) {
    s.slow++; s.stable = 0;
    if (meanFrameMs > budget * 1.75 || s.slow >= 2) {
      next = clamp(ratio - (meanFrameMs > budget * 1.75 ? .16 : .10));
      s = initialQualityState();
    }
  } else if (meanFrameMs <= budget * 1.08) {
    s.stable++; s.slow = 0;
    if (s.stable >= 4) {
      next = clamp(ratio + .05);
      s = initialQualityState();
    }
  } else { s = initialQualityState(); }
  return { state: s, ratio: next, changed: Math.abs(next - ratio) > 1e-6 };
}
