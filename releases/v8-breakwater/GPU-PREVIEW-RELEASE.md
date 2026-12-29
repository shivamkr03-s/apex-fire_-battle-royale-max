# Apex Fire V8.4 GPU Preview
V8.3 Touch Strike gameplay, controls and host package are retained. WebGL2 remains default.
Experimental actual-match scene WebGPU rendering is opt-in using ?renderer=webgpu. It presents the same world, actor transforms, camera, input, physics and authoritative server state where applicable. The WebGPU backend replaces incompatible shader materials with TSL equivalents and uses HDR environmental reflections instead of the legacy planar reflection pass. On unavailable GPU or presentation failure it retains/restores the WebGL2 path. No new gameplay or combat logic.
This is an optional renderer, not proof of universal compatibility or 60 FPS. Test hardware for actual active backend before benchmarking. Existing standalone graphics-lab.html remains separate.

The public PLAY ONLINE entry now navigates to the verified Railway host. Railway uses V8.3 Touch Strike, HTTPS and independent game accounts, persistent /data storage, and a free-limited trial. Public WSS smoke test: two distinct guest connections joined a private authoritative room and started a match. Google OAuth is not configured. No paid plan.

V8.4.1: hardware actual match was active WebGPU with 101–106 sample median FPS at adaptive resolution, including successful Jump and Flux Wall. The first preview emitted cross-instance Three.js light warnings, fixed by temporarily substituting renderer-native light types with the same transforms, targets, color, intensity and shadow settings, then restoring the original lights. Hardware retest required before claiming complete visual parity.
