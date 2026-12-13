# Controls Reference

## Keyboard Controls

| Key | Function | Availability & Notes |
| --- | --- | --- |
| `ArrowLeft` | Rotate selected ring counterclockwise | Active during `PLAYING` unless EMP `SYSTEM LOCKED` is active. Browser page scroll is prevented. |
| `ArrowRight` | Rotate selected ring clockwise | Active during `PLAYING` unless EMP `SYSTEM LOCKED` is active. Browser page scroll is prevented. |
| `ArrowUp` | Select next / outer altitude ring | Active during `PLAYING`. Browser page scroll is prevented. |
| `ArrowDown` | Select previous / inner altitude ring | Active during `PLAYING`. Browser page scroll is prevented. |
| `Space` | Start (`READY`), pause (`PLAYING`), or resume (`PAUSED`) | Blocked from altering ended states (`VICTORY` / `GAME_OVER`). Browser page scroll is prevented. |
| `R` | Restart current level | Works across states; resets score, `3/3` lives, level timer, rings, EMP, hazards, and objectives back to `READY`. |
| `C` | Vent coolant | Levels 6–7 only. Remains functional even during EMP switch-locking. |
| `E` / `Enter` | Confirm optical lock | Levels 5–7 when aperture / thermal optical lock conditions are satisfied. |

## Mouse & Touch/Pointer Controls

- **Ring Selection (`Click`):** Clicking within an altitude ring radius selects that ring; clicking outside the rings does not accidentally change selection.
- **Ring Rotation (`Click + Drag`):** Dragging around the astrolabe center rotates the selected ring smoothly using normalized angles (`0°–360°`). Automatically clears if the window loses focus (`blur`) and is disabled while EMP-locked or outside `PLAYING`.
- **Responsive Coordinates:** Pointer coordinates automatically map from CSS display size to the `1200 × 700` logical canvas coordinate space.

## HTML & Canvas HUD Buttons

- **Verify Readiness (`#btn-standby`):** HTML control panel button to inspect/start readiness.
- **Toggle Lab Grid (`#btn-grid`):** HTML control panel button toggling the background laboratory coordinate grid.
- **In-Canvas Action Controls:** Interactive canvas buttons for Pause/Resume, Restart Level, Vent Coolant (Levels 6–7), Optical Lock Confirmation (Levels 5–7), and Next Level (shown on `VICTORY` for Levels 1–6 only; omitted after Level 7 completion).
