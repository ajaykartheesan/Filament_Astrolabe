# Testing & Verification

## Verification Scope

Automated verification was performed using Node.js syntax checking (`node --check`) and Node `vm` simulation suites with mocked DOM and HTML5 Canvas 2D contexts. **Live interactive browser testing was not executed in this environment**; manual playtesting in a local browser via HTTP server (e.g. VS Code Live Server or `python -m http.server`) is recommended for visual and input confirmation.

## Syntax Validation

```bash
node --check js/game.js
```

- **Result:** Passed (`exit code 0`).

## Automated Regression Suites

All 10 automated Node `vm` verification scripts executed with zero failures and zero console errors:

| Check | Scope Verified | Result |
| --- | --- | --- |
| `verify_phase25.js` | Full 7-level campaign audit, HUD text bounds, responsive canvas scaling (`1200x700`, `768x448`, `320x187`) | `PHASE25_AUDIT_VERIFIED {"responsiveChecked":["1200x700","768x448","320x187"],"levelsChecked":7,"consoleErrors":0}` (`exit 0`) |
| `verify_phase24.js` | Level 7 (`Dawn Apex`), 4 sequential objectives, thermal + aperture + EMP integration, `7/7` campaign completion, no Level 8 | `PHASE24_VERIFIED {"level7Score":1300,"objectivesCompleted":"4/4","campaignCompleted":true,"completedLevels":"7/7","consoleErrors":0}` (`exit 0`) |
| `verify_phase23.js` | Level 6 (`Sector VI Thermal`), thermal management, coolant resource/cooldown, 3 objectives, Level 7 unlock | `PHASE23_VERIFIED {"level6Score":1291,"objectivesCompleted":"3/3","level7Unlocked":true,"saveRestoreBalanced":true,"consoleErrors":0}` (`exit 0`) |
| `verify_phase22.js` | Level 5 (`Sector V Aperture`), aperture alignment, explicit optical lock, 3 objectives, Level 6 unlock | `PHASE22_VERIFIED {"level5Score":1170,"objectivesCompleted":"3/3","level6Unlocked":true,"saveRestoreBalanced":true,"consoleErrors":0}` (`exit 0`) |
| `verify_phase21.js` | Levels 3 & 4 (`Sector III Drift`, `EMP Interference`), sequential objectives, EMP lock checks, Level 5 unlock | `PHASE21_VERIFIED {"level3Name":"Sector III Drift","level4Name":"EMP Interference","level4Score":1025,"level5Unlocked":true,"consoleErrors":0}` (`exit 0`) |
| `verify_phase20.js` | Levels 1 & 2 (`Dawn Calibration`, `Precision Lock`), progression, restart behavior, Level 3 unlock | `PHASE20_VERIFIED {"level1ScoreExample":1080,"level2Score":1050,"level2TargetsCompleted":"2/2","level3Unlocked":true,"consoleErrors":0}` (`exit 0`) |
| `verify_phase19.js` | Level Management System (`1–7` clamping, sequential unlock, no advance on restart or Game Over) | `PHASE19_VERIFIED {"totalLevels":7,"maxLevelAfterFullRun":7,"saveRestoreBalanced":true,"consoleErrors":0}` (`exit 0`) |
| `verify_phase18.js` | Victory screen, Game Over on timeout/zero lives, post-end score freeze, level restart | `PHASE18_VERIFIED {"victoryScore":1080,"timeoutScore":100,"saveRestoreBalanced":true,"consoleErrors":0}` (`exit 0`) |
| `verify_stabilization.js` | Phase 1–17 stabilization, DOM ID presence (`8` IDs), Canvas `save()`/`restore()` balance, 7-level support | `STABILIZATION_VERIFIED {"domIdsVerified":8,"levelsSupported":7,"saveRestoreBalanced":true}` (`exit 0`) |
| `verify_phase17.js` | Countdown timer, warnings (`60s`/`30s`/`10s`), pause freeze, timeout freeze, reset restoration | `PHASE17_VERIFIED {"postCompletionScore":1080,"postCompletionTime":180,"saveRestoreBalanced":true}` (`exit 0`) |

## Manual Browser Checklist

Run locally over HTTP and verify:
1. Initial `READY` screen displays `FILAMENT ASTROLABE`, HUD panels, and control guide without clipping at desktop and mobile widths.
2. `Space` starts/pauses/resumes gameplay; `ArrowLeft`/`ArrowRight`/`ArrowUp`/`ArrowDown` and mouse click/drag rotate and select rings.
3. Levels `1–7` advance sequentially only upon Victory, `R` restarts the active level cleanly, `C` vents coolant in Levels `6–7`, and `E`/`Enter` confirms optical locks in Levels `5` and `7`.
4. Zero console errors in browser DevTools.
