# Coastal Command — launch experience

This upgrade replaces the generic title and "loading map" screen with a cohesive original title, destination briefing and device-preferences panel. The 3D title/lobby scene and gameplay renderer remain unchanged.

- Title and match preparation show the actual selected route, mode, control scheme and graphics preference, without implying that those settings are the current measured device capability.
- Local bot play is clearly marked; there is no alleged online matchmaking or fake user count.
- The loading briefing receives a deliberate opportunity to paint before the expensive synchronous world constructor starts. It is indeterminate because there is no instrumented per-asset denominator; the first actual game-state snapshot removes it.
- While preparation is visible, Return to lobby avoids gameplay; Retry on Low applies the existing graphics preference, preset resolution and 30 FPS cap without resetting profile, controls or audio. JavaScript world construction is synchronous; these buttons cannot interrupt a blocked main thread. They operate when the browser can process events. The existing startup/WebGL error boundary still handles thrown renderer errors.
- Settings display the current quality/control selection and keep existing audio, keyboard binding, camera, rendering and accessibility preferences. Low is a performance preference, not a promise of a measured framerate.
- Layout adapts to small portrait and short landscape screens, with reduced-motion support, focus-visible styles and accessible text/status.

Verification: launch markup, selected route and device preference data, loading semantics/fallback controls, existing graphics recovery and settings sanitization tests; TypeScript; portable and split web builds. No physical device/browser timing or screenshot is claimed from these server-rendered tests.
