# Filament Astrolabe

**Game ID:** G1351  
**Category:** 2D Strategy Puzzle Game  
**Difficulty:** Hard (7-Level Progressive Campaign)  
**Technology:** HTML5, CSS3, Vanilla JavaScript (zero frameworks or external dependencies)

## Overview

**Filament Astrolabe** ("Triangulate Star Bearings Before Dawn") is a vacuum-laboratory precision strategy puzzle game built on a responsive `1200 × 700` HTML5 Canvas. Calibrate three independently rotating tungsten-gold altitude rings, triangulate star bearings onto concealed celestial targets, manage optical apertures, survive periodic EMP switch-locks, and regulate overheating glass anodes before the countdown timer reaches zero.

## Core Gameplay

- **Story & Objective:** Complete a seven-sector astronomical calibration campaign before dawn. Each sector introduces tighter tolerances, faster ring drift, sequential mission objectives, and escalating laboratory hazards.
- **Ring Alignment:** Rotate three concentric altitude rings into their target angular windows (ranging from `5°` in Level 1 down to `3.2°` in Level 7) using keyboard or mouse drag controls.
- **Star-Bearing Triangulation:** Aligning the rings steers bearing lines from fixed reference stars toward a convergence point inside the optical chamber.
- **Aperture Alignment (Levels 5 & 7):** Once rings are aligned, steer the triangulated intersection into the active optical aperture window and explicitly confirm the optical lock.
- **EMP Interference:** Periodic electromagnetic pulses issue a visible warning before temporarily locking ring rotation and drag controls until recovery completes.
- **Thermal Management & Anode Hazards:** Glass anodes around the chamber heat toward critical temperatures (`98°C` overheat threshold). Touching critical anodes damages lives/timer, while Levels 6–7 require active coolant venting to hold chamber temperatures in the safe `<=55°C` range.
- **Victory & Game Over:** Complete all sequential objectives in a level to reach Victory (unlocking the next sector up to `7/7`, ending with `DAWN APEX MASTERED` on Level 7). Running out of time (`00:00`) or losing all `3` lives triggers Game Over without advancing campaign progression.

> For detailed mechanics and rules, see [docs/GAMEPLAY.md](docs/GAMEPLAY.md).

## Controls Summary

| Input | Action |
| --- | --- |
| `Left` / `Right` Arrow | Rotate selected altitude ring |
| `Up` / `Down` Arrow | Select previous / next altitude ring |
| `Space` | Start, pause, or resume gameplay |
| `R` | Reset current level (without skipping levels) |
| `C` | Vent coolant when available (Levels 6–7) |
| `E` / `Enter` | Confirm optical lock when valid (Levels 5–7) |
| `Mouse Click` | Select an altitude ring or interact with HUD buttons |
| `Mouse Drag` | Rotate the selected altitude ring |
| HUD Buttons | `Verify Readiness`, `Toggle Lab Grid`, plus canvas HUD pause, restart, cooling, and confirmation controls |

> For full control behavior and state rules, see [docs/CONTROLS.md](docs/CONTROLS.md).

## Campaign Levels

| Level | Name | Difficulty | Key Focus |
| --- | --- | --- | --- |
| 1 | Dawn Calibration | Easy | Core ring alignment & basic triangulation (`1` objective) |
| 2 | Precision Lock | Medium | Faster drift, tighter triangulation (`2` objectives) |
| 3 | Sector III Drift | Hard | High ring drift & tighter convergence (`2` objectives) |
| 4 | EMP Interference | Advanced | Frequent EMP lock cycles & tighter tolerances (`2` objectives) |
| 5 | Sector V Aperture | Expert | Active optical aperture window & manual lock confirmation (`3` objectives) |
| 6 | Sector VI Thermal | Master | Interactive coolant management & sustained thermal lock (`3` objectives) |
| 7 | Dawn Apex | Grandmaster | Combined thermal stabilization, aperture targeting & EMP (`4` objectives) |

## How to Run Locally

Because modern browsers serve assets cleanly over HTTP, run the project using a local static server from the `Filament_Astrolabe/` root directory:

- **VS Code Live Server:** Open `Filament_Astrolabe/` in VS Code, right-click `index.html`, and choose **Open with Live Server**.
- **Python HTTP Server:**
  ```bash
  python -m http.server 8080
  ```
  Then open `http://localhost:8080` in your browser.
- **Node.js Static Server:**
  ```bash
  npx serve .
  ```

## Project Structure

```text
Filament_Astrolabe/
├── assets/
│   ├── audio/          # Reserved audio asset directory
│   └── images/         # Reserved image asset directory
├── css/
│   └── style.css       # Vacuum-laboratory UI, HUD cards, canvas framing, responsive breakpoints
├── docs/
│   ├── CONTROLS.md     # Detailed keyboard, mouse, and HUD control reference
│   ├── GAMEPLAY.md     # Mechanics, scoring, hazards, and 7-level rules
│   └── TESTING.md      # Verification scope, Node VM test suites, and results
├── js/
│   └── game.js         # Core engine, rendering, state machine, level configs, hazards, HUD
├── .gitignore          # OS and editor exclusions
├── index.html          # Main HTML5 layout, HUD elements, controls panel, canvas mount
└── README.md           # Project overview and setup guide
```

## Development & Testing

The project was built iteratively across 25 planned development phases using only vanilla HTML5, CSS3, and JavaScript. Automated verification was performed with `node --check js/game.js` and Node `vm` simulation suites covering Phases 17–25 and stabilization checks (campaign progression `1/7` through `7/7`, timer/scoring locks, EMP/anode/thermal/aperture rules, and `1200x700` / `768x448` / `320x187` responsive layouts). Interactive browser verification should be performed manually via a local HTTP server.

> See [docs/TESTING.md](docs/TESTING.md) for exact verification commands and recorded test outcomes.
