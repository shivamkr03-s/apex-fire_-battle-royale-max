# Apex Fire · Rift Gauntlet — challenge edition

This entry is a distinct play flow within the existing Apex Fire project. It is not
a rename of the battle-royale screen: it builds on the original Monster Rift
arena, introducing two playable contracts, a skill-scored five-stage run,
per-device personal bests, and a playable compatibility renderer using the same
simulation. The previous BR, CS, lobby and online features remain available in
the existing release. The competition link is the dedicated `/challenge.html`
entry, without login, personal information fields, real-money transactions, or
graphic injury effects. The score is local, not an online leaderboard.

## Play
- Clear all five stages and defeat the Sovereign; survive telegraphed elemental
  attacks.
- WASD/arrows or joystick; Q/fire, E/lightning, R/shield, Space/dodge.
- A last-second dodge charges lightning, which can break the Sovereign's guard.
- Expedition is the base difficulty; Tempest increases enemy HP and damage and
  reduces inter-level recovery in exchange for a 1.35x score multiplier.
- Score rewards enemies defeated, levels cleared, timed dodges, shield counters
  and completion; damage costs points. A successful run also earns a time bonus.
- Restart and retry work without signing in. For a browser that cannot initialize
  WebGL2, the same state machine is playable via the labeled Canvas 2D mode.
- Recommended: browser with WebGL2 and hardware acceleration, desktop keyboard or
  phone touch. No install. Audio is optional and disabled by default on this entry.

## Rights and credits
No third-party assets were added. Challenge rendering uses the existing credited
original Apex Fire operator, original monster/arena models and effects,
Poly Haven Red Sandstone Wall and Rock Face 02 (CC0), and Three.js (MIT).
See the full ASSET_CREDITS.md, MONSTER-RIFT-RELEASE.md, graphics-lab-three-MIT.txt
and field-operator-MIT.txt. No commercial game models, graphics or recordings are
newly imported. The contest author must confirm their actual rights and creation
history; this documentation does not assert competition eligibility or ranking.

## Verification
`node rift-rules-test.mjs` and `node challenge-test.mjs` exercise bounds,
cooldowns, dodge, enemy damage, standard and Tempest five-level clears by
ordinary simulated input, defeat, deterministic scoring and replay state reset.
`python build.py`, `python validate.py`, and
`python publish_static.py /tmp/apex-static` preserve the existing game bundle.
