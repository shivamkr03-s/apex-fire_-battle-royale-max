# Apex Fire V8.4 GPU Preview
V8.3 Touch Strike gameplay, controls and host package are retained. WebGL2 remains default.
Experimental actual-match scene WebGPU rendering is opt-in using ?renderer=webgpu. It presents the same world, actor transforms, camera, input, physics and authoritative server state where applicable. The WebGPU backend replaces incompatible shader materials with TSL equivalents and uses HDR environmental reflections instead of the legacy planar reflection pass. On unavailable GPU or presentation failure it retains/restores the WebGL2 path. No new gameplay or combat logic.
This is an optional renderer, not proof of universal compatibility or 60 FPS. Test hardware for actual active backend before benchmarking. Existing standalone graphics-lab.html remains separate.

The public PLAY ONLINE entry now navigates to the verified Railway host. Railway uses V8.3 Touch Strike, HTTPS and independent game accounts, persistent /data storage, and a free-limited trial. Public WSS smoke test: two distinct guest connections joined a private authoritative room and started a match. Google OAuth is not configured. No paid plan.
