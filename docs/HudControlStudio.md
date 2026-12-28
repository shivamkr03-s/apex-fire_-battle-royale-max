# Apex mobile Control Studio

Open a local match (Training is a convenient option), then use the move icon in the upper-right controls to open **Custom HUD**. The existing engine freezes local match simulation while the editor is active.

The studio provides:

- All 15 existing customizable controls, preserving existing touch behaviors and v1–v4 HUD layouts, including the three independently saved slots and JSON import/export.
- Original smoke-glass circular actions and concise movement, action, utility, and status presentation. Nothing changes game action results.
- Three quick **display-only previews** (Field default, Easy to read, Clear screen). Apply keeps the display settings; Restore Current leaves the saved layout unchanged.
- Direct pointer drag, optional 8 px snapping, 1 px or 4 px nudge, per-control size and opacity, offset readout and one-step undo.
- **Canvas** minimizes the settings panel to keep the field available; **Edit** restores the full panel.
- The editor and touch HUD compute safe rectangles from responsive DOM bounds, keep fixed toolbar controls reachable, and find the nearest free position for dragged/resized controls. Rotation or resizing adjusts only the displayed layout rather than modifying a saved slot; **Keep fitted positions** explicitly saves it. Impossible fits are reported as crowded, and applying a conflicting preview is blocked.
- Rotate or resize mid-drag cancels the transient gesture instead of saving a partial move.

The new geometry tests cover bounds, closest collision-free placement, coordinate reconstruction, unresolved layouts, templates, and all 15 hit rectangles in representative portrait/landscape fixtures. Existing test coverage exercises actual local-match snapshots, saved layouts, touch gestures and freeze/resume behavior. Device-pixel visual checks require a working browser/GPU; the cloud shell browser wrapper was present but its browser executable was not available.

The BR takeoff/descent HUD uses one compact status strip (alive, transport/drop phase, altitude and descent telemetry) instead of duplicate counters and instructions. Exact redundant departure banners are omitted because the accessible Jump and Parachute controls remain visible; important unrelated feedback is retained. Inactive slot names are shortened during flight while the real slots remain actionable; the fuller landed HUD automatically returns.
