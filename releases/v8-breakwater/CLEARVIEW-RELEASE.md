# Apex Fire V8.5 ClearView
Mobile feedback from the live Railway-hosted client drove this pass.
* Local eliminations show at most two recent entries with a five-second expiry. Network feed uses at most two entries. Compact subdued zone, timer, bearing, vehicle and banner telemetry; touch actions and vital warnings remain readable.
* Exit Vehicle's small semi-transparent visual retains a 44 CSS pixel minimum hit area.
* Human BR match starts with five Gloo Walls. All three online BR modes start with five, online supply count increased 36 to 108; offline distributed extra pickup sites (up to 160), avoiding occupied sites, terrain cliffs and collision envelopes. Training / CS wall defaults preserved.
* Gait uses travel-linked stance/swing and level-plane two-bone leg solver; understated fictional action-animation follow-through. No change to gameplay rules.
* Original, generated arcade action cues with five variants, short textured impact and diffuse ambience. Existing audio volume, music, spatial playback and voice limits retained.
* Account form explicitly requests a player username (not email), separate game password, and explains Google OAuth is not configured.
* Existing WebGL / experimental WebGPU, HUD custom layouts, modes, online account data and hosting configurations are retained.
Validation: production parse, 2,376 HUD samples, 12,416 motion samples, 200 audio samples, loot regression, existing server and mode tests, 10 WebGPU adapter checks. Actual physical phone and corrected WebGPU lighting performance not measured in this release.
