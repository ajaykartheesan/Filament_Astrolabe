# Gameplay Rules & Mechanics

## Game State Machine

| State | Behavior |
| --- | --- |
| `READY` | Displays initialized astrolabe and HUD; timers, ring drift, EMP, and anode heating remain paused. |
| `PLAYING` | Activates ring rotation, countdown timer, EMP cycles, anode thermal updates, and objective checks. |
| `PAUSED` | Freezes countdown timer, ring drift, EMP timers, anode temperatures, and mission scanning. |
| `VICTORY` | Freezes gameplay and scoring; awards completion bonuses once; unlocks next level (up to Level 7). |
| `GAME_OVER` | Triggered at `0` lives or `00:00` timer; freezes gameplay and scoring; never unlocks the next level. |

## Core Systems

### 1. Altitude Rings & Alignment
- Three concentric tungsten-gold rings have independent starting angles, drift speeds, and target angles.
- Angular wraparound (`0°` / `360°`) is handled automatically.
- Alignment tolerance tightens from `5°` (Levels 1–3) down to `4.2°` (Level 4), `3.6°` (Level 5), `3.5°` (Level 6), and `3.2°` (Level 7).

### 2. Star-Bearing Triangulation
- Fixed star references project bearing lines across the optical chamber based on ring alignment.
- Parallel or near-parallel ray edge cases are guarded against invalid (`NaN`) coordinates.
- Convergence tolerance narrows from `42px` (Level 1) to `18px` (Level 7).

### 3. Optical Aperture (Levels 5 & 7)
- Displays an optical aperture window (`20px` radius in Level 5, `18px` in Level 7).
- Aperture calibration unlocks only after ring alignment is satisfied.
- Once the triangulated intersection sits inside the aperture window, the player must explicitly confirm optical lock (`E`, `Enter`, or HUD button).

### 4. EMP Switch-Locking
- EMP follows `inactive -> warning -> active -> recovery` phases using configurable per-level timings.
- During `active` EMP (`SYSTEM LOCKED`), keyboard ring rotation and mouse dragging are disabled while pause, restart, and coolant venting remain responsive.

### 5. Glass Anodes & Thermal Management
- Glass anodes cycle through heating and cooling states; critical collisions apply a life/time penalty (`5s` time penalty) with a brief invulnerability window to prevent multi-frame damage.
- **Levels 6 & 7** add interactive thermal stabilization:
  - Safe chamber target: `<= 55°C` (held for `4.0s` in Level 6, `4.5s` in Level 7).
  - Overheat threshold: `>= 98°C`.
  - Venting coolant (`C` or `VENT COOLANT`) reduces heat (`-22°C` in Level 6, `-24°C` in Level 7), consumes coolant (`22` units, regenerating at `9.5/s`), and respects a brief cooldown (`1.2s` / `1.15s`). Coolant venting still works during EMP locks.

## Scoring Rules

| Event | Points | Notes |
| --- | --- | --- |
| Ring alignment | `+100` | Awarded once per ring milestone |
| Star triangulation | `+200` | Awarded once per triangulation lock |
| Target detection | `+250` | Awarded once upon valid target lock |
| Aperture lock | `+150` | Levels 5 & 7 optical confirmation |
| Thermal stabilization | `+125` | Levels 6 & 7 sustained safe temperature |
| Thermal optical lock | `+150` | Levels 6 & 7 final lock while thermally safe |
| Efficiency & time bonus | Up to `+150` efficiency, `+1/s` (max `+180`) | Awarded once on level completion |
| Failed attempt penalty | `-25` | Score is clamped so it never goes negative |

## Campaign Progression

- Levels `1–7` unlock strictly in order after completing the preceding sector.
- Restarting (`R` or `RESTART LEVEL`) resets the active level to `READY` without skipping or unlocking later levels.
- Completing Level 7 (`Dawn Apex`) completes the campaign (`7/7`, `DAWN APEX MASTERED`). No Level 8 exists.
