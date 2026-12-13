(() => {
    'use strict';

    /**
     * Supported lifecycle states for Filament Astrolabe.
     */
    const GAME_STATUS = Object.freeze({
        READY: 'READY',
        PLAYING: 'PLAYING',
        PAUSED: 'PAUSED',
        LEVEL_COMPLETED: 'LEVEL_COMPLETED',
        GAME_OVER: 'GAME_OVER',
        VICTORY: 'VICTORY'
    });

    /**
     * Supported mission objective lifecycle states.
     */
    const OBJECTIVE_STATUS = Object.freeze({
        LOCKED: 'LOCKED',
        ACTIVE: 'ACTIVE',
        COMPLETED: 'COMPLETED',
        FAILED: 'FAILED'
    });

    /**
     * Supported EMP hazard lifecycle states.
     */
    const EMP_STATUS = Object.freeze({
        INACTIVE: 'INACTIVE',
        WARNING: 'WARNING',
        ACTIVE: 'ACTIVE',
        RECOVERY: 'RECOVERY'
    });

    /**
     * Supported overheating glass anode hazard states.
     */
    const ANODE_STATUS = Object.freeze({
        NORMAL: 'NORMAL',
        HEATING: 'HEATING',
        CRITICAL: 'CRITICAL',
        COOLDOWN: 'COOLDOWN'
    });

    /**
     * Supported optical aperture calibration lifecycle states (Level 5+).
     */
    const APERTURE_STATUS = Object.freeze({
        DISABLED: 'DISABLED',
        SEALED: 'SEALED',
        ACTIVE: 'ACTIVE',
        OUTSIDE: 'OUTSIDE',
        ALIGNED: 'ALIGNED',
        LOCKED: 'LOCKED'
    });

    /**
     * Supported chamber thermal management states (Level 6+).
     */
    const THERMAL_STATUS = Object.freeze({
        DISABLED: 'DISABLED',
        SAFE: 'SAFE',
        WARNING: 'WARNING',
        CRITICAL: 'CRITICAL',
        OVERHEATED: 'OVERHEATED'
    });

    /**
     * Supported countdown timer warning thresholds.
     */
    const TIMER_WARNING_LEVEL = Object.freeze({
        NONE: 'NONE',
        WARN_60: 'WARN_60',
        WARN_30: 'WARN_30',
        CRITICAL_10: 'CRITICAL_10',
        EXPIRED: 'EXPIRED'
    });

    /**
     * Centralized immutable game configuration (Game ID: G1351).
     * Kept strictly separate from mutable runtime gameState.
     */
    const GAME_CONFIG = Object.freeze({
        gameId: 'G1351',
        gameName: 'Filament Astrolabe',
        category: 'Strategy',
        difficulty: 'Hard',
        totalLevels: 7,
        initialLevel: 1,
        initialScore: 0,
        initialTimerSeconds: 180,
        timer: Object.freeze({
            defaultLimitSeconds: 180,
            maxTimerSeconds: 300,
            warning60Seconds: 60,
            warning30Seconds: 30,
            warning10Seconds: 10,
            completionBonusPerSec: 1,
            maxCompletionBonus: 180,
            hazardTimePenaltySeconds: 5
        }),
        maxLives: 3,
        initialTargets: 3,
        initialSelectedRing: 0,
        manualRotationSpeed: 1.8,
        alignmentToleranceDeg: 5,
        alignmentToleranceRad: (5 * Math.PI) / 180,
        triangulationTolerancePx: 38,
        triangulationWarnPx: 75,
        targetDetectionTolerancePx: 38,
        targetDetectionBonus: 250,
        scoring: Object.freeze({
            ringAlignmentPoints: 100,
            triangulationPoints: 200,
            targetDetectionPoints: 250,
            apertureLockPoints: 150,
            thermalStabilizationPoints: 125,
            thermalLockPoints: 150,
            maxEfficiencyBonus: 150,
            failedAttemptPenalty: 25,
            feedbackDuration: 2.5
        }),
        emp: Object.freeze({
            initialDelaySeconds: 18,
            cooldownSeconds: 24,
            warningDuration: 4,
            activeDuration: 5,
            recoveryDuration: 2.5
        }),
        anodes: Object.freeze({
            ambientTemp: 25,
            heatingThresholdTemp: 60,
            criticalTemp: 100,
            maxTemp: 120,
            criticalDuration: 5.5,
            coolingRatePerSec: 22,
            invulnerabilityDuration: 2.5,
            scorePenalty: 50,
            hazardRadius: 24,
            warningRadius: 50
        }),
        logicalWidth: 1200,
        logicalHeight: 700,
        minorGridStep: 40,
        majorGridStep: 160,
        colors: Object.freeze({
            voidBlack: '#02050b',
            deepSpace: '#040914',
            deepNavy: '#071122',
            chamberNavy: '#0c1b33',
            panelDark: '#060e1c',
            panelSurface: 'rgba(10, 22, 42, 0.72)',
            panelBevel: 'rgba(56, 232, 255, 0.16)',
            minorGridLine: 'rgba(56, 232, 255, 0.05)',
            majorGridLine: 'rgba(56, 232, 255, 0.11)',
            axisLine: 'rgba(56, 232, 255, 0.22)',
            cyan: '#38e8ff',
            cyanSoft: 'rgba(56, 232, 255, 0.45)',
            cyanDim: 'rgba(56, 232, 255, 0.2)',
            tungstenGold: '#ffbe4d',
            tungstenCore: '#ffe6a8',
            tungstenDim: 'rgba(255, 190, 77, 0.3)',
            alignedGreen: '#3dff9e',
            alignedGlow: 'rgba(61, 255, 158, 0.38)',
            warnRed: 'rgba(255, 107, 87, 0.78)',
            textPrimary: '#edf6ff',
            textMuted: '#89a4c2',
            textLabel: 'rgba(137, 164, 194, 0.62)'
        })
    });

    /**
     * Structured runtime game state.
     */
    const gameState = {
        currentLevel: GAME_CONFIG.initialLevel,
        score: GAME_CONFIG.initialScore,
        lives: GAME_CONFIG.maxLives,
        remainingTime: GAME_CONFIG.initialTimerSeconds,
        gameStatus: GAME_STATUS.READY,
        isPaused: false,
        isGameOver: false,
        isVictory: false,
        targetsCompleted: 0,
        totalTargets: GAME_CONFIG.initialTargets
    };

    const TWO_PI = Math.PI * 2;

    /**
     * Static ring blueprints for the concentric astrolabe altitude rings.
     * Kept separate from mutable ring angles/states and rendering logic.
     */
    const ASTROLABE_RING_BLUEPRINTS = Object.freeze([
        Object.freeze({
            id: 'outer',
            label: 'ALT-I',
            radiusRatio: 0.77,
            thickness: 13,
            tickStepDeg: 10,
            pointerOffset: -Math.PI / 2,
            initialAngle: 0,
            rotationSpeed: 0.24,
            direction: 1,
            accentColor: '#38e8ff'
        }),
        Object.freeze({
            id: 'middle',
            label: 'ALT-II',
            radiusRatio: 0.56,
            thickness: 10,
            tickStepDeg: 15,
            pointerOffset: Math.PI / 6,
            initialAngle: 0,
            rotationSpeed: 0.42,
            direction: -1,
            accentColor: '#ffbe4d'
        }),
        Object.freeze({
            id: 'inner',
            label: 'ALT-III',
            radiusRatio: 0.36,
            thickness: 8,
            tickStepDeg: 30,
            pointerOffset: (5 * Math.PI) / 6,
            initialAngle: 0,
            rotationSpeed: 0.65,
            direction: 1,
            accentColor: '#38e8ff'
        })
    ]);

    /**
     * Precomputes unit-circle tick vectors for a ring so per-frame drawing avoids trig loops.
     * @param {number} tickStepDeg
     * @returns {Array<{cos: number, sin: number, isQuad: boolean}>}
     */
    function createRingTickVectors(tickStepDeg) {
        const stepRad = (tickStepDeg * Math.PI) / 180;
        const steps = Math.round(TWO_PI / stepRad);
        const quadEvery = Math.max(1, Math.round(steps / 4));
        const vectors = [];

        for (let i = 0; i < steps; i += 1) {
            const angle = i * stepRad;
            vectors.push({
                cos: Math.cos(angle),
                sin: Math.sin(angle),
                isQuad: i % quadEvery === 0
            });
        }

        return vectors;
    }

    /**
     * Configurable puzzle presets per level (target angles in radians, tolerance, and target locus).
     * Stored separately from active ring angles so levels remain data-driven.
     */
    const LEVEL_PUZZLE_CONFIGS = Object.freeze({
        1: Object.freeze({
            name: 'Dawn Calibration',
            difficulty: 'Easy',
            timeLimitSeconds: 180,
            initialAngles: Object.freeze([0, 0, 0]),
            targetAngles: Object.freeze([Math.PI / 3, (4 * Math.PI) / 3, (5 * Math.PI) / 3]),
            toleranceRad: GAME_CONFIG.alignmentToleranceRad,
            triangulationTolerancePx: 42,
            ringSpeedScale: 0.7,
            anodeHeatScale: 0.75,
            emp: Object.freeze({
                initialDelaySeconds: 26,
                cooldownSeconds: 28,
                warningDuration: 4,
                activeDuration: 4,
                recoveryDuration: 2.5
            }),
            targetOffset: Object.freeze({ dxRatio: 0.16, dyRatio: -0.11 })
        }),
        2: Object.freeze({
            name: 'Precision Lock',
            difficulty: 'Medium',
            timeLimitSeconds: 150,
            initialAngles: Object.freeze([Math.PI / 6, Math.PI / 3, (3 * Math.PI) / 4]),
            targetAngles: Object.freeze([Math.PI / 2, (7 * Math.PI) / 6, (7 * Math.PI) / 4]),
            toleranceRad: GAME_CONFIG.alignmentToleranceRad,
            triangulationTolerancePx: 32,
            ringSpeedScale: 1.35,
            anodeHeatScale: 1.3,
            emp: Object.freeze({
                initialDelaySeconds: 14,
                cooldownSeconds: 18,
                warningDuration: 3.5,
                activeDuration: 5.5,
                recoveryDuration: 2.2
            }),
            targetOffset: Object.freeze({ dxRatio: -0.15, dyRatio: 0.13 })
        }),
        3: Object.freeze({
            name: 'Sector III Drift',
            difficulty: 'Hard',
            timeLimitSeconds: 135,
            initialAngles: Object.freeze([Math.PI / 4, (5 * Math.PI) / 6, (7 * Math.PI) / 6]),
            targetAngles: Object.freeze([(2 * Math.PI) / 3, (5 * Math.PI) / 4, Math.PI / 4]),
            toleranceRad: GAME_CONFIG.alignmentToleranceRad,
            triangulationTolerancePx: 26,
            ringSpeedScale: 1.65,
            anodeHeatScale: 1.55,
            emp: Object.freeze({
                initialDelaySeconds: 12,
                cooldownSeconds: 15,
                warningDuration: 3.2,
                activeDuration: 5.5,
                recoveryDuration: 2
            }),
            targetOffset: Object.freeze({ dxRatio: 0.19, dyRatio: 0.16 })
        }),
        4: Object.freeze({
            name: 'EMP Interference',
            difficulty: 'Advanced',
            timeLimitSeconds: 125,
            initialAngles: Object.freeze([(4 * Math.PI) / 3, (7 * Math.PI) / 4, Math.PI / 2]),
            targetAngles: Object.freeze([(5 * Math.PI) / 6, Math.PI / 3, (3 * Math.PI) / 2]),
            toleranceRad: (4.2 * Math.PI) / 180,
            triangulationTolerancePx: 22,
            ringSpeedScale: 1.5,
            anodeHeatScale: 1.65,
            emp: Object.freeze({
                initialDelaySeconds: 7,
                cooldownSeconds: 10,
                warningDuration: 3,
                activeDuration: 6,
                recoveryDuration: 1.8
            }),
            targetOffset: Object.freeze({ dxRatio: -0.2, dyRatio: -0.14 })
        }),
        5: Object.freeze({
            name: 'Sector V Aperture',
            difficulty: 'Expert',
            timeLimitSeconds: 120,
            initialAngles: Object.freeze([(3 * Math.PI) / 4, Math.PI / 2, (5 * Math.PI) / 3]),
            targetAngles: Object.freeze([(7 * Math.PI) / 6, (5 * Math.PI) / 3, Math.PI / 6]),
            toleranceRad: (3.6 * Math.PI) / 180,
            triangulationTolerancePx: 20,
            ringSpeedScale: 1.6,
            anodeHeatScale: 1.8,
            emp: Object.freeze({
                initialDelaySeconds: 9,
                cooldownSeconds: 12,
                warningDuration: 3,
                activeDuration: 5.5,
                recoveryDuration: 1.8
            }),
            aperture: Object.freeze({
                enabled: true,
                radius: 20
            }),
            targetOffset: Object.freeze({ dxRatio: 0.18, dyRatio: 0.08 })
        }),
        6: Object.freeze({
            name: 'Sector VI Thermal',
            difficulty: 'Master',
            timeLimitSeconds: 135,
            initialAngles: Object.freeze([(5 * Math.PI) / 6, (11 * Math.PI) / 6, Math.PI / 4]),
            targetAngles: Object.freeze([(4 * Math.PI) / 3, (7 * Math.PI) / 4, (7 * Math.PI) / 6]),
            toleranceRad: (3.5 * Math.PI) / 180,
            triangulationTolerancePx: 20,
            ringSpeedScale: 1.65,
            anodeHeatScale: 1.55,
            emp: Object.freeze({
                initialDelaySeconds: 11,
                cooldownSeconds: 14,
                warningDuration: 3,
                activeDuration: 5,
                recoveryDuration: 2
            }),
            thermal: Object.freeze({
                enabled: true,
                initialAnodeTemps: Object.freeze([72, 80, 76]),
                anodeHeatRates: Object.freeze([4.2, 5.1, 4.7]),
                safeThreshold: 55,
                warningThreshold: 65,
                criticalThreshold: 82,
                overheatThreshold: 98,
                minTemp: 25,
                maxTemp: 115,
                requiredHoldSeconds: 4.0,
                coolantMax: 100,
                coolantCost: 22,
                coolantRegenPerSec: 9.5,
                coolantDropAmount: 22,
                coolantCooldownSeconds: 1.2,
                overheatPenaltyInterval: 3.0
            }),
            targetOffset: Object.freeze({ dxRatio: -0.12, dyRatio: 0.17 })
        }),
        7: Object.freeze({
            name: 'Dawn Apex',
            difficulty: 'Grandmaster',
            timeLimitSeconds: 140,
            initialAngles: Object.freeze([Math.PI / 2, (3 * Math.PI) / 4, (5 * Math.PI) / 6]),
            targetAngles: Object.freeze([(3 * Math.PI) / 2, Math.PI / 4, (5 * Math.PI) / 4]),
            toleranceRad: (3.2 * Math.PI) / 180,
            triangulationTolerancePx: 18,
            ringSpeedScale: 1.75,
            anodeHeatScale: 1.75,
            emp: Object.freeze({
                initialDelaySeconds: 10,
                cooldownSeconds: 13,
                warningDuration: 3,
                activeDuration: 5,
                recoveryDuration: 2
            }),
            aperture: Object.freeze({
                enabled: true,
                radius: 18
            }),
            thermal: Object.freeze({
                enabled: true,
                initialAnodeTemps: Object.freeze([76, 84, 78]),
                anodeHeatRates: Object.freeze([4.6, 5.4, 5.0]),
                safeThreshold: 55,
                warningThreshold: 65,
                criticalThreshold: 82,
                overheatThreshold: 98,
                minTemp: 25,
                maxTemp: 115,
                requiredHoldSeconds: 4.5,
                coolantMax: 100,
                coolantCost: 22,
                coolantRegenPerSec: 10,
                coolantDropAmount: 24,
                coolantCooldownSeconds: 1.15,
                overheatPenaltyInterval: 3.0
            }),
            targetOffset: Object.freeze({ dxRatio: 0.15, dyRatio: -0.15 })
        })
    });

    /**
     * Fixed star reference blueprints positioned around the astrolabe optical chamber.
     */
    const STAR_REFERENCE_BLUEPRINTS = Object.freeze([
        Object.freeze({ id: 'S-01', name: 'POLARIS', ringIndex: 0, offsetXRatio: -1.14, offsetYRatio: -0.66 }),
        Object.freeze({ id: 'S-02', name: 'VEGA', ringIndex: 1, offsetXRatio: 1.15, offsetYRatio: -0.58 }),
        Object.freeze({ id: 'S-03', name: 'RIGEL', ringIndex: 2, offsetXRatio: 1.05, offsetYRatio: 0.78 })
    ]);

    /**
     * Expandable per-level mission objective templates.
     */
    const LEVEL_OBJECTIVE_PRESETS = Object.freeze({
        1: Object.freeze([
            Object.freeze({
                id: 'identify_target',
                type: 'TARGET_DETECTION',
                title: 'Identify Celestial Target',
                description: 'Align altitude rings & converge star bearings',
                initialStatus: OBJECTIVE_STATUS.ACTIVE
            })
        ]),
        2: Object.freeze([
            Object.freeze({
                id: 'align_rings_l2',
                type: 'RING_ALIGNMENT',
                title: 'Calibrate Sector II Rings',
                description: 'Align all 3 altitude rings within 5°',
                initialStatus: OBJECTIVE_STATUS.ACTIVE
            }),
            Object.freeze({
                id: 'identify_target_l2',
                type: 'TARGET_DETECTION',
                title: 'Triangulate Sector II Target',
                description: 'Converge all 3 bearings within 32px lock',
                initialStatus: OBJECTIVE_STATUS.LOCKED
            })
        ]),
        3: Object.freeze([
            Object.freeze({
                id: 'align_rings_l3',
                type: 'RING_ALIGNMENT',
                title: 'Stabilize Sector III Drift',
                description: 'Align all 3 high-drift rings within 5°',
                initialStatus: OBJECTIVE_STATUS.ACTIVE
            }),
            Object.freeze({
                id: 'identify_target_l3',
                type: 'TARGET_DETECTION',
                title: 'Triangulate Sector III Target',
                description: 'Converge star bearings within 26px lock',
                initialStatus: OBJECTIVE_STATUS.LOCKED
            })
        ]),
        4: Object.freeze([
            Object.freeze({
                id: 'align_rings_l4',
                type: 'RING_ALIGNMENT',
                title: 'Calibrate Rings Under EMP',
                description: 'Align all 3 rings within 4.2° tolerance',
                initialStatus: OBJECTIVE_STATUS.ACTIVE
            }),
            Object.freeze({
                id: 'identify_target_l4',
                type: 'TARGET_DETECTION',
                title: 'Triangulate Sector IV Target',
                description: 'Lock bearings inside 22px target aperture',
                initialStatus: OBJECTIVE_STATUS.LOCKED
            })
        ]),
        5: Object.freeze([
            Object.freeze({
                id: 'align_rings_l5',
                type: 'RING_ALIGNMENT',
                title: 'Calibrate Sector V Rings',
                description: 'Align all 3 rings within 3.6° tolerance',
                initialStatus: OBJECTIVE_STATUS.ACTIVE
            }),
            Object.freeze({
                id: 'aperture_align_l5',
                type: 'APERTURE_ALIGNMENT',
                title: 'Align Star Bearings with the Aperture',
                description: 'Center bearings inside 20px optical aperture',
                initialStatus: OBJECTIVE_STATUS.LOCKED
            }),
            Object.freeze({
                id: 'aperture_confirm_l5',
                type: 'APERTURE_CONFIRM',
                title: 'Confirm Sector V Optical Lock',
                description: 'Press E or click CONFIRM LOCK while aligned',
                initialStatus: OBJECTIVE_STATUS.LOCKED
            })
        ]),
        6: Object.freeze([
            Object.freeze({
                id: 'thermal_stabilize_l6',
                type: 'THERMAL_STABILIZATION',
                title: 'Thermal Stabilization',
                description: 'Hold <=55°C for 4.0s using [C] coolant vent',
                initialStatus: OBJECTIVE_STATUS.ACTIVE
            }),
            Object.freeze({
                id: 'align_rings_l6',
                type: 'RING_ALIGNMENT',
                title: 'Sector VI Calibration',
                description: 'Align all 3 altitude rings within 3.5°',
                initialStatus: OBJECTIVE_STATUS.LOCKED
            }),
            Object.freeze({
                id: 'thermal_lock_l6',
                type: 'THERMAL_OPTICAL_LOCK',
                title: 'Thermal Optical Lock',
                description: 'Triangulate at <=55°C & press [E] to lock',
                initialStatus: OBJECTIVE_STATUS.LOCKED
            })
        ]),
        7: Object.freeze([
            Object.freeze({
                id: 'thermal_stabilize_l7',
                type: 'THERMAL_STABILIZATION',
                title: 'Thermal Stabilization',
                description: 'Hold <=55°C for 4.5s using [C] coolant vent',
                initialStatus: OBJECTIVE_STATUS.ACTIVE
            }),
            Object.freeze({
                id: 'align_rings_l7',
                type: 'RING_ALIGNMENT',
                title: 'Astrolabe Calibration',
                description: 'Align all 3 altitude rings within 3.2°',
                initialStatus: OBJECTIVE_STATUS.LOCKED
            }),
            Object.freeze({
                id: 'aperture_align_l7',
                type: 'APERTURE_ALIGNMENT',
                title: 'Dawn Aperture Alignment',
                description: 'Converge star bearings inside 18px aperture',
                initialStatus: OBJECTIVE_STATUS.LOCKED
            }),
            Object.freeze({
                id: 'final_dawn_lock_l7',
                type: 'THERMAL_OPTICAL_LOCK',
                title: 'Final Dawn Lock',
                description: 'Keep chamber SAFE (<=55°C) & press [E] to lock',
                initialStatus: OBJECTIVE_STATUS.LOCKED
            })
        ])
    });

    /**
     * Structured mission objective runtime state (decoupled from rendering).
     */
    const missionState = {
        objectives: [],
        activeObjectiveIndex: 0,
        completedCount: 0,
        totalCount: 0,
        targetDetected: false,
        detectedPosition: null,
        scanPhase: 0
    };

    /**
     * Fixed blueprints for overheating glass anode hazards positioned along ring orbits
     * well clear of Level 1 target alignment gates.
     */
    const GLASS_ANODE_BLUEPRINTS = Object.freeze([
        Object.freeze({
            id: 'AN-01',
            ringIndex: 0,
            orbitAngle: (3 * Math.PI) / 4,
            initialTemp: 28,
            heatRate: 7.5
        }),
        Object.freeze({
            id: 'AN-02',
            ringIndex: 1,
            orbitAngle: Math.PI / 12,
            initialTemp: 46,
            heatRate: 9.2
        }),
        Object.freeze({
            id: 'AN-03',
            ringIndex: 2,
            orbitAngle: (5 * Math.PI) / 4,
            initialTemp: 34,
            heatRate: 6.4
        })
    ]);

    /**
     * Overheating glass anode hazard runtime state (decoupled from rendering).
     */
    const anodeHazardState = {
        anodes: GLASS_ANODE_BLUEPRINTS.map((spec) => ({
            id: spec.id,
            ringIndex: spec.ringIndex,
            orbitAngle: spec.orbitAngle,
            heatRate: spec.heatRate,
            x: 0,
            y: 0,
            temperature: spec.initialTemp,
            heatLevel: 0,
            status: ANODE_STATUS.NORMAL,
            criticalTimer: 0
        })),
        criticalCount: 0,
        nearCriticalAnode: null,
        invulnerabilityTimer: 0,
        lastPenaltyAnodeId: null,
        activeCollidingAnodeIds: new Set()
    };

    /**
     * Challenge validation runtime state tracking all completion gates.
     */
    const challengeValidationState = {
        ringsAligned: false,
        triangulationValid: false,
        targetDetected: false,
        hazardSurvived: true,
        isValid: false,
        hasCompletedOnce: false,
        hasAwardedEfficiencyBonus: false,
        statusLabel: 'IN PROGRESS',
        failureReason: null
    };

    /**
     * Player session and per-level performance statistics (decoupled from rendering).
     */
    const playerStats = {
        totalRingAlignments: 0,
        successfulTriangulations: 0,
        targetsDetected: 0,
        hazardCollisions: 0,
        empEncounters: 0,
        failedAttempts: 0,
        levelTimeElapsed: 0,
        totalTimeElapsed: 0,
        totalScore: 0,
        hasRecordedFailureForAttempt: false
    };

    /**
     * Short transient HUD toast message for score/penalty feedback.
     */
    const hudFeedback = {
        text: '',
        color: GAME_CONFIG.colors.cyan,
        timer: 0,
        duration: GAME_CONFIG.scoring.feedbackDuration
    };

    /**
     * Optical aperture calibration runtime state (Level 5+).
     */
    const apertureState = {
        enabled: false,
        x: 0,
        y: 0,
        radius: 20,
        status: APERTURE_STATUS.DISABLED,
        isActive: false,
        isAligned: false,
        isConfirmed: false,
        hasAwardedApertureScore: false,
        distanceFromCentroid: Infinity,
        confirmButtonRect: null,
        isConfirmHovered: false
    };

    /**
     * Interactive thermal management runtime state (Level 6+).
     */
    const thermalState = {
        enabled: false,
        status: THERMAL_STATUS.DISABLED,
        temperature: 25,
        coolant: 100,
        coolantMax: 100,
        coolantCooldown: 0,
        stabilizationTimer: 0,
        requiredHoldSeconds: 4.0,
        isSafe: false,
        isStabilized: false,
        isLockConfirmed: false,
        hasAwardedStabilizationScore: false,
        hasAwardedLockScore: false,
        overheatTimer: 0,
        ventCount: 0,
        ventButtonRect: null,
        confirmButtonRect: null,
        isVentHovered: false,
        isConfirmHovered: false
    };

    /**
     * End-screen modal button hit-testing and hover state.
     */
    const endScreenState = {
        isRestartHovered: false,
        isNextLevelHovered: false,
        restartButtonRect: null,
        nextLevelButtonRect: null
    };

    /**
     * Centralized level management state tracking Levels 1-7 independently of gameplay score/state.
     */
    const levelManagerState = {
        currentLevel: GAME_CONFIG.initialLevel,
        highestUnlockedLevel: GAME_CONFIG.initialLevel,
        isCampaignCompleted: false,
        levels: Array.from({ length: GAME_CONFIG.totalLevels }, (_, index) => {
            const levelNumber = index + 1;
            return {
                level: levelNumber,
                unlocked: levelNumber === GAME_CONFIG.initialLevel,
                completed: false,
                completionCount: 0,
                bestScore: 0
            };
        })
    };

    /**
     * Countdown timer runtime state (decoupled from rendering).
     */
    const timerState = {
        limitSeconds: GAME_CONFIG.initialTimerSeconds,
        warningLevel: TIMER_WARNING_LEVEL.NONE,
        warned60: false,
        warned30: false,
        warned10: false,
        hasTimedOut: false,
        hasAwardedCompletionBonus: false
    };

    /**
     * EMP pulse hazard and switch-locking runtime state (decoupled from rendering).
     */
    const empState = {
        status: EMP_STATUS.INACTIVE,
        stateTimer: 0,
        stateDuration: 0,
        elapsedGameplaySeconds: 0,
        nextTriggerTime: GAME_CONFIG.emp.initialDelaySeconds,
        pulsePhase: 0,
        cycleCount: 0
    };

    /**
     * Star-bearing triangulation state (decoupled from gameState and rendering).
     */
    const triangulationState = {
        stars: STAR_REFERENCE_BLUEPRINTS.map((star) => ({
            id: star.id,
            name: star.name,
            ringIndex: star.ringIndex,
            offsetXRatio: star.offsetXRatio,
            offsetYRatio: star.offsetYRatio,
            x: 0,
            y: 0
        })),
        targetPoint: {
            dxRatio: LEVEL_PUZZLE_CONFIGS[1].targetOffset.dxRatio,
            dyRatio: LEVEL_PUZZLE_CONFIGS[1].targetOffset.dyRatio,
            x: GAME_CONFIG.logicalWidth * 0.5,
            y: GAME_CONFIG.logicalHeight * 0.5
        },
        rays: STAR_REFERENCE_BLUEPRINTS.map((star) => ({
            starId: star.id,
            ringIndex: star.ringIndex,
            ox: 0,
            oy: 0,
            endX: 0,
            endY: 0,
            dx: 1,
            dy: 0,
            angle: 0,
            distanceToTarget: Infinity,
            isEstablished: false
        })),
        intersections: [],
        convergenceCentroid: null,
        establishedCount: 0,
        isConverging: false,
        isIncorrectConvergence: false,
        isTriangulated: false,
        hasAwardedTriangulationScore: false,
        cachedWidth: 0,
        cachedHeight: 0
    };

    /**
     * Structured astrolabe instrument model (decoupled from gameState and rendering).
     * Ready for independent ring rotation, interaction, alignment, and triangulation.
     */
    const astrolabeModel = {
        centerX: GAME_CONFIG.logicalWidth * 0.5,
        centerY: GAME_CONFIG.logicalHeight * 0.5,
        outerRadius: 218,
        starRadius: 24,
        cachedWidth: 0,
        cachedHeight: 0,
        selectedRingIndex: GAME_CONFIG.initialSelectedRing,
        alignedCount: 0,
        isPuzzleCompleted: false,
        rings: ASTROLABE_RING_BLUEPRINTS.map((spec, index) => ({
            id: spec.id,
            label: spec.label,
            radiusRatio: spec.radiusRatio,
            radius: 0,
            thickness: spec.thickness,
            tickStepDeg: spec.tickStepDeg,
            tickVectors: createRingTickVectors(spec.tickStepDeg),
            pointerOffset: spec.pointerOffset,
            accentColor: spec.accentColor,
            angle: spec.initialAngle,
            rotationSpeed: spec.rotationSpeed,
            direction: spec.direction,
            targetAngle: LEVEL_PUZZLE_CONFIGS[1].targetAngles[index],
            tolerance: LEVEL_PUZZLE_CONFIGS[1].toleranceRad,
            manualControl: false,
            isSelected: index === GAME_CONFIG.initialSelectedRing,
            isAligned: false,
            hasAwardedAlignmentScore: false,
            isLocked: false
        }))
    };

    /**
     * Keyboard and mouse interaction state (kept separate from rendering and gameState).
     */
    const inputState = {
        keysPressed: {
            left: false,
            right: false
        },
        isDragging: false,
        dragRingIndex: -1,
        lastDragAngle: 0,
        pointerLogicalPos: null
    };

    /**
     * Internal rendering, offscreen static cache, and animation loop state.
     */
    const renderState = {
        showGrid: true,
        glowPhase: 0,
        lastFrameTime: 0,
        animationFrameId: null,
        isLoopRunning: false,
        eventsBound: false,
        envCacheCanvas: null,
        envCacheDirty: true,
        envCacheGridState: null
    };

    /**
     * Cached DOM references.
     */
    const dom = {
        canvas: null,
        ctx: null,
        canvasFrame: null,
        hudLevel: null,
        hudScore: null,
        hudTimer: null,
        statusBadge: null,
        statusMessage: null,
        btnStandby: null,
        btnGrid: null
    };

    /* ======================================================================
       UTILITY & VALIDATION HELPERS
       ====================================================================== */

    /**
     * Normalizes an angle in radians into the canonical [0, 2π) range.
     * @param {number} angle
     * @returns {number}
     */
    function normalizeAngle(angle) {
        if (typeof angle !== 'number' || !Number.isFinite(angle)) {
            return 0;
        }

        const wrapped = angle % TWO_PI;
        return wrapped < 0 ? wrapped + TWO_PI : wrapped;
    }

    /**
     * Computes the shortest unsigned angular difference in [0, π] between two angles,
     * handling wrap-around cleanly across 0 and 2π (0° and 360°).
     * @param {number} angleA
     * @param {number} angleB
     * @returns {number}
     */
    function getAngularDifference(angleA, angleB) {
        if (
            typeof angleA !== 'number' ||
            !Number.isFinite(angleA) ||
            typeof angleB !== 'number' ||
            !Number.isFinite(angleB)
        ) {
            return Math.PI;
        }

        const normA = normalizeAngle(angleA);
        const normB = normalizeAngle(angleB);
        let diff = Math.abs(normA - normB);

        if (diff > Math.PI) {
            diff = TWO_PI - diff;
        }

        return diff;
    }

    /**
     * Computes the shortest signed angular offset (angle - target) in (-π, π].
     * @param {number} angle
     * @param {number} target
     * @returns {number}
     */
    function getSignedAngularDifference(angle, target) {
        if (
            typeof angle !== 'number' ||
            !Number.isFinite(angle) ||
            typeof target !== 'number' ||
            !Number.isFinite(target)
        ) {
            return 0;
        }

        let diff = normalizeAngle(angle) - normalizeAngle(target);
        if (diff > Math.PI) {
            diff -= TWO_PI;
        } else if (diff <= -Math.PI) {
            diff += TWO_PI;
        }

        return diff;
    }

    /**
     * Formats seconds into MM:SS for HUD and Canvas telemetry.
     * @param {number} totalSeconds
     * @returns {string}
     */
    function formatTime(totalSeconds) {
        const safeSeconds =
            typeof totalSeconds === 'number' && Number.isFinite(totalSeconds)
                ? totalSeconds
                : 0;
        const clamped = Math.max(0, Math.ceil(safeSeconds));
        const minutes = Math.floor(clamped / 60);
        const seconds = clamped % 60;
        return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }

    /**
     * Checks whether a level number is within valid configured bounds [1..totalLevels].
     * @param {number} level
     * @returns {boolean}
     */
    function isValidLevel(level) {
        return (
            typeof level === 'number' &&
            Number.isInteger(level) &&
            level >= GAME_CONFIG.initialLevel &&
            level <= GAME_CONFIG.totalLevels
        );
    }

    /**
     * Validates and switches level only if valid and already unlocked.
     * @param {number} level
     * @returns {boolean}
     */
    function setLevel(level) {
        if (!isValidLevel(level) || !isLevelUnlocked(level)) {
            return false;
        }

        levelManagerState.currentLevel = level;
        gameState.currentLevel = level;
        syncHud();
        return true;
    }

    /**
     * Resets centralized level management records (only Level 1 unlocked initially).
     */
    function initializeLevelManager() {
        levelManagerState.currentLevel = GAME_CONFIG.initialLevel;
        levelManagerState.highestUnlockedLevel = GAME_CONFIG.initialLevel;
        levelManagerState.isCampaignCompleted = false;

        for (let i = 0; i < levelManagerState.levels.length; i += 1) {
            const record = levelManagerState.levels[i];
            record.level = i + 1;
            record.unlocked = record.level === GAME_CONFIG.initialLevel;
            record.completed = false;
            record.completionCount = 0;
            record.bestScore = 0;
        }

        gameState.currentLevel = GAME_CONFIG.initialLevel;
    }

    /**
     * Returns the mutable internal record for a valid level number [1..totalLevels], or null.
     * @param {number} level
     * @returns {Object|null}
     */
    function findLevelRecord(level) {
        if (!isValidLevel(level)) {
            return null;
        }

        return levelManagerState.levels[level - 1] || null;
    }

    /**
     * Returns a defensive snapshot of a level record, or null if invalid.
     * @param {number} level
     * @returns {Object|null}
     */
    function getLevelRecord(level) {
        const record = findLevelRecord(level);
        return record ? { ...record } : null;
    }

    /**
     * Returns defensive copies of all 7 level records.
     * @returns {Array<Object>}
     */
    function getAllLevelRecords() {
        return levelManagerState.levels.map((record) => ({ ...record }));
    }

    /**
     * Returns true when a level number is valid and unlocked.
     * @param {number} level
     * @returns {boolean}
     */
    function isLevelUnlocked(level) {
        const record = findLevelRecord(level);
        return Boolean(record && record.unlocked);
    }

    /**
     * Returns true when a level number is valid and completed.
     * @param {number} level
     * @returns {boolean}
     */
    function isLevelCompleted(level) {
        const record = findLevelRecord(level);
        return Boolean(record && record.completed);
    }

    /**
     * Returns the count of completed levels across Levels 1-7.
     * @returns {number}
     */
    function getCompletedLevelCount() {
        let count = 0;
        for (let i = 0; i < levelManagerState.levels.length; i += 1) {
            if (levelManagerState.levels[i].completed) {
                count += 1;
            }
        }
        return count;
    }

    /**
     * Records successful completion of a valid level and unlocks the next level (up to Level 7)
     * at most once, without advancing automatically or unlocking on game over.
     * @param {number} level
     * @param {number} [finalScore=0]
     * @returns {{completedLevel: number, unlockedNextLevel: number|null, newlyUnlocked: boolean}|null}
     */
    function completeLevel(level, finalScore = 0) {
        if (!isValidLevel(level) || gameState.isGameOver || timerState.hasTimedOut) {
            return null;
        }

        const record = findLevelRecord(level);
        if (!record || !record.unlocked) {
            return null;
        }

        const safeScore = typeof finalScore === 'number' && Number.isFinite(finalScore)
            ? Math.max(0, Math.round(finalScore))
            : 0;

        record.completed = true;
        record.completionCount += 1;
        record.bestScore = Math.max(record.bestScore, safeScore);

        let unlockedNextLevel = null;
        let newlyUnlocked = false;

        if (level < GAME_CONFIG.totalLevels) {
            const nextRecord = findLevelRecord(level + 1);
            if (nextRecord && !nextRecord.unlocked) {
                nextRecord.unlocked = true;
                newlyUnlocked = true;
            }
            if (nextRecord && nextRecord.unlocked) {
                unlockedNextLevel = nextRecord.level;
                levelManagerState.highestUnlockedLevel = Math.max(
                    levelManagerState.highestUnlockedLevel,
                    nextRecord.level
                );
            }
        } else if (getCompletedLevelCount() === GAME_CONFIG.totalLevels) {
            levelManagerState.isCampaignCompleted = true;
        }

        return {
            completedLevel: level,
            unlockedNextLevel,
            newlyUnlocked
        };
    }

    /**
     * Resolves the puzzle/difficulty configuration preset for a level.
     * @param {number} level
     * @returns {Object}
     */
    function getLevelPuzzleConfig(level) {
        const resolved = isValidLevel(level) ? level : GAME_CONFIG.initialLevel;
        return LEVEL_PUZZLE_CONFIGS[resolved] || LEVEL_PUZZLE_CONFIGS[GAME_CONFIG.initialLevel];
    }

    /**
     * Resolves the triangulation pixel tolerance configured for a level.
     * @param {number} level
     * @returns {number}
     */
    function getLevelTriangulationTolerance(level) {
        const puzzle = getLevelPuzzleConfig(level);
        return typeof puzzle.triangulationTolerancePx === 'number' && puzzle.triangulationTolerancePx > 0
            ? puzzle.triangulationTolerancePx
            : GAME_CONFIG.triangulationTolerancePx;
    }

    /**
     * Resolves merged EMP timing parameters for the specified level.
     * @param {number} level
     * @returns {Object}
     */
    function getLevelEmpConfig(level) {
        const puzzle = getLevelPuzzleConfig(level);
        return puzzle && puzzle.emp
            ? { ...GAME_CONFIG.emp, ...puzzle.emp }
            : GAME_CONFIG.emp;
    }

    /**
     * Loads an unlocked valid level into READY state with fresh level gameplay state.
     * Rejects invalid level numbers and locked levels.
     * @param {number} level
     * @returns {boolean}
     */
    function loadLevel(level) {
        if (!isValidLevel(level) || !isLevelUnlocked(level)) {
            return false;
        }

        const puzzle = getLevelPuzzleConfig(level);
        const objTitle = LEVEL_OBJECTIVE_PRESETS[level] && LEVEL_OBJECTIVE_PRESETS[level][0]
            ? LEVEL_OBJECTIVE_PRESETS[level][0].title
            : 'Identify Celestial Target';

        prepareLevel(
            level,
            `Level ${level}/${GAME_CONFIG.totalLevels} (${puzzle.name} — ${puzzle.difficulty}) loaded. Press SPACE to begin — Objective: ${objTitle}.`
        );
        return true;
    }

    /**
     * Safely advances from a completed level to the next unlocked level (up to Level 7).
     * Never wraps past Level 7 and never advances if the current level is incomplete.
     * @returns {boolean}
     */
    function advanceToNextLevel() {
        const current = levelManagerState.currentLevel;
        const nextLevel = current + 1;

        if (
            gameState.isGameOver ||
            timerState.hasTimedOut ||
            !isValidLevel(current) ||
            !isLevelCompleted(current) ||
            !isValidLevel(nextLevel) ||
            !isLevelUnlocked(nextLevel)
        ) {
            return false;
        }

        return loadLevel(nextLevel);
    }

    /**
     * Computes and caches proportional astrolabe geometry only when canvas dimensions change.
     * @param {number} width
     * @param {number} height
     */
    function syncAstrolabeGeometry(width, height) {
        if (astrolabeModel.cachedWidth === width && astrolabeModel.cachedHeight === height) {
            return;
        }

        const metrics = getEnvironmentMetrics(width, height);
        const outerRadius = Math.round(metrics.chamberRadius * 0.87);

        astrolabeModel.centerX = metrics.centerX;
        astrolabeModel.centerY = metrics.centerY;
        astrolabeModel.outerRadius = outerRadius;
        astrolabeModel.starRadius = Math.max(18, Math.round(outerRadius * 0.11));
        astrolabeModel.cachedWidth = width;
        astrolabeModel.cachedHeight = height;

        for (const ring of astrolabeModel.rings) {
            ring.radius = Math.round(outerRadius * ring.radiusRatio);
        }

        syncTriangulationGeometry(width, height);
        syncAnodePositions();
    }

    /**
     * Computes proportional positions for fixed star references and designated target point.
     * @param {number} width
     * @param {number} height
     */
    function syncTriangulationGeometry(width, height) {
        if (typeof width !== 'number' || typeof height !== 'number' || width <= 0 || height <= 0) {
            return;
        }

        const metrics = getEnvironmentMetrics(width, height);
        const { centerX, centerY, chamberRadius } = metrics;

        for (let i = 0; i < triangulationState.stars.length; i += 1) {
            const star = triangulationState.stars[i];
            star.x = Math.round(centerX + chamberRadius * star.offsetXRatio);
            star.y = Math.round(centerY + chamberRadius * star.offsetYRatio);
        }

        triangulationState.targetPoint.x = Math.round(
            centerX + chamberRadius * triangulationState.targetPoint.dxRatio
        );
        triangulationState.targetPoint.y = Math.round(
            centerY + chamberRadius * triangulationState.targetPoint.dyRatio
        );

        apertureState.x = triangulationState.targetPoint.x;
        apertureState.y = triangulationState.targetPoint.y;

        triangulationState.cachedWidth = width;
        triangulationState.cachedHeight = height;
    }

    /**
     * Applies configurable target angles, tolerance, and target point for the specified level.
     * @param {number} level
     */
    function applyLevelPuzzleConfig(level) {
        const puzzle = LEVEL_PUZZLE_CONFIGS[level] || LEVEL_PUZZLE_CONFIGS[GAME_CONFIG.initialLevel];
        const rings = astrolabeModel.rings;

        for (let i = 0; i < rings.length; i += 1) {
            const target = puzzle.targetAngles[i];
            rings[i].targetAngle = typeof target === 'number' && Number.isFinite(target)
                ? normalizeAngle(target)
                : 0;
            rings[i].tolerance = typeof puzzle.toleranceRad === 'number' && puzzle.toleranceRad > 0
                ? puzzle.toleranceRad
                : GAME_CONFIG.alignmentToleranceRad;
        }

        if (puzzle.targetOffset) {
            triangulationState.targetPoint.dxRatio = puzzle.targetOffset.dxRatio;
            triangulationState.targetPoint.dyRatio = puzzle.targetOffset.dyRatio;
        }
        syncTriangulationGeometry(GAME_CONFIG.logicalWidth, GAME_CONFIG.logicalHeight);
    }

    /**
     * Resets star-bearing triangulation tracking state to baseline.
     */
    function resetTriangulationState() {
        triangulationState.intersections = [];
        triangulationState.convergenceCentroid = null;
        triangulationState.establishedCount = 0;
        triangulationState.isConverging = false;
        triangulationState.isIncorrectConvergence = false;
        triangulationState.isTriangulated = false;
        triangulationState.hasAwardedTriangulationScore = false;

        for (let i = 0; i < triangulationState.rays.length; i += 1) {
            triangulationState.rays[i].isEstablished = false;
            triangulationState.rays[i].distanceToTarget = Infinity;
        }
    }

    /**
     * Resets astrolabe ring rotation and alignment flags to configured baseline values.
     */
    function resetAstrolabeModel() {
        const puzzle = getLevelPuzzleConfig(gameState.currentLevel);
        const speedScale =
            typeof puzzle.ringSpeedScale === 'number' && puzzle.ringSpeedScale > 0
                ? puzzle.ringSpeedScale
                : 1;

        astrolabeModel.selectedRingIndex = GAME_CONFIG.initialSelectedRing;
        astrolabeModel.alignedCount = 0;
        astrolabeModel.isPuzzleCompleted = false;

        for (let i = 0; i < astrolabeModel.rings.length; i += 1) {
            const ring = astrolabeModel.rings[i];
            const spec = ASTROLABE_RING_BLUEPRINTS[i];
            const initialAngle =
                Array.isArray(puzzle.initialAngles) &&
                typeof puzzle.initialAngles[i] === 'number' &&
                Number.isFinite(puzzle.initialAngles[i])
                    ? normalizeAngle(puzzle.initialAngles[i])
                    : spec.initialAngle;

            ring.angle = initialAngle;
            ring.rotationSpeed = spec.rotationSpeed * speedScale;
            ring.direction = spec.direction;
            ring.manualControl = false;
            ring.isSelected = i === astrolabeModel.selectedRingIndex;
            ring.isAligned = false;
            ring.hasAwardedAlignmentScore = false;
            ring.isLocked = false;
        }

        resetTriangulationState();
        applyLevelPuzzleConfig(gameState.currentLevel);
        checkTriangulation();
    }

    /**
     * Clears transient keyboard and mouse drag flags cleanly.
     */
    function resetInputState() {
        inputState.keysPressed.left = false;
        inputState.keysPressed.right = false;
        inputState.isDragging = false;
        inputState.dragRingIndex = -1;
        inputState.lastDragAngle = 0;
        inputState.pointerLogicalPos = null;

        if (dom.canvas) {
            dom.canvas.style.cursor = 'default';
        }
    }

    /**
     * Restores all gameState fields to their configured initial values.
     */
    function applyInitialGameState() {
        gameState.currentLevel = GAME_CONFIG.initialLevel;
        gameState.score = GAME_CONFIG.initialScore;
        gameState.lives = GAME_CONFIG.maxLives;
        gameState.gameStatus = GAME_STATUS.READY;
        gameState.isPaused = false;
        gameState.isGameOver = false;
        gameState.isVictory = false;
        gameState.targetsCompleted = 0;
        gameState.totalTargets = astrolabeModel.rings.length;
        endScreenState.isRestartHovered = false;
        endScreenState.isNextLevelHovered = false;
        endScreenState.restartButtonRect = null;
        endScreenState.nextLevelButtonRect = null;
        initializeLevelManager();
        initializeTimer(getConfiguredTimeLimit(gameState.currentLevel));
        resetAstrolabeModel();
        initializeAperture(gameState.currentLevel);
        initializeAnodes();
        initializeThermal(gameState.currentLevel);
        initializeObjectives(gameState.currentLevel);
        initializeEmp();
        initializeChallengeValidation();
        initializeStats(true);
    }

    /* ======================================================================
       DOM & HUD INTEGRATION
       ====================================================================== */

    /**
     * Caches HUD and control panel DOM elements.
     */
    function cacheInterfaceElements() {
        dom.hudLevel = document.getElementById('hud-level');
        dom.hudScore = document.getElementById('hud-score');
        dom.hudTimer = document.getElementById('hud-timer');
        dom.statusBadge = document.getElementById('status-badge');
        dom.statusMessage = document.getElementById('game-status');
        dom.btnStandby = document.getElementById('btn-standby');
        dom.btnGrid = document.getElementById('btn-grid');
    }

    /**
     * Updates the status console readout text.
     * @param {string} message
     */
    function setStatusMessage(message) {
        if (dom.statusMessage) {
            dom.statusMessage.textContent = message;
        }
    }

    /**
     * Synchronizes DOM HUD elements (level, score, timer, status badge) with gameState.
     */
    function syncHud() {
        if (dom.hudLevel) {
            dom.hudLevel.textContent = String(gameState.currentLevel);
        }
        if (dom.hudScore) {
            dom.hudScore.textContent = String(gameState.score);
        }
        if (dom.hudTimer) {
            dom.hudTimer.textContent = formatTime(gameState.remainingTime);
            if (dom.hudTimer.dataset) {
                dom.hudTimer.dataset.warning = timerState.warningLevel;
            }
            if (dom.hudTimer.style) {
                dom.hudTimer.style.color =
                    timerState.warningLevel === TIMER_WARNING_LEVEL.CRITICAL_10 ||
                    timerState.warningLevel === TIMER_WARNING_LEVEL.EXPIRED ||
                    timerState.warningLevel === TIMER_WARNING_LEVEL.WARN_30
                        ? '#ff6b57'
                        : timerState.warningLevel === TIMER_WARNING_LEVEL.WARN_60
                            ? '#ffbe4d'
                            : '';
            }
        }
        if (dom.statusBadge) {
            dom.statusBadge.textContent = gameState.gameStatus.replace(/_/g, ' ');
            if (dom.statusBadge.style) {
                if (gameState.gameStatus === GAME_STATUS.VICTORY) {
                    dom.statusBadge.style.color = '#3dff9e';
                    dom.statusBadge.style.borderColor = 'rgba(61, 255, 158, 0.45)';
                    dom.statusBadge.style.backgroundColor = 'rgba(61, 255, 158, 0.14)';
                } else if (gameState.gameStatus === GAME_STATUS.GAME_OVER) {
                    dom.statusBadge.style.color = '#ff6b57';
                    dom.statusBadge.style.borderColor = 'rgba(255, 107, 87, 0.45)';
                    dom.statusBadge.style.backgroundColor = 'rgba(255, 107, 87, 0.14)';
                } else if (gameState.gameStatus === GAME_STATUS.PLAYING) {
                    dom.statusBadge.style.color = '#38e8ff';
                    dom.statusBadge.style.borderColor = 'rgba(56, 232, 255, 0.42)';
                    dom.statusBadge.style.backgroundColor = 'rgba(56, 232, 255, 0.12)';
                } else {
                    dom.statusBadge.style.color = '';
                    dom.statusBadge.style.borderColor = '';
                    dom.statusBadge.style.backgroundColor = '';
                }
            }
        }
    }

    /* ======================================================================
       STATE MANAGEMENT FUNCTIONS
       ====================================================================== */

    /**
     * Returns a defensive snapshot of the current runtime game state.
     * @returns {Object}
     */
    function getCurrentGameState() {
        return { ...gameState };
    }

    /**
     * Returns true strictly when gameplay simulation and player calibration are active.
     * @returns {boolean}
     */
    function isGameplayActive() {
        return (
            gameState.gameStatus === GAME_STATUS.PLAYING &&
            !gameState.isPaused &&
            !gameState.isGameOver &&
            !gameState.isVictory &&
            !timerState.hasTimedOut
        );
    }

    /**
     * Returns true once the current level challenge has been validated or target locked.
     * @returns {boolean}
     */
    function isChallengeConcluded() {
        return Boolean(challengeValidationState.hasCompletedOnce || missionState.targetDetected);
    }

    /**
     * Transitions the game from READY (or LEVEL_COMPLETED) into PLAYING.
     * Prevents starting an already running, finished, or invalid state.
     * @returns {boolean} True if started successfully.
     */
    function startGame() {
        if (gameState.gameStatus === GAME_STATUS.PLAYING) {
            return false;
        }

        if (gameState.isGameOver || gameState.isVictory) {
            return false;
        }

        if (
            gameState.gameStatus !== GAME_STATUS.READY &&
            gameState.gameStatus !== GAME_STATUS.LEVEL_COMPLETED
        ) {
            return false;
        }

        if (!isValidLevel(gameState.currentLevel)) {
            gameState.currentLevel = GAME_CONFIG.initialLevel;
        }

        gameState.gameStatus = GAME_STATUS.PLAYING;
        gameState.isPaused = false;
        gameState.isGameOver = false;
        gameState.isVictory = false;

        const puzzle = getLevelPuzzleConfig(gameState.currentLevel);
        syncHud();
        setStatusMessage(
            `Chamber active: Level ${gameState.currentLevel}/${GAME_CONFIG.totalLevels} (${puzzle.name} — ${puzzle.difficulty}) | Lives ${gameState.lives}/${GAME_CONFIG.maxLives}.`
        );
        return true;
    }

    /**
     * Pauses an active PLAYING session.
     * @returns {boolean} True if paused successfully.
     */
    function pauseGame() {
        if (gameState.gameStatus !== GAME_STATUS.PLAYING || gameState.isPaused) {
            return false;
        }

        gameState.gameStatus = GAME_STATUS.PAUSED;
        gameState.isPaused = true;
        resetInputState();

        syncHud();
        setStatusMessage(`Session paused on Level ${gameState.currentLevel}.`);
        return true;
    }

    /**
     * Resumes a PAUSED session back into PLAYING.
     * @returns {boolean} True if resumed successfully.
     */
    function resumeGame() {
        if (
            gameState.gameStatus !== GAME_STATUS.PAUSED ||
            !gameState.isPaused ||
            gameState.isGameOver ||
            gameState.isVictory
        ) {
            return false;
        }

        gameState.gameStatus = GAME_STATUS.PLAYING;
        gameState.isPaused = false;

        syncHud();
        setStatusMessage(`Session resumed on Level ${gameState.currentLevel}.`);
        return true;
    }

    /**
     * Resets all runtime game state back to initial configuration values.
     */
    function resetGame() {
        applyInitialGameState();
        resetInputState();
        syncHud();
        setStatusMessage(
            `Vacuum chamber stabilized. Level ${gameState.currentLevel} ready — press SPACE to begin calibration.`
        );
        render();
    }

    /**
     * Shared helper that prepares any valid unlocked level into clean READY state.
     * @param {number} level
     * @param {string} statusMessage
     */
    function prepareLevel(level, statusMessage) {
        const targetLevel = isValidLevel(level) && isLevelUnlocked(level)
            ? level
            : GAME_CONFIG.initialLevel;

        levelManagerState.currentLevel = targetLevel;
        gameState.currentLevel = targetLevel;
        gameState.score = GAME_CONFIG.initialScore;
        gameState.lives = GAME_CONFIG.maxLives;
        gameState.gameStatus = GAME_STATUS.READY;
        gameState.isPaused = false;
        gameState.isGameOver = false;
        gameState.isVictory = false;
        gameState.targetsCompleted = 0;

        endScreenState.isRestartHovered = false;
        endScreenState.isNextLevelHovered = false;
        endScreenState.restartButtonRect = null;
        endScreenState.nextLevelButtonRect = null;

        initializeTimer(getConfiguredTimeLimit(targetLevel));
        resetAstrolabeModel();
        initializeAperture(targetLevel);
        initializeAnodes();
        initializeThermal(targetLevel);
        initializeObjectives(targetLevel);
        initializeEmp();
        initializeChallengeValidation();
        initializeStats(false);
        resetInputState();
        syncHud();
        setStatusMessage(
            statusMessage ||
            `Level ${targetLevel} reset. Press SPACE to begin — Objective: ${missionState.objectives[0] ? missionState.objectives[0].title : 'Identify Celestial Target'}.`
        );
        render();
    }

    /**
     * Resets the current level's timer, score, lives, rings, hazards, and input state
     * without advancing to another level.
     */
    function resetCurrentLevel() {
        const preservedLevel =
            isValidLevel(gameState.currentLevel) && isLevelUnlocked(gameState.currentLevel)
                ? gameState.currentLevel
                : isValidLevel(levelManagerState.currentLevel)
                    ? levelManagerState.currentLevel
                    : GAME_CONFIG.initialLevel;

        const puzzle = getLevelPuzzleConfig(preservedLevel);
        prepareLevel(
            preservedLevel,
            `Level ${preservedLevel}/${GAME_CONFIG.totalLevels} (${puzzle.name} — ${puzzle.difficulty}) reset. Press SPACE to begin — Objective: ${LEVEL_OBJECTIVE_PRESETS[preservedLevel] && LEVEL_OBJECTIVE_PRESETS[preservedLevel][0] ? LEVEL_OBJECTIVE_PRESETS[preservedLevel][0].title : 'Identify Celestial Target'}.`
        );
    }

    /**
     * Initializes or resets per-level statistics, preserving session totals unless resetSession is true.
     * @param {boolean} resetSession
     */
    function initializeStats(resetSession) {
        playerStats.levelTimeElapsed = 0;
        playerStats.hasRecordedFailureForAttempt = false;
        hudFeedback.text = '';
        hudFeedback.timer = 0;

        if (resetSession) {
            playerStats.totalRingAlignments = 0;
            playerStats.successfulTriangulations = 0;
            playerStats.targetsDetected = 0;
            playerStats.hazardCollisions = 0;
            playerStats.empEncounters = 0;
            playerStats.failedAttempts = 0;
            playerStats.totalTimeElapsed = 0;
            playerStats.totalScore = GAME_CONFIG.initialScore;
        } else {
            playerStats.totalScore = gameState.score;
        }
    }

    /**
     * Safely increments a validated numeric player statistic.
     * @param {string} statKey
     * @param {number} [amount=1]
     */
    function recordStat(statKey, amount = 1) {
        if (
            typeof statKey !== 'string' ||
            typeof playerStats[statKey] !== 'number' ||
            typeof amount !== 'number' ||
            !Number.isFinite(amount) ||
            amount < 0
        ) {
            return;
        }

        playerStats[statKey] = Math.max(0, playerStats[statKey] + amount);
    }

    /**
     * Triggers a short transient HUD toast message for score rewards or penalties.
     * @param {string} message
     * @param {string} [color]
     */
    function showHudFeedback(message, color = GAME_CONFIG.colors.cyan) {
        if (typeof message !== 'string' || !message) {
            return;
        }

        hudFeedback.text = message;
        hudFeedback.color = color;
        hudFeedback.timer = GAME_CONFIG.scoring.feedbackDuration;
    }

    /**
     * Records a failed attempt once per attempt and applies a controlled score penalty.
     */
    function recordFailedAttempt() {
        if (playerStats.hasRecordedFailureForAttempt) {
            return;
        }

        playerStats.hasRecordedFailureForAttempt = true;
        recordStat('failedAttempts', 1);
        updateScore(-GAME_CONFIG.scoring.failedAttemptPenalty);
        showHudFeedback(
            `-${GAME_CONFIG.scoring.failedAttemptPenalty} ATTEMPT FAILED`,
            GAME_CONFIG.colors.warnRed
        );
    }

    /**
     * Adjusts the score safely, ensuring it never drops below zero and syncing totalScore.
     * @param {number} points
     * @returns {number} Updated score.
     */
    function updateScore(points) {
        if (typeof points !== 'number' || !Number.isFinite(points)) {
            return gameState.score;
        }

        if (
            gameState.isVictory ||
            gameState.isGameOver ||
            gameState.gameStatus === GAME_STATUS.VICTORY ||
            gameState.gameStatus === GAME_STATUS.GAME_OVER
        ) {
            return gameState.score;
        }

        if (
            points > 0 &&
            (gameState.gameStatus === GAME_STATUS.READY ||
                gameState.gameStatus === GAME_STATUS.LEVEL_COMPLETED)
        ) {
            return gameState.score;
        }

        gameState.score = Math.max(0, Math.round(gameState.score + points));
        playerStats.totalScore = gameState.score;
        syncHud();
        return gameState.score;
    }

    /**
     * Adjusts player lives safely, clamping to [0..maxLives] and keeping GAME_OVER consistent.
     * @param {number} amount
     * @returns {number} Updated lives count.
     */
    function updateLives(amount) {
        if (
            typeof amount !== 'number' ||
            !Number.isFinite(amount) ||
            gameState.isGameOver ||
            gameState.isVictory ||
            timerState.hasTimedOut
        ) {
            return gameState.lives;
        }

        const nextLives = Math.trunc(gameState.lives + amount);
        gameState.lives = Math.max(0, Math.min(GAME_CONFIG.maxLives, nextLives));

        if (gameState.lives === 0) {
            recordFailedAttempt();
            gameState.gameStatus = GAME_STATUS.GAME_OVER;
            gameState.isPaused = false;
            gameState.isGameOver = true;
            gameState.isVictory = false;
            resetInputState();
            updateObjectives();
            validateChallenge();
            setStatusMessage('Optical filament integrity depleted. Game Over — Click RESTART LEVEL or press R.');
        }

        syncHud();
        return gameState.lives;
    }

    /* ======================================================================
       COUNTDOWN TIMER & TIME MANAGEMENT SYSTEM
       ====================================================================== */

    /**
     * Resolves the configured countdown time limit in seconds for a level.
     * @param {number} level
     * @returns {number}
     */
    function getConfiguredTimeLimit(level) {
        const puzzle = LEVEL_PUZZLE_CONFIGS[level];
        if (
            puzzle &&
            typeof puzzle.timeLimitSeconds === 'number' &&
            Number.isFinite(puzzle.timeLimitSeconds) &&
            puzzle.timeLimitSeconds > 0
        ) {
            return Math.min(GAME_CONFIG.timer.maxTimerSeconds, puzzle.timeLimitSeconds);
        }

        const configured = GAME_CONFIG.timer.defaultLimitSeconds || GAME_CONFIG.initialTimerSeconds;
        return Math.max(1, Math.min(GAME_CONFIG.timer.maxTimerSeconds, configured));
    }

    /**
     * Initializes or resets the countdown timer and one-time warning flags for a level.
     * @param {number} [limitSeconds]
     */
    function initializeTimer(limitSeconds) {
        const fallback = getConfiguredTimeLimit(gameState.currentLevel);
        const validLimit =
            typeof limitSeconds === 'number' && Number.isFinite(limitSeconds) && limitSeconds > 0
                ? Math.min(GAME_CONFIG.timer.maxTimerSeconds, limitSeconds)
                : fallback;

        timerState.limitSeconds = validLimit;
        timerState.warningLevel = TIMER_WARNING_LEVEL.NONE;
        timerState.warned60 = false;
        timerState.warned30 = false;
        timerState.warned10 = false;
        timerState.hasTimedOut = false;
        timerState.hasAwardedCompletionBonus = false;
        gameState.remainingTime = validLimit;
    }

    /**
     * Synchronizes the timer warning level from the current remaining time.
     * @returns {string} Active TIMER_WARNING_LEVEL.
     */
    function syncTimerWarningLevel() {
        const remaining = gameState.remainingTime;
        const cfg = GAME_CONFIG.timer;

        if (!Number.isFinite(remaining) || remaining <= 0) {
            timerState.warningLevel = TIMER_WARNING_LEVEL.EXPIRED;
        } else if (remaining <= cfg.warning10Seconds) {
            timerState.warningLevel = TIMER_WARNING_LEVEL.CRITICAL_10;
        } else if (remaining <= cfg.warning30Seconds) {
            timerState.warningLevel = TIMER_WARNING_LEVEL.WARN_30;
        } else if (remaining <= cfg.warning60Seconds) {
            timerState.warningLevel = TIMER_WARNING_LEVEL.WARN_60;
        } else {
            timerState.warningLevel = TIMER_WARNING_LEVEL.NONE;
        }

        return timerState.warningLevel;
    }

    /**
     * Triggers one-time 60s, 30s, and 10s countdown warnings for the current level.
     */
    function checkTimeWarnings() {
        syncTimerWarningLevel();

        if (gameState.remainingTime <= 0 || timerState.hasTimedOut) {
            return;
        }

        const cfg = GAME_CONFIG.timer;
        const remaining = gameState.remainingTime;

        if (remaining <= cfg.warning10Seconds && !timerState.warned10) {
            timerState.warned60 = true;
            timerState.warned30 = true;
            timerState.warned10 = true;
            showHudFeedback('CRITICAL: 10s TO DAWN!', GAME_CONFIG.colors.warnRed);
            setStatusMessage('CRITICAL DAWN ALERT — Less than 10 seconds remaining before saturation!');
            syncHud();
        } else if (remaining <= cfg.warning30Seconds && !timerState.warned30) {
            timerState.warned60 = true;
            timerState.warned30 = true;
            showHudFeedback('WARNING: 30s REMAINING', GAME_CONFIG.colors.warnRed);
            setStatusMessage('DAWN WARNING — 30 seconds remaining before chamber saturation!');
            syncHud();
        } else if (remaining <= cfg.warning60Seconds && !timerState.warned60) {
            timerState.warned60 = true;
            showHudFeedback('NOTICE: 60s REMAINING', GAME_CONFIG.colors.tungstenGold);
            setStatusMessage('SOLAR NOTICE — 60 seconds remaining until dawn.');
            syncHud();
        }
    }

    /**
     * Safely applies a time bonus or penalty without producing negative or invalid timer values.
     * @param {number} deltaSeconds
     * @returns {number} Clamped remaining time in seconds.
     */
    function adjustTimer(deltaSeconds) {
        if (
            typeof deltaSeconds !== 'number' ||
            !Number.isFinite(deltaSeconds) ||
            timerState.hasTimedOut ||
            gameState.isGameOver ||
            gameState.isVictory
        ) {
            return gameState.remainingTime;
        }

        const maxTime = GAME_CONFIG.timer.maxTimerSeconds;
        gameState.remainingTime = Math.max(0, Math.min(maxTime, gameState.remainingTime + deltaSeconds));
        checkTimeWarnings();

        if (gameState.remainingTime === 0) {
            handleTimeout();
        } else {
            syncHud();
        }

        return gameState.remainingTime;
    }

    /**
     * Awards a configurable one-time completion-time score bonus when the challenge succeeds.
     * @returns {number} Awarded bonus points.
     */
    function awardCompletionTimeBonus() {
        if (timerState.hasAwardedCompletionBonus || gameState.isGameOver || timerState.hasTimedOut) {
            return 0;
        }

        timerState.hasAwardedCompletionBonus = true;
        const cfg = GAME_CONFIG.timer;
        const rawBonus = Math.max(0, gameState.remainingTime) * cfg.completionBonusPerSec;
        const bonus = Math.max(0, Math.min(cfg.maxCompletionBonus, Math.round(rawBonus)));

        if (bonus > 0) {
            updateScore(bonus);
        }
        return bonus;
    }

    /**
     * Handles level timer expiration exactly once, halting gameplay and entering GAME_OVER.
     */
    function handleTimeout() {
        if (
            timerState.hasTimedOut ||
            gameState.isGameOver ||
            gameState.isVictory ||
            challengeValidationState.hasCompletedOnce
        ) {
            return;
        }

        timerState.hasTimedOut = true;
        timerState.warningLevel = TIMER_WARNING_LEVEL.EXPIRED;
        gameState.remainingTime = 0;
        recordFailedAttempt();
        gameState.gameStatus = GAME_STATUS.GAME_OVER;
        gameState.isPaused = false;
        gameState.isGameOver = true;
        gameState.isVictory = false;

        resetInputState();
        updateObjectives();
        validateChallenge();
        setStatusMessage('Dawn arrived before triangulation completed. Time expired — Click RESTART LEVEL or press R.');
        syncHud();
    }

    /**
     * Updates the active countdown timer using frame delta time while gameplay is running.
     * @param {number} deltaSeconds
     */
    function updateCountdownTimer(deltaSeconds) {
        if (typeof deltaSeconds !== 'number' || !Number.isFinite(deltaSeconds) || deltaSeconds <= 0) {
            return;
        }

        if (
            gameState.gameStatus !== GAME_STATUS.PLAYING ||
            gameState.isPaused ||
            gameState.isGameOver ||
            gameState.isVictory ||
            timerState.hasTimedOut ||
            challengeValidationState.hasCompletedOnce
        ) {
            return;
        }

        playerStats.levelTimeElapsed += deltaSeconds;
        playerStats.totalTimeElapsed += deltaSeconds;

        const previousDisplay = formatTime(gameState.remainingTime);
        gameState.remainingTime = Math.max(0, gameState.remainingTime - deltaSeconds);

        checkTimeWarnings();

        if (gameState.remainingTime === 0) {
            handleTimeout();
            return;
        }

        if (formatTime(gameState.remainingTime) !== previousDisplay) {
            syncHud();
        }
    }

    /* ======================================================================
       CANVAS INITIALIZATION & RESPONSIVE DISPLAY
       ====================================================================== */

    /**
     * Caches the HTML5 Canvas element and initializes its 2D rendering context safely.
     * @returns {boolean} True when canvas and 2D context are available.
     */
    function initializeCanvas() {
        dom.canvas = document.getElementById('gameCanvas');
        if (!dom.canvas || typeof dom.canvas.getContext !== 'function') {
            return false;
        }

        const context = dom.canvas.getContext('2d');
        if (!context) {
            return false;
        }

        dom.ctx = context;
        dom.canvasFrame = dom.canvas.parentElement;

        // Lock internal logical resolution to 1200 x 700
        dom.canvas.width = GAME_CONFIG.logicalWidth;
        dom.canvas.height = GAME_CONFIG.logicalHeight;

        syncAstrolabeGeometry(GAME_CONFIG.logicalWidth, GAME_CONFIG.logicalHeight);
        invalidateEnvironmentCache();
        resizeCanvasDisplay();
        return true;
    }

    /**
     * Resizes the canvas CSS display dimensions responsively while preserving
     * the exact 1200 x 700 (12:7) aspect ratio and logical coordinate space.
     */
    function resizeCanvasDisplay() {
        if (!dom.canvas) {
            return;
        }

        const { logicalWidth, logicalHeight } = GAME_CONFIG;
        const aspectRatio = logicalWidth / logicalHeight;
        const containerWidth = dom.canvasFrame
            ? dom.canvasFrame.clientWidth
            : dom.canvas.clientWidth;

        dom.canvas.style.aspectRatio = `${logicalWidth} / ${logicalHeight}`;
        dom.canvas.style.width = '100%';

        if (containerWidth > 0) {
            const displayHeight = Math.round(containerWidth / aspectRatio);
            dom.canvas.style.height = `${displayHeight}px`;
        } else {
            dom.canvas.style.height = 'auto';
        }
    }

    /* ======================================================================
       RING ALIGNMENT DETECTION & VALIDATION
       ====================================================================== */

    /**
     * Evaluates whether a single altitude ring is within angular tolerance of its target.
     * Handles invalid or missing ring data safely without snapping ring angles.
     * @param {Object} ring
     * @returns {boolean}
     */
    function checkRingAlignment(ring) {
        if (
            !ring ||
            typeof ring.angle !== 'number' ||
            !Number.isFinite(ring.angle) ||
            typeof ring.targetAngle !== 'number' ||
            !Number.isFinite(ring.targetAngle)
        ) {
            return false;
        }

        const tolerance =
            typeof ring.tolerance === 'number' && Number.isFinite(ring.tolerance) && ring.tolerance > 0
                ? ring.tolerance
                : GAME_CONFIG.alignmentToleranceRad;

        const diff = getAngularDifference(ring.angle, ring.targetAngle);
        ring.isAligned = diff <= tolerance;

        if (
            ring.isAligned &&
            !ring.hasAwardedAlignmentScore &&
            isGameplayActive() &&
            !isChallengeConcluded()
        ) {
            ring.hasAwardedAlignmentScore = true;
            recordStat('totalRingAlignments', 1);
            updateScore(GAME_CONFIG.scoring.ringAlignmentPoints);
            showHudFeedback(
                `+${GAME_CONFIG.scoring.ringAlignmentPoints} ${ring.label} ALIGNED`,
                GAME_CONFIG.colors.cyan
            );
        }

        return ring.isAligned;
    }

    /**
     * Handles ring alignment milestone by stopping automatic drift on aligned rings
     * while preserving fine manual adjustment until target triangulation completes.
     */
    function handleAstrolabeAligned() {
        if (astrolabeModel.isPuzzleCompleted) {
            return;
        }

        astrolabeModel.isPuzzleCompleted = true;

        for (let i = 0; i < astrolabeModel.rings.length; i += 1) {
            astrolabeModel.rings[i].manualControl = true;
        }

        syncHud();
        setStatusMessage(
            `ASTROLABE ALIGNED — All ${astrolabeModel.rings.length}/${astrolabeModel.rings.length} rings calibrated! Converge bearings to lock target.`
        );
    }

    /**
     * Checks alignment across all altitude rings, updates aligned count, and triggers
     * one-time completion notice when all rings align simultaneously.
     * @returns {boolean} True when all rings are aligned.
     */
    function checkAllRingsAligned() {
        const rings = astrolabeModel.rings;
        if (!Array.isArray(rings) || rings.length === 0) {
            return false;
        }

        if (isChallengeConcluded()) {
            return true;
        }

        let alignedCount = 0;
        for (let i = 0; i < rings.length; i += 1) {
            if (checkRingAlignment(rings[i])) {
                alignedCount += 1;
            }
        }

        const previousAligned = astrolabeModel.alignedCount;
        astrolabeModel.alignedCount = alignedCount;

        if (alignedCount === rings.length) {
            handleAstrolabeAligned();
            return true;
        }

        astrolabeModel.isPuzzleCompleted = false;

        if (alignedCount !== previousAligned && isGameplayActive()) {
            setStatusMessage(
                `Ring alignment progress: ${alignedCount}/${rings.length} calibrated.`
            );
        }

        return false;
    }

    /* ======================================================================
       STAR-BEARING TRIANGULATION SYSTEM
       ====================================================================== */

    /**
     * Clips a forward ray from (ox, oy) along (dx, dy) cleanly to the laboratory frame bounds.
     * @param {number} ox
     * @param {number} oy
     * @param {number} dx
     * @param {number} dy
     * @param {number} width
     * @param {number} height
     * @param {number} margin
     * @returns {{x: number, y: number}}
     */
    function clipRayToLabBounds(ox, oy, dx, dy, width, height, margin) {
        const minX = margin;
        const maxX = width - margin;
        const minY = margin;
        const maxY = height - margin;
        let tMax = Infinity;

        if (Math.abs(dx) > 1e-6) {
            const tx = dx > 0 ? (maxX - ox) / dx : (minX - ox) / dx;
            if (tx > 0) {
                tMax = Math.min(tMax, tx);
            }
        }

        if (Math.abs(dy) > 1e-6) {
            const ty = dy > 0 ? (maxY - oy) / dy : (minY - oy) / dy;
            if (ty > 0) {
                tMax = Math.min(tMax, ty);
            }
        }

        if (!Number.isFinite(tMax) || tMax < 0) {
            return { x: ox, y: oy };
        }

        return {
            x: ox + dx * tMax,
            y: oy + dy * tMax
        };
    }

    /**
     * Updates each star reference's bearing ray from its paired altitude ring angle.
     */
    function updateStarBearings() {
        const width = GAME_CONFIG.logicalWidth;
        const height = GAME_CONFIG.logicalHeight;
        const metrics = getEnvironmentMetrics(width, height);
        const target = triangulationState.targetPoint;
        if (!target || !Number.isFinite(target.x) || !Number.isFinite(target.y)) {
            triangulationState.establishedCount = 0;
            return;
        }

        const stars = triangulationState.stars;
        const rays = triangulationState.rays;
        const rings = astrolabeModel.rings;

        const triTolerance = getLevelTriangulationTolerance(gameState.currentLevel);
        let establishedCount = 0;

        for (let i = 0; i < stars.length; i += 1) {
            const star = stars[i];
            const ray = rays[i];
            const ring = rings[star.ringIndex];
            if (!star || !ray || !ring) {
                continue;
            }

            const idealAngle = Math.atan2(target.y - star.y, target.x - star.x);
            const angularOffset = getSignedAngularDifference(ring.angle, ring.targetAngle);
            const bearingAngle = idealAngle + angularOffset;
            const dx = Math.cos(bearingAngle);
            const dy = Math.sin(bearingAngle);
            const endPt = clipRayToLabBounds(star.x, star.y, dx, dy, width, height, metrics.margin + 8);

            const toTargetX = target.x - star.x;
            const toTargetY = target.y - star.y;
            const forwardDot = toTargetX * dx + toTargetY * dy;
            const perpDistance = forwardDot > 0
                ? Math.abs(toTargetX * dy - toTargetY * dx)
                : Infinity;

            ray.ox = star.x;
            ray.oy = star.y;
            ray.dx = dx;
            ray.dy = dy;
            ray.angle = bearingAngle;
            ray.endX = endPt.x;
            ray.endY = endPt.y;
            ray.distanceToTarget = perpDistance;
            ray.isEstablished =
                Boolean(ring.isAligned) &&
                Number.isFinite(perpDistance) &&
                perpDistance <= triTolerance;

            if (ray.isEstablished) {
                establishedCount += 1;
            }
        }

        triangulationState.establishedCount = establishedCount;
    }

    /**
     * Calculates the forward intersection point of two bearing rays.
     * Safely returns null for parallel, nearly parallel, or backward-diverging rays.
     * @param {Object} rayA
     * @param {Object} rayB
     * @returns {{x: number, y: number}|null}
     */
    function calculateLineIntersection(rayA, rayB) {
        if (
            !rayA ||
            !rayB ||
            !Number.isFinite(rayA.ox) ||
            !Number.isFinite(rayA.oy) ||
            !Number.isFinite(rayA.dx) ||
            !Number.isFinite(rayA.dy) ||
            !Number.isFinite(rayB.ox) ||
            !Number.isFinite(rayB.oy) ||
            !Number.isFinite(rayB.dx) ||
            !Number.isFinite(rayB.dy)
        ) {
            return null;
        }

        const determinant = rayA.dx * rayB.dy - rayA.dy * rayB.dx;
        if (Math.abs(determinant) < 1e-5) {
            return null;
        }

        const diffX = rayB.ox - rayA.ox;
        const diffY = rayB.oy - rayA.oy;

        const tA = (diffX * rayB.dy - diffY * rayB.dx) / determinant;
        const tB = (diffX * rayA.dy - diffY * rayA.dx) / determinant;

        if (!Number.isFinite(tA) || !Number.isFinite(tB) || tA <= 0 || tB <= 0) {
            return null;
        }

        const ix = rayA.ox + tA * rayA.dx;
        const iy = rayA.oy + tA * rayA.dy;

        if (!Number.isFinite(ix) || !Number.isFinite(iy)) {
            return null;
        }

        return { x: ix, y: iy };
    }

    /**
     * Evaluates bearing convergence and determines whether triangulation identifies the target.
     * @returns {boolean} True when triangulation successfully locks onto the target.
     */
    function checkTriangulation() {
        updateStarBearings();

        const rays = triangulationState.rays;
        const target = triangulationState.targetPoint;
        if (
            !target ||
            !Number.isFinite(target.x) ||
            !Number.isFinite(target.y) ||
            !Array.isArray(rays) ||
            rays.length === 0
        ) {
            triangulationState.intersections = [];
            triangulationState.convergenceCentroid = null;
            triangulationState.isConverging = false;
            triangulationState.isIncorrectConvergence = false;
            triangulationState.isTriangulated = false;
            return false;
        }

        const intersections = [];

        for (let i = 0; i < rays.length; i += 1) {
            for (let j = i + 1; j < rays.length; j += 1) {
                const pt = calculateLineIntersection(rays[i], rays[j]);
                if (
                    pt &&
                    pt.x >= 0 &&
                    pt.x <= GAME_CONFIG.logicalWidth &&
                    pt.y >= 0 &&
                    pt.y <= GAME_CONFIG.logicalHeight
                ) {
                    intersections.push(pt);
                }
            }
        }

        triangulationState.intersections = intersections;

        if (intersections.length >= 2) {
            let sumX = 0;
            let sumY = 0;
            for (let i = 0; i < intersections.length; i += 1) {
                sumX += intersections[i].x;
                sumY += intersections[i].y;
            }
            const cx = sumX / intersections.length;
            const cy = sumY / intersections.length;
            const distToTarget = Math.hypot(cx - target.x, cy - target.y);

            triangulationState.convergenceCentroid = { x: cx, y: cy };

            const wasTriangulated = triangulationState.isTriangulated;
            const triTolerance = getLevelTriangulationTolerance(gameState.currentLevel);
            const isSuccess =
                triangulationState.establishedCount === rays.length &&
                distToTarget <= triTolerance;

            triangulationState.isTriangulated = isSuccess;
            triangulationState.isConverging =
                !isSuccess && distToTarget <= GAME_CONFIG.triangulationWarnPx;
            triangulationState.isIncorrectConvergence =
                !isSuccess && distToTarget > GAME_CONFIG.triangulationWarnPx;

            if (isSuccess && !wasTriangulated && isGameplayActive()) {
                if (!triangulationState.hasAwardedTriangulationScore && !isChallengeConcluded()) {
                    triangulationState.hasAwardedTriangulationScore = true;
                    recordStat('successfulTriangulations', 1);
                    updateScore(GAME_CONFIG.scoring.triangulationPoints);
                    showHudFeedback(
                        `+${GAME_CONFIG.scoring.triangulationPoints} STAR TRIANGULATION`,
                        GAME_CONFIG.colors.tungstenGold
                    );
                }
                setStatusMessage(
                    `ASTROLABE ALIGNED — ${triangulationState.establishedCount}/${rays.length} star bearings triangulated! Target coordinates identified.`
                );
            }
        } else {
            triangulationState.convergenceCentroid = null;
            triangulationState.isConverging = false;
            triangulationState.isIncorrectConvergence = false;
            triangulationState.isTriangulated = false;
        }

        return triangulationState.isTriangulated;
    }

    /* ======================================================================
       OPTICAL APERTURE CALIBRATION SYSTEM (LEVEL 5+)
       ====================================================================== */

    /**
     * Initializes or resets the optical aperture calibration state for a level.
     * @param {number} level
     */
    function initializeAperture(level) {
        const puzzle = getLevelPuzzleConfig(level);
        const cfg = puzzle && puzzle.aperture ? puzzle.aperture : null;

        apertureState.enabled = Boolean(cfg && cfg.enabled);
        apertureState.radius = cfg && typeof cfg.radius === 'number' && cfg.radius > 0
            ? cfg.radius
            : 20;
        apertureState.x = triangulationState.targetPoint.x;
        apertureState.y = triangulationState.targetPoint.y;
        apertureState.isActive = false;
        apertureState.isAligned = false;
        apertureState.isConfirmed = false;
        apertureState.hasAwardedApertureScore = false;
        apertureState.distanceFromCentroid = Infinity;
        apertureState.confirmButtonRect = null;
        apertureState.isConfirmHovered = false;
        apertureState.status = apertureState.enabled
            ? APERTURE_STATUS.SEALED
            : APERTURE_STATUS.DISABLED;
    }

    /**
     * Updates optical aperture activation and bearing alignment status.
     * Aperture remains sealed until all altitude rings are aligned.
     */
    function updateApertureState() {
        if (!apertureState.enabled) {
            apertureState.status = APERTURE_STATUS.DISABLED;
            return;
        }

        if (apertureState.isConfirmed) {
            apertureState.isActive = true;
            apertureState.isAligned = true;
            apertureState.status = APERTURE_STATUS.LOCKED;
            return;
        }

        const thermalReady = !thermalState.enabled || thermalState.isStabilized;
        const ringsReady = Boolean(
            thermalReady &&
            astrolabeModel.isPuzzleCompleted &&
            astrolabeModel.alignedCount === astrolabeModel.rings.length
        );

        if (!ringsReady) {
            apertureState.isActive = false;
            apertureState.isAligned = false;
            apertureState.distanceFromCentroid = Infinity;
            apertureState.status = APERTURE_STATUS.SEALED;
            return;
        }

        apertureState.isActive = true;
        const centroid = triangulationState.convergenceCentroid;
        if (
            centroid &&
            Number.isFinite(centroid.x) &&
            Number.isFinite(centroid.y) &&
            Number.isFinite(apertureState.x) &&
            Number.isFinite(apertureState.y)
        ) {
            const dist = Math.hypot(centroid.x - apertureState.x, centroid.y - apertureState.y);
            apertureState.distanceFromCentroid = dist;

            if (triangulationState.isTriangulated && dist <= apertureState.radius) {
                apertureState.isAligned = true;
                apertureState.status = APERTURE_STATUS.ALIGNED;
            } else {
                apertureState.isAligned = false;
                apertureState.status = APERTURE_STATUS.OUTSIDE;
            }
        } else {
            apertureState.isAligned = false;
            apertureState.distanceFromCentroid = Infinity;
            apertureState.status = APERTURE_STATUS.ACTIVE;
        }
    }

    /**
     * Confirms optical lock when rings are calibrated and star bearings are centered
     * inside the active optical aperture. Requires explicit player interaction.
     * @returns {boolean} True if optical lock was confirmed.
     */
    function confirmApertureLock() {
        if (thermalState.enabled) {
            return confirmThermalOpticalLock();
        }

        if (!apertureState.enabled || apertureState.isConfirmed) {
            return false;
        }

        if (!isGameplayActive()) {
            return false;
        }

        if (areControlsLocked()) {
            setStatusMessage('SYSTEM LOCKED — EMP active. Aperture lock confirmation disabled.');
            return false;
        }

        if (!apertureState.isActive) {
            setStatusMessage('APERTURE SEALED — Calibrate all 3 altitude rings first.');
            showHudFeedback('ALIGN RINGS TO OPEN APERTURE', GAME_CONFIG.colors.tungstenGold);
            return false;
        }

        if (!apertureState.isAligned) {
            const offsetPx = Number.isFinite(apertureState.distanceFromCentroid)
                ? Math.round(apertureState.distanceFromCentroid)
                : '--';
            setStatusMessage(
                `BEARING OUTSIDE APERTURE (${offsetPx}px / ${apertureState.radius}px) — Adjust rings to center intersection.`
            );
            showHudFeedback('OUTSIDE APERTURE WINDOW', GAME_CONFIG.colors.warnRed);
            return false;
        }

        apertureState.isConfirmed = true;
        apertureState.status = APERTURE_STATUS.LOCKED;
        apertureState.isConfirmHovered = false;

        if (!apertureState.hasAwardedApertureScore) {
            apertureState.hasAwardedApertureScore = true;
            updateScore(GAME_CONFIG.scoring.apertureLockPoints);
        }

        detectTarget();
        updateObjectives();
        validateChallenge();
        return true;
    }

    /* ======================================================================
       INTERACTIVE THERMAL MANAGEMENT SYSTEM (LEVEL 6+)
       ====================================================================== */

    /**
     * Resolves merged thermal management configuration for the specified level.
     * @param {number} level
     * @returns {Object|null}
     */
    function getLevelThermalConfig(level) {
        const puzzle = getLevelPuzzleConfig(level);
        return puzzle && puzzle.thermal && puzzle.thermal.enabled ? puzzle.thermal : null;
    }

    /**
     * Initializes or resets thermal management state and cooling resources for a level.
     * @param {number} level
     */
    function initializeThermal(level) {
        const cfg = getLevelThermalConfig(level);

        thermalState.enabled = Boolean(cfg);
        thermalState.coolantMax = cfg ? cfg.coolantMax : 100;
        thermalState.coolant = thermalState.coolantMax;
        thermalState.coolantCooldown = 0;
        thermalState.stabilizationTimer = 0;
        thermalState.requiredHoldSeconds = cfg ? cfg.requiredHoldSeconds : 4.0;
        thermalState.isSafe = false;
        thermalState.isStabilized = false;
        thermalState.isLockConfirmed = false;
        thermalState.hasAwardedStabilizationScore = false;
        thermalState.hasAwardedLockScore = false;
        thermalState.overheatTimer = 0;
        thermalState.ventCount = 0;
        thermalState.ventButtonRect = null;
        thermalState.confirmButtonRect = null;
        thermalState.isVentHovered = false;
        thermalState.isConfirmHovered = false;

        if (!cfg) {
            thermalState.temperature = GAME_CONFIG.anodes.ambientTemp;
            thermalState.status = THERMAL_STATUS.DISABLED;
            return;
        }

        const initialTemps = Array.isArray(cfg.initialAnodeTemps)
            ? cfg.initialAnodeTemps
            : [76, 76, 76];
        let sum = 0;
        for (let i = 0; i < initialTemps.length; i += 1) {
            sum += initialTemps[i];
        }
        thermalState.temperature = sum / initialTemps.length;
        syncThermalFromAnodes();
    }

    /**
     * Recomputes central chamber thermal temperature and status from individual anodes.
     */
    function syncThermalFromAnodes() {
        const cfg = getLevelThermalConfig(gameState.currentLevel);
        if (!thermalState.enabled || !cfg) {
            thermalState.status = THERMAL_STATUS.DISABLED;
            thermalState.isSafe = false;
            return;
        }

        const anodes = anodeHazardState.anodes;
        let sum = 0;
        let count = 0;
        for (let i = 0; i < anodes.length; i += 1) {
            if (Number.isFinite(anodes[i].temperature)) {
                sum += anodes[i].temperature;
                count += 1;
            }
        }

        const avgTemp = count > 0 ? sum / count : cfg.minTemp;
        thermalState.temperature = Math.max(cfg.minTemp, Math.min(cfg.maxTemp, avgTemp));
        thermalState.isSafe = thermalState.temperature <= cfg.safeThreshold;

        if (thermalState.temperature >= cfg.overheatThreshold) {
            thermalState.status = THERMAL_STATUS.OVERHEATED;
        } else if (thermalState.temperature >= cfg.criticalThreshold) {
            thermalState.status = THERMAL_STATUS.CRITICAL;
        } else if (thermalState.temperature > cfg.safeThreshold) {
            thermalState.status = THERMAL_STATUS.WARNING;
        } else {
            thermalState.status = THERMAL_STATUS.SAFE;
        }
    }

    /**
     * Advances coolant regeneration, cooldown timers, thermal stabilization hold progress,
     * and overheat penalties during active gameplay. Freezes on pause, victory, and game over.
     * @param {number} deltaTime
     */
    function updateThermalState(deltaTime) {
        if (
            !thermalState.enabled ||
            typeof deltaTime !== 'number' ||
            !Number.isFinite(deltaTime) ||
            deltaTime <= 0
        ) {
            return;
        }

        if (!isGameplayActive() || isChallengeConcluded()) {
            return;
        }

        const cfg = getLevelThermalConfig(gameState.currentLevel);
        if (!cfg) {
            return;
        }

        if (thermalState.coolantCooldown > 0) {
            thermalState.coolantCooldown = Math.max(0, thermalState.coolantCooldown - deltaTime);
        }

        thermalState.coolant = Math.min(
            thermalState.coolantMax,
            thermalState.coolant + cfg.coolantRegenPerSec * deltaTime
        );

        syncThermalFromAnodes();

        if (!thermalState.isStabilized) {
            if (thermalState.isSafe) {
                thermalState.stabilizationTimer = Math.min(
                    thermalState.requiredHoldSeconds,
                    thermalState.stabilizationTimer + deltaTime
                );
                if (thermalState.stabilizationTimer >= thermalState.requiredHoldSeconds) {
                    thermalState.isStabilized = true;
                    if (!thermalState.hasAwardedStabilizationScore) {
                        thermalState.hasAwardedStabilizationScore = true;
                        updateScore(GAME_CONFIG.scoring.thermalStabilizationPoints);
                        showHudFeedback(
                            `+${GAME_CONFIG.scoring.thermalStabilizationPoints} THERMAL STABILIZED`,
                            GAME_CONFIG.colors.alignedGreen
                        );
                    }
                    setStatusMessage(
                        'THERMAL STABILIZED — Objective 1 complete! Align all 3 rings while managing chamber heat.'
                    );
                }
            } else if (thermalState.stabilizationTimer > 0) {
                thermalState.stabilizationTimer = Math.max(
                    0,
                    thermalState.stabilizationTimer - deltaTime * 0.6
                );
            }
        }

        if (thermalState.status === THERMAL_STATUS.OVERHEATED) {
            thermalState.overheatTimer += deltaTime;
            if (thermalState.overheatTimer >= cfg.overheatPenaltyInterval) {
                thermalState.overheatTimer = 0;
                recordStat('hazardCollisions', 1);
                updateScore(-GAME_CONFIG.anodes.scorePenalty);
                updateLives(-1);
                showHudFeedback(
                    `OVERHEAT! -${GAME_CONFIG.anodes.scorePenalty}pts / -1 LIFE`,
                    GAME_CONFIG.colors.warnRed
                );
                if (!gameState.isGameOver) {
                    adjustTimer(-GAME_CONFIG.timer.hazardTimePenaltySeconds);
                }
                if (!gameState.isGameOver) {
                    setStatusMessage(
                        `CHAMBER OVERHEATED (>=${cfg.overheatThreshold}°C) — Press [C] to vent coolant immediately!`
                    );
                }
            }
        } else {
            thermalState.overheatTimer = 0;
        }
    }

    /**
     * Triggers an active coolant vent pulse to reduce anode and chamber temperatures.
     * Mechanical coolant bypass remains operable even during EMP interference.
     * @returns {boolean} True if coolant vent succeeded.
     */
    function ventCoolant() {
        if (!thermalState.enabled || !isGameplayActive() || isChallengeConcluded()) {
            return false;
        }

        const cfg = getLevelThermalConfig(gameState.currentLevel);
        if (!cfg) {
            return false;
        }

        if (thermalState.coolantCooldown > 0) {
            setStatusMessage(
                `COOLANT REPRESSURIZING — Ready in ${thermalState.coolantCooldown.toFixed(1)}s.`
            );
            return false;
        }

        if (thermalState.coolant < cfg.coolantCost) {
            setStatusMessage(
                `INSUFFICIENT COOLANT (${Math.round(thermalState.coolant)}/${cfg.coolantCost}) — Regenerating...`
            );
            showHudFeedback('LOW COOLANT RESERVE', GAME_CONFIG.colors.tungstenGold);
            return false;
        }

        thermalState.coolant = Math.max(0, thermalState.coolant - cfg.coolantCost);
        thermalState.coolantCooldown = cfg.coolantCooldownSeconds;
        thermalState.ventCount += 1;

        const span = Math.max(1, cfg.criticalThreshold - cfg.minTemp);
        let critCount = 0;

        for (let i = 0; i < anodeHazardState.anodes.length; i += 1) {
            const anode = anodeHazardState.anodes[i];
            anode.temperature = Math.max(cfg.minTemp, anode.temperature - cfg.coolantDropAmount);
            anode.heatLevel = Math.max(0, Math.min(1, (anode.temperature - cfg.minTemp) / span));
            if (anode.temperature >= cfg.criticalThreshold) {
                anode.status = ANODE_STATUS.CRITICAL;
                critCount += 1;
            } else if (anode.temperature > cfg.safeThreshold) {
                anode.status = ANODE_STATUS.HEATING;
            } else {
                anode.status = ANODE_STATUS.NORMAL;
            }
        }

        anodeHazardState.criticalCount = critCount;
        syncThermalFromAnodes();

        showHudFeedback(
            `COOLANT VENTED (-${cfg.coolantDropAmount}°C)`,
            GAME_CONFIG.colors.cyan
        );
        setStatusMessage(
            `Coolant vented — Chamber at ${Math.round(thermalState.temperature)}°C (${thermalState.status}).`
        );
        updateObjectives();
        return true;
    }

    /**
     * Confirms Level 6 Thermal Optical Lock when stabilization, rings, triangulation,
     * and safe chamber temperature are all active. Requires explicit player confirmation.
     * @returns {boolean} True if lock succeeded.
     */
    function confirmThermalOpticalLock() {
        if (!thermalState.enabled || thermalState.isLockConfirmed) {
            return false;
        }

        if (!isGameplayActive()) {
            return false;
        }

        if (areControlsLocked()) {
            setStatusMessage('SYSTEM LOCKED — EMP active. Thermal optical lock disabled.');
            return false;
        }

        const cfg = getLevelThermalConfig(gameState.currentLevel);
        const tolDeg = ((getLevelPuzzleConfig(gameState.currentLevel).toleranceRad || GAME_CONFIG.alignmentToleranceRad) * 180 / Math.PI).toFixed(1);

        if (!thermalState.isStabilized) {
            setStatusMessage(
                `OBJECTIVE 1 INCOMPLETE — Stabilize chamber temperature (<=${cfg ? cfg.safeThreshold : 55}°C for ${thermalState.requiredHoldSeconds.toFixed(1)}s) first.`
            );
            showHudFeedback('STABILIZE THERMAL FIRST', GAME_CONFIG.colors.tungstenGold);
            return false;
        }

        if (!astrolabeModel.isPuzzleCompleted || astrolabeModel.alignedCount !== astrolabeModel.rings.length) {
            setStatusMessage(`RINGS UNALIGNED — Calibrate all 3 altitude rings within ${tolDeg}° first.`);
            return false;
        }

        if (apertureState.enabled && (!apertureState.isActive || !apertureState.isAligned)) {
            const offsetPx = Number.isFinite(apertureState.distanceFromCentroid)
                ? Math.round(apertureState.distanceFromCentroid)
                : '--';
            setStatusMessage(
                `BEARING OUTSIDE APERTURE (${offsetPx}px / ${apertureState.radius}px) — Align bearings inside Dawn Aperture first.`
            );
            showHudFeedback('ALIGN DAWN APERTURE', GAME_CONFIG.colors.warnRed);
            return false;
        }

        if (!triangulationState.isTriangulated) {
            setStatusMessage('TRIANGULATION INCOMPLETE — Converge star bearings on target.');
            return false;
        }

        if (!thermalState.isSafe) {
            const limit = cfg ? cfg.safeThreshold : 55;
            setStatusMessage(
                `THERMAL OUT OF SAFE RANGE (${Math.round(thermalState.temperature)}°C > ${limit}°C) — Press [C] to cool chamber before locking!`
            );
            showHudFeedback(`COOL BELOW ${limit}°C TO LOCK`, GAME_CONFIG.colors.warnRed);
            return false;
        }

        thermalState.isLockConfirmed = true;
        thermalState.isConfirmHovered = false;

        if (apertureState.enabled) {
            apertureState.isConfirmed = true;
            apertureState.status = APERTURE_STATUS.LOCKED;
            apertureState.isConfirmHovered = false;
        }

        if (!thermalState.hasAwardedLockScore) {
            thermalState.hasAwardedLockScore = true;
            updateScore(GAME_CONFIG.scoring.thermalLockPoints);
        }

        detectTarget();
        updateObjectives();
        validateChallenge();
        return true;
    }

    /* ======================================================================
       TARGET DETECTION & MISSION OBJECTIVES SYSTEM
       ====================================================================== */

    /**
     * Initializes mission objectives for the specified level from expandable presets.
     * @param {number} level
     */
    function initializeObjectives(level) {
        const resolvedLevel = isValidLevel(level) ? level : GAME_CONFIG.initialLevel;
        const presetList =
            LEVEL_OBJECTIVE_PRESETS[resolvedLevel] || LEVEL_OBJECTIVE_PRESETS[GAME_CONFIG.initialLevel];

        missionState.objectives = presetList.map((item) => ({
            id: item.id,
            type: item.type,
            title: item.title,
            description: item.description,
            status: item.initialStatus || OBJECTIVE_STATUS.ACTIVE
        }));
        missionState.activeObjectiveIndex = 0;
        missionState.completedCount = 0;
        missionState.totalCount = missionState.objectives.length;
        missionState.targetDetected = false;
        missionState.detectedPosition = null;
        missionState.scanPhase = 0;

        gameState.targetsCompleted = 0;
        gameState.totalTargets = missionState.totalCount;
    }

    /**
     * Evaluates whether target detection conditions (ring alignment, triangulation,
     * valid finite coordinates, and detection tolerance) are all satisfied.
     * Prevents invalid positions and repeated detections after target lock.
     * @returns {boolean} True if target is detected (now or already locked).
     */
    function detectTarget() {
        if (missionState.targetDetected) {
            return true;
        }

        if (!isGameplayActive()) {
            return false;
        }

        const target = triangulationState.targetPoint;
        const centroid = triangulationState.convergenceCentroid;
        const rings = astrolabeModel.rings;
        const rays = triangulationState.rays;

        if (
            !target ||
            !centroid ||
            !Number.isFinite(target.x) ||
            !Number.isFinite(target.y) ||
            !Number.isFinite(centroid.x) ||
            !Number.isFinite(centroid.y) ||
            !Array.isArray(rings) ||
            rings.length === 0 ||
            !Array.isArray(rays) ||
            rays.length === 0
        ) {
            return false;
        }

        if (
            astrolabeModel.alignedCount !== rings.length ||
            !triangulationState.isTriangulated ||
            triangulationState.establishedCount !== rays.length
        ) {
            return false;
        }

        if (apertureState.enabled && (!apertureState.isActive || !apertureState.isAligned || !apertureState.isConfirmed)) {
            return false;
        }

        if (thermalState.enabled && (!thermalState.isStabilized || !thermalState.isSafe || !thermalState.isLockConfirmed)) {
            return false;
        }

        const detectionTolerance = Math.min(
            GAME_CONFIG.targetDetectionTolerancePx,
            getLevelTriangulationTolerance(gameState.currentLevel)
        );
        const distToTarget = Math.hypot(centroid.x - target.x, centroid.y - target.y);
        if (!Number.isFinite(distToTarget) || distToTarget > detectionTolerance) {
            return false;
        }

        missionState.targetDetected = true;
        missionState.detectedPosition = { x: target.x, y: target.y };
        updateObjectives();
        recordStat('targetsDetected', 1);
        updateScore(GAME_CONFIG.scoring.targetDetectionPoints);
        showHudFeedback(
            `+${GAME_CONFIG.scoring.targetDetectionPoints} TARGET IDENTIFIED`,
            GAME_CONFIG.colors.alignedGreen
        );
        setStatusMessage(
            `MISSION OBJECTIVE COMPLETED — Celestial target identified (+${GAME_CONFIG.scoring.targetDetectionPoints} pts)!`
        );
        return true;
    }

    /**
     * Updates mission objective states (LOCKED, ACTIVE, COMPLETED, FAILED) and progress counts.
     */
    function updateObjectives() {
        const objectives = missionState.objectives;
        if (!Array.isArray(objectives) || objectives.length === 0) {
            return;
        }

        let completedCount = 0;
        let nextActiveIndex = -1;

        for (let i = 0; i < objectives.length; i += 1) {
            const obj = objectives[i];

            if (
                gameState.isGameOver &&
                (obj.status === OBJECTIVE_STATUS.ACTIVE || obj.status === OBJECTIVE_STATUS.LOCKED)
            ) {
                obj.status = OBJECTIVE_STATUS.FAILED;
                continue;
            }

            if (
                obj.type === 'THERMAL_STABILIZATION' &&
                thermalState.enabled &&
                thermalState.isStabilized &&
                obj.status === OBJECTIVE_STATUS.ACTIVE
            ) {
                obj.status = OBJECTIVE_STATUS.COMPLETED;
            }

            if (
                obj.type === 'RING_ALIGNMENT' &&
                astrolabeModel.isPuzzleCompleted &&
                astrolabeModel.alignedCount === astrolabeModel.rings.length &&
                obj.status === OBJECTIVE_STATUS.ACTIVE
            ) {
                obj.status = OBJECTIVE_STATUS.COMPLETED;
            }

            if (
                obj.type === 'APERTURE_ALIGNMENT' &&
                apertureState.enabled &&
                apertureState.isActive &&
                apertureState.isAligned &&
                obj.status === OBJECTIVE_STATUS.ACTIVE
            ) {
                obj.status = OBJECTIVE_STATUS.COMPLETED;
            }

            if (
                obj.type === 'APERTURE_CONFIRM' &&
                apertureState.enabled &&
                apertureState.isConfirmed &&
                obj.status === OBJECTIVE_STATUS.ACTIVE
            ) {
                obj.status = OBJECTIVE_STATUS.COMPLETED;
            }

            if (
                obj.type === 'THERMAL_OPTICAL_LOCK' &&
                thermalState.enabled &&
                thermalState.isLockConfirmed &&
                obj.status === OBJECTIVE_STATUS.ACTIVE
            ) {
                obj.status = OBJECTIVE_STATUS.COMPLETED;
            }

            if (
                obj.type === 'TARGET_DETECTION' &&
                missionState.targetDetected &&
                obj.status === OBJECTIVE_STATUS.ACTIVE
            ) {
                obj.status = OBJECTIVE_STATUS.COMPLETED;
            }

            if (obj.status === OBJECTIVE_STATUS.COMPLETED) {
                completedCount += 1;
            } else if (obj.status === OBJECTIVE_STATUS.ACTIVE && nextActiveIndex === -1) {
                nextActiveIndex = i;
            }
        }

        // Unlock the next LOCKED objective if no ACTIVE objective remains and not game over
        if (!gameState.isGameOver && nextActiveIndex === -1) {
            for (let i = 0; i < objectives.length; i += 1) {
                if (objectives[i].status === OBJECTIVE_STATUS.LOCKED) {
                    objectives[i].status = OBJECTIVE_STATUS.ACTIVE;
                    nextActiveIndex = i;
                    if (
                        (objectives[i].type === 'TARGET_DETECTION' && missionState.targetDetected) ||
                        (objectives[i].type === 'RING_ALIGNMENT' &&
                            astrolabeModel.isPuzzleCompleted &&
                            astrolabeModel.alignedCount === astrolabeModel.rings.length) ||
                        (objectives[i].type === 'APERTURE_ALIGNMENT' &&
                            apertureState.enabled &&
                            apertureState.isActive &&
                            apertureState.isAligned)
                    ) {
                        objectives[i].status = OBJECTIVE_STATUS.COMPLETED;
                        completedCount += 1;
                        nextActiveIndex = -1;
                        continue;
                    }
                    break;
                }
            }
        }

        missionState.completedCount = completedCount;
        missionState.totalCount = objectives.length;
        missionState.activeObjectiveIndex =
            nextActiveIndex !== -1 ? nextActiveIndex : Math.max(0, objectives.length - 1);

        gameState.targetsCompleted = completedCount;
        gameState.totalTargets = objectives.length;
    }

    /* ======================================================================
       EMP PULSE HAZARD & SWITCH-LOCKING SYSTEM
       ====================================================================== */

    /**
     * Initializes or resets the EMP hazard scheduler and clears any active control lock.
     */
    function initializeEmp() {
        const cfg = getLevelEmpConfig(gameState.currentLevel);
        empState.status = EMP_STATUS.INACTIVE;
        empState.stateTimer = 0;
        empState.stateDuration = 0;
        empState.elapsedGameplaySeconds = 0;
        empState.nextTriggerTime = cfg.initialDelaySeconds;
        empState.pulsePhase = 0;
        empState.cycleCount = 0;
    }

    /**
     * Returns true when EMP surge is actively locking astrolabe ring switch controls.
     * @returns {boolean}
     */
    function areControlsLocked() {
        return empState.status === EMP_STATUS.ACTIVE;
    }

    /**
     * Advances EMP scheduling and warning/active/recovery transitions using deltaTime.
     * Never activates while paused, reset, completed, or game over.
     * @param {number} deltaTime Elapsed frame time in seconds.
     */
    function updateEmpState(deltaTime) {
        if (typeof deltaTime !== 'number' || !Number.isFinite(deltaTime) || deltaTime <= 0) {
            return;
        }

        if (!isGameplayActive() || isChallengeConcluded()) {
            return;
        }

        const cfg = getLevelEmpConfig(gameState.currentLevel);
        empState.pulsePhase += deltaTime * 4;

        if (empState.status === EMP_STATUS.INACTIVE) {
            empState.elapsedGameplaySeconds += deltaTime;
            if (empState.elapsedGameplaySeconds >= empState.nextTriggerTime) {
                empState.status = EMP_STATUS.WARNING;
                empState.stateTimer = cfg.warningDuration;
                empState.stateDuration = cfg.warningDuration;
                empState.nextTriggerTime = Infinity;
                setStatusMessage(
                    `EMP WARNING — Electromagnetic surge detected (${cfg.warningDuration.toFixed(1)}s)!`
                );
            }
            return;
        }

        empState.stateTimer = Math.max(0, empState.stateTimer - deltaTime);

        if (empState.status === EMP_STATUS.WARNING) {
            if (empState.stateTimer === 0) {
                empState.status = EMP_STATUS.ACTIVE;
                empState.stateTimer = cfg.activeDuration;
                empState.stateDuration = cfg.activeDuration;
                empState.cycleCount += 1;
                recordStat('empEncounters', 1);
                showHudFeedback('EMP SWITCH LOCK ACTIVE', GAME_CONFIG.colors.warnRed);
                handleMouseUp();
                setStatusMessage(
                    `SYSTEM LOCKED — EMP pulse active! Ring controls disabled for ${cfg.activeDuration.toFixed(1)}s.`
                );
            }
            return;
        }

        if (empState.status === EMP_STATUS.ACTIVE) {
            if (empState.stateTimer === 0) {
                empState.status = EMP_STATUS.RECOVERY;
                empState.stateTimer = cfg.recoveryDuration;
                empState.stateDuration = cfg.recoveryDuration;
                setStatusMessage('EMP RECOVERY — Re-stabilizing astrolabe switch circuits...');
            }
            return;
        }

        if (empState.status === EMP_STATUS.RECOVERY) {
            if (empState.stateTimer === 0) {
                empState.status = EMP_STATUS.INACTIVE;
                empState.stateTimer = 0;
                empState.stateDuration = 0;
                empState.nextTriggerTime = empState.elapsedGameplaySeconds + cfg.cooldownSeconds;
                setStatusMessage('CONTROLS RESTORED — Astrolabe ring switches back online.');
            }
        }
    }

    /* ======================================================================
       OVERHEATING GLASS ANODE HAZARD SYSTEM
       ====================================================================== */

    /**
     * Updates glass anode world coordinates proportionally from astrolabe ring radii.
     */
    function syncAnodePositions() {
        const { centerX, centerY, outerRadius, rings } = astrolabeModel;
        const anodes = anodeHazardState.anodes;

        for (let i = 0; i < anodes.length; i += 1) {
            const anode = anodes[i];
            const ring = rings[anode.ringIndex];
            const orbitR = ring && ring.radius > 0
                ? ring.radius
                : Math.round(outerRadius * (ring ? ring.radiusRatio : 0.56));
            const ax = centerX + Math.cos(anode.orbitAngle) * orbitR;
            const ay = centerY + Math.sin(anode.orbitAngle) * orbitR;

            if (Number.isFinite(ax) && Number.isFinite(ay)) {
                anode.x = ax;
                anode.y = ay;
            }
        }
    }

    /**
     * Initializes or resets all glass anode hazards to baseline temperatures and states.
     */
    function initializeAnodes() {
        const cfg = GAME_CONFIG.anodes;
        const puzzle = getLevelPuzzleConfig(gameState.currentLevel);
        const thermalCfg = getLevelThermalConfig(gameState.currentLevel);
        const heatScale =
            typeof puzzle.anodeHeatScale === 'number' && puzzle.anodeHeatScale > 0
                ? puzzle.anodeHeatScale
                : 1;
        const baseMin = thermalCfg ? thermalCfg.minTemp : cfg.ambientTemp;
        const baseCrit = thermalCfg ? thermalCfg.criticalThreshold : cfg.criticalTemp;
        const baseHeat = thermalCfg ? thermalCfg.safeThreshold : cfg.heatingThresholdTemp;
        const span = Math.max(1, baseCrit - baseMin);

        anodeHazardState.criticalCount = 0;
        anodeHazardState.nearCriticalAnode = null;
        anodeHazardState.invulnerabilityTimer = 0;
        anodeHazardState.lastPenaltyAnodeId = null;
        anodeHazardState.activeCollidingAnodeIds.clear();

        let critCount = 0;
        for (let i = 0; i < anodeHazardState.anodes.length; i += 1) {
            const anode = anodeHazardState.anodes[i];
            const spec = GLASS_ANODE_BLUEPRINTS[i];
            const startTemp =
                thermalCfg &&
                Array.isArray(thermalCfg.initialAnodeTemps) &&
                typeof thermalCfg.initialAnodeTemps[i] === 'number'
                    ? thermalCfg.initialAnodeTemps[i]
                    : spec.initialTemp;
            const rate =
                thermalCfg &&
                Array.isArray(thermalCfg.anodeHeatRates) &&
                typeof thermalCfg.anodeHeatRates[i] === 'number'
                    ? thermalCfg.anodeHeatRates[i]
                    : spec.heatRate * heatScale;

            anode.heatRate = rate;
            anode.temperature = startTemp;
            anode.heatLevel = Math.max(0, Math.min(1, (startTemp - baseMin) / span));
            if (startTemp >= baseCrit) {
                anode.status = ANODE_STATUS.CRITICAL;
                critCount += 1;
            } else if (startTemp >= baseHeat) {
                anode.status = ANODE_STATUS.HEATING;
            } else {
                anode.status = ANODE_STATUS.NORMAL;
            }
            anode.criticalTimer = 0;
        }

        anodeHazardState.criticalCount = critCount;
        syncAnodePositions();
    }

    /**
     * Smoothly updates glass anode heating, critical duration, and cooling using deltaTime.
     * Pauses thermal updates when paused, reset, completed, or game over.
     * @param {number} deltaTime Elapsed frame time in seconds.
     */
    function updateAnodeHazards(deltaTime) {
        if (typeof deltaTime !== 'number' || !Number.isFinite(deltaTime) || deltaTime <= 0) {
            return;
        }

        if (!isGameplayActive() || isChallengeConcluded()) {
            return;
        }

        const cfg = GAME_CONFIG.anodes;
        const thermalCfg = getLevelThermalConfig(gameState.currentLevel);

        if (anodeHazardState.invulnerabilityTimer > 0) {
            anodeHazardState.invulnerabilityTimer = Math.max(
                0,
                anodeHazardState.invulnerabilityTimer - deltaTime
            );
        }

        if (thermalCfg) {
            const tempSpan = Math.max(1, thermalCfg.criticalThreshold - thermalCfg.minTemp);
            let criticalCount = 0;

            for (let i = 0; i < anodeHazardState.anodes.length; i += 1) {
                const anode = anodeHazardState.anodes[i];
                if (!Number.isFinite(anode.temperature)) {
                    anode.temperature = thermalCfg.minTemp;
                }

                anode.temperature = Math.min(
                    thermalCfg.maxTemp,
                    anode.temperature + anode.heatRate * deltaTime
                );
                anode.heatLevel = Math.max(
                    0,
                    Math.min(1, (anode.temperature - thermalCfg.minTemp) / tempSpan)
                );

                if (anode.temperature >= thermalCfg.criticalThreshold) {
                    anode.status = ANODE_STATUS.CRITICAL;
                    criticalCount += 1;
                } else if (anode.temperature > thermalCfg.safeThreshold) {
                    anode.status = ANODE_STATUS.HEATING;
                } else {
                    anode.status = ANODE_STATUS.NORMAL;
                }
            }

            anodeHazardState.criticalCount = criticalCount;
            return;
        }

        const tempSpan = Math.max(1, cfg.criticalTemp - cfg.ambientTemp);
        let criticalCount = 0;

        for (let i = 0; i < anodeHazardState.anodes.length; i += 1) {
            const anode = anodeHazardState.anodes[i];
            if (!Number.isFinite(anode.temperature)) {
                anode.temperature = cfg.ambientTemp;
            }

            if (anode.status === ANODE_STATUS.NORMAL || anode.status === ANODE_STATUS.HEATING) {
                anode.temperature = Math.min(
                    cfg.maxTemp,
                    anode.temperature + anode.heatRate * deltaTime
                );
                anode.heatLevel = Math.max(
                    0,
                    Math.min(1, (anode.temperature - cfg.ambientTemp) / tempSpan)
                );

                if (anode.temperature >= cfg.criticalTemp) {
                    anode.status = ANODE_STATUS.CRITICAL;
                    anode.criticalTimer = cfg.criticalDuration;
                    anode.heatLevel = 1;
                } else if (anode.temperature >= cfg.heatingThresholdTemp) {
                    anode.status = ANODE_STATUS.HEATING;
                } else {
                    anode.status = ANODE_STATUS.NORMAL;
                }
            } else if (anode.status === ANODE_STATUS.CRITICAL) {
                anode.criticalTimer = Math.max(0, anode.criticalTimer - deltaTime);
                anode.heatLevel = 1;

                if (anode.criticalTimer === 0) {
                    anode.status = ANODE_STATUS.COOLDOWN;
                }
            } else if (anode.status === ANODE_STATUS.COOLDOWN) {
                anode.temperature = Math.max(
                    cfg.ambientTemp,
                    anode.temperature - cfg.coolingRatePerSec * deltaTime
                );
                anode.heatLevel = Math.max(
                    0,
                    Math.min(1, (anode.temperature - cfg.ambientTemp) / tempSpan)
                );

                if (anode.temperature <= cfg.ambientTemp + 0.5) {
                    anode.temperature = cfg.ambientTemp;
                    anode.heatLevel = 0;
                    anode.status = ANODE_STATUS.NORMAL;
                }
            }

            if (anode.status === ANODE_STATUS.CRITICAL) {
                criticalCount += 1;
            }
        }

        anodeHazardState.criticalCount = criticalCount;
    }

    /**
     * Applies a controlled penalty when the player interacts with an active critical anode,
     * triggering brief invulnerability and updating lives/score safely.
     * @param {Object} anode
     */
    function applyAnodePenalty(anode) {
        if (!anode || anodeHazardState.invulnerabilityTimer > 0) {
            return;
        }

        const cfg = GAME_CONFIG.anodes;
        anodeHazardState.invulnerabilityTimer = cfg.invulnerabilityDuration;
        anodeHazardState.lastPenaltyAnodeId = anode.id;

        recordStat('hazardCollisions', 1);
        updateScore(-cfg.scorePenalty);
        updateLives(-1);
        showHudFeedback(
            `-${cfg.scorePenalty}pts / -${GAME_CONFIG.timer.hazardTimePenaltySeconds}s ANODE`,
            GAME_CONFIG.colors.warnRed
        );

        if (!gameState.isGameOver) {
            adjustTimer(-GAME_CONFIG.timer.hazardTimePenaltySeconds);
        }

        if (!gameState.isGameOver) {
            setStatusMessage(
                `THERMAL PENALTY — Critical anode ${anode.id} contact! -1 Life, -${cfg.scorePenalty} Score, -${GAME_CONFIG.timer.hazardTimePenaltySeconds}s Time.`
            );
        }
    }

    /* ======================================================================
       REUSABLE COLLISION DETECTION SYSTEM
       ====================================================================== */

    /**
     * Validates that a circle object has finite coordinates and a non-negative radius.
     * @param {{x: number, y: number, radius: number}} circle
     * @returns {boolean}
     */
    function isValidCircle(circle) {
        return Boolean(
            circle &&
            typeof circle.x === 'number' &&
            typeof circle.y === 'number' &&
            typeof circle.radius === 'number' &&
            Number.isFinite(circle.x) &&
            Number.isFinite(circle.y) &&
            Number.isFinite(circle.radius) &&
            circle.radius >= 0
        );
    }

    /**
     * Validates that a rectangle object has finite coordinates and non-negative dimensions.
     * @param {{x: number, y: number, width: number, height: number}} rect
     * @returns {boolean}
     */
    function isValidRect(rect) {
        return Boolean(
            rect &&
            typeof rect.x === 'number' &&
            typeof rect.y === 'number' &&
            typeof rect.width === 'number' &&
            typeof rect.height === 'number' &&
            Number.isFinite(rect.x) &&
            Number.isFinite(rect.y) &&
            Number.isFinite(rect.width) &&
            Number.isFinite(rect.height) &&
            rect.width >= 0 &&
            rect.height >= 0
        );
    }

    /**
     * Performs circle-to-circle collision detection with safe coordinate/radius validation.
     * @param {{x: number, y: number, radius: number}} circleA
     * @param {{x: number, y: number, radius: number}} circleB
     * @returns {boolean}
     */
    function checkCircleCollision(circleA, circleB) {
        if (!isValidCircle(circleA) || !isValidCircle(circleB)) {
            return false;
        }

        const dx = circleA.x - circleB.x;
        const dy = circleA.y - circleB.y;
        const radiusSum = circleA.radius + circleB.radius;
        return dx * dx + dy * dy <= radiusSum * radiusSum;
    }

    /**
     * Performs circle-to-rectangle collision detection with safe validation.
     * @param {{x: number, y: number, radius: number}} circle
     * @param {{x: number, y: number, width: number, height: number}} rect
     * @returns {boolean}
     */
    function checkCircleRectCollision(circle, rect) {
        if (!isValidCircle(circle) || !isValidRect(rect)) {
            return false;
        }

        const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.width));
        const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.height));
        const dx = circle.x - closestX;
        const dy = circle.y - closestY;
        return dx * dx + dy * dy <= circle.radius * circle.radius;
    }

    /**
     * Checks proximity and collision between the player's active ring/interaction point
     * and critical overheating glass anodes using circle and rect collision checks.
     * Prevents repeated penalties for the same continuous collision and during EMP lock.
     */
    function checkAnodeCollisions() {
        anodeHazardState.nearCriticalAnode = null;

        if (
            !isGameplayActive() ||
            gameState.gameStatus === GAME_STATUS.LEVEL_COMPLETED ||
            isChallengeConcluded()
        ) {
            return;
        }

        const cfg = GAME_CONFIG.anodes;
        const activeRing = astrolabeModel.rings[astrolabeModel.selectedRingIndex];
        if (!activeRing || !Number.isFinite(activeRing.angle) || !Number.isFinite(activeRing.radius)) {
            return;
        }

        const notchWorldAngle = normalizeAngle(activeRing.angle + activeRing.pointerOffset);
        const notchX = astrolabeModel.centerX + Math.cos(notchWorldAngle) * activeRing.radius;
        const notchY = astrolabeModel.centerY + Math.sin(notchWorldAngle) * activeRing.radius;

        if (!Number.isFinite(notchX) || !Number.isFinite(notchY)) {
            return;
        }

        const notchCircle = { x: notchX, y: notchY, radius: 6 };
        const dragPos = inputState.isDragging ? inputState.pointerLogicalPos : null;
        const dragCircle = dragPos && Number.isFinite(dragPos.x) && Number.isFinite(dragPos.y)
            ? { x: dragPos.x, y: dragPos.y, radius: 5 }
            : null;

        let closestWarningDist = Infinity;
        let penaltyTriggeredThisFrame = false;

        for (let i = 0; i < anodeHazardState.anodes.length; i += 1) {
            const anode = anodeHazardState.anodes[i];
            if (!Number.isFinite(anode.x) || !Number.isFinite(anode.y)) {
                continue;
            }

            const hazardCircle = { x: anode.x, y: anode.y, radius: Math.max(8, cfg.hazardRadius - 6) };
            const hazardRect = { x: anode.x - 12, y: anode.y - 10, width: 24, height: 20 };
            const warningCircle = { x: anode.x, y: anode.y, radius: cfg.warningRadius };

            const isActiveRingAnode = anode.ringIndex === astrolabeModel.selectedRingIndex;
            const notchNear = isActiveRingAnode && checkCircleCollision(notchCircle, warningCircle);
            const dragNear = dragCircle && checkCircleCollision(dragCircle, warningCircle);

            if (
                (anode.status === ANODE_STATUS.CRITICAL ||
                    (anode.status === ANODE_STATUS.HEATING && anode.heatLevel >= 0.7)) &&
                (notchNear || dragNear)
            ) {
                const refX = notchNear ? notchX : dragCircle.x;
                const refY = notchNear ? notchY : dragCircle.y;
                const d = Math.hypot(refX - anode.x, refY - anode.y);
                if (Number.isFinite(d) && d < closestWarningDist) {
                    closestWarningDist = d;
                    anodeHazardState.nearCriticalAnode = anode;
                }
            }

            if (anode.status !== ANODE_STATUS.CRITICAL) {
                anodeHazardState.activeCollidingAnodeIds.delete(anode.id);
                continue;
            }

            const notchColliding =
                isActiveRingAnode &&
                (checkCircleCollision(notchCircle, hazardCircle) ||
                    checkCircleRectCollision(notchCircle, hazardRect));
            const dragColliding =
                dragCircle &&
                (checkCircleCollision(dragCircle, hazardCircle) ||
                    checkCircleRectCollision(dragCircle, hazardRect));
            const isColliding = notchColliding || dragColliding;

            if (!isColliding) {
                anodeHazardState.activeCollidingAnodeIds.delete(anode.id);
                continue;
            }

            if (
                !penaltyTriggeredThisFrame &&
                !areControlsLocked() &&
                anodeHazardState.invulnerabilityTimer <= 0 &&
                !anodeHazardState.activeCollidingAnodeIds.has(anode.id)
            ) {
                anodeHazardState.activeCollidingAnodeIds.add(anode.id);
                applyAnodePenalty(anode);
                penaltyTriggeredThisFrame = true;
            }
        }
    }

    /* ======================================================================
       CHALLENGE VALIDATION SYSTEM
       ====================================================================== */

    /**
     * Initializes or resets the challenge validation state for the current level.
     */
    function initializeChallengeValidation() {
        challengeValidationState.ringsAligned = false;
        challengeValidationState.triangulationValid = false;
        challengeValidationState.targetDetected = false;
        challengeValidationState.hazardSurvived = true;
        challengeValidationState.isValid = false;
        challengeValidationState.hasCompletedOnce = false;
        challengeValidationState.hasAwardedEfficiencyBonus = false;
        challengeValidationState.statusLabel = 'IN PROGRESS';
        challengeValidationState.failureReason = null;
    }

    /**
     * Handles one-time challenge validation success without advancing levels automatically.
     */
    function handleChallengeValidated() {
        if (challengeValidationState.hasCompletedOnce) {
            return;
        }

        challengeValidationState.hasCompletedOnce = true;
        challengeValidationState.isValid = true;
        challengeValidationState.statusLabel = 'CHALLENGE VALIDATED';
        resetInputState();
        for (let i = 0; i < astrolabeModel.rings.length; i += 1) {
            astrolabeModel.rings[i].isLocked = true;
        }

        let totalBonus = 0;
        if (!challengeValidationState.hasAwardedEfficiencyBonus) {
            challengeValidationState.hasAwardedEfficiencyBonus = true;
            const limit = timerState.limitSeconds > 0
                ? timerState.limitSeconds
                : GAME_CONFIG.initialTimerSeconds;
            const timeRatio = limit > 0 ? gameState.remainingTime / limit : 0;
            const bonus = Math.max(
                0,
                Math.min(
                    GAME_CONFIG.scoring.maxEfficiencyBonus,
                    Math.round(timeRatio * GAME_CONFIG.scoring.maxEfficiencyBonus)
                )
            );
            if (bonus > 0) {
                updateScore(bonus);
                totalBonus += bonus;
            }
        }

        totalBonus += awardCompletionTimeBonus();
        if (totalBonus > 0) {
            showHudFeedback(`+${totalBonus} TIME & EFFICIENCY BONUS`, GAME_CONFIG.colors.alignedGreen);
        }

        gameState.gameStatus = GAME_STATUS.VICTORY;
        gameState.isVictory = true;
        gameState.isPaused = false;
        gameState.isGameOver = false;

        const levelResult = completeLevel(gameState.currentLevel, gameState.score);
        const completedObj = missionState.objectives[0];
        const challengeTitle = completedObj ? completedObj.title : `Level ${gameState.currentLevel}`;
        const nextHint = levelResult && levelResult.unlockedNextLevel
            ? `Level ${levelResult.unlockedNextLevel} unlocked! Click NEXT LEVEL or RESTART LEVEL.`
            : `All ${GAME_CONFIG.totalLevels} levels completed! Click RESTART LEVEL or press R.`;

        syncHud();
        setStatusMessage(
            `VICTORY — ${challengeTitle} (Level ${gameState.currentLevel}) complete! Final Score: ${gameState.score}. ${nextHint}`
        );
    }

    /**
     * Validates all required puzzle and survival conditions:
     * 1) All altitude rings aligned, 2) Star triangulation converged,
     * 3) Target detected within tolerance, 4) Player survived hazards & timer.
     * Prevents false success and repeated completion events.
     * @returns {Object} Current challenge validation snapshot.
     */
    function validateChallenge() {
        if (challengeValidationState.hasCompletedOnce) {
            return { ...challengeValidationState };
        }

        if (gameState.isGameOver || gameState.lives <= 0 || gameState.remainingTime <= 0) {
            challengeValidationState.isValid = false;
            challengeValidationState.hazardSurvived = false;
            challengeValidationState.statusLabel = 'CHALLENGE FAILED';
            challengeValidationState.failureReason =
                gameState.lives <= 0
                    ? (thermalState.enabled && thermalState.status === THERMAL_STATUS.OVERHEATED
                        ? 'Chamber thermal overheat'
                        : 'Anode thermal depletion')
                    : 'Dawn timer expired';
            return { ...challengeValidationState };
        }

        if (!isGameplayActive()) {
            return { ...challengeValidationState };
        }

        const rings = astrolabeModel.rings;
        const rays = triangulationState.rays;
        const target = triangulationState.targetPoint;
        const centroid = triangulationState.convergenceCentroid;

        const ringsAligned =
            Array.isArray(rings) &&
            rings.length > 0 &&
            astrolabeModel.alignedCount === rings.length &&
            astrolabeModel.isPuzzleCompleted;

        const triangulationValid =
            Array.isArray(rays) &&
            rays.length > 0 &&
            triangulationState.isTriangulated &&
            triangulationState.establishedCount === rays.length &&
            triangulationState.intersections.length >= 2 &&
            Boolean(centroid && Number.isFinite(centroid.x) && Number.isFinite(centroid.y));

        const targetDetected =
            Boolean(missionState.targetDetected) &&
            missionState.completedCount === missionState.totalCount &&
            missionState.totalCount > 0 &&
            Boolean(
                missionState.detectedPosition &&
                target &&
                Number.isFinite(target.x) &&
                Number.isFinite(target.y) &&
                Number.isFinite(missionState.detectedPosition.x) &&
                Number.isFinite(missionState.detectedPosition.y) &&
                Math.hypot(
                    missionState.detectedPosition.x - target.x,
                    missionState.detectedPosition.y - target.y
                ) <= GAME_CONFIG.targetDetectionTolerancePx
            );

        const hazardSurvived =
            !gameState.isGameOver &&
            gameState.lives > 0 &&
            gameState.remainingTime > 0 &&
            !areControlsLocked() &&
            anodeHazardState.activeCollidingAnodeIds.size === 0;

        const apertureValid =
            !apertureState.enabled ||
            (apertureState.isActive && apertureState.isAligned && apertureState.isConfirmed);

        const thermalValid =
            !thermalState.enabled ||
            (thermalState.isStabilized && thermalState.isSafe && thermalState.isLockConfirmed);

        challengeValidationState.ringsAligned = ringsAligned;
        challengeValidationState.triangulationValid = triangulationValid;
        challengeValidationState.targetDetected = targetDetected;
        challengeValidationState.hazardSurvived = hazardSurvived;

        if (ringsAligned && triangulationValid && targetDetected && hazardSurvived && apertureValid && thermalValid) {
            handleChallengeValidated();
        } else {
            challengeValidationState.isValid = false;
            challengeValidationState.statusLabel = 'IN PROGRESS';
            challengeValidationState.failureReason = null;
        }

        return { ...challengeValidationState };
    }

    /* ======================================================================
       RING SELECTION & INPUT MANAGEMENT (KEYBOARD & MOUSE)
       ====================================================================== */

    /**
     * Selects an altitude ring by index (wrapping cyclically) and highlights it.
     * @param {number} index
     * @returns {number} Newly selected ring index.
     */
    function selectRing(index) {
        const rings = astrolabeModel.rings;
        if (rings.length === 0 || typeof index !== 'number' || !Number.isFinite(index)) {
            return astrolabeModel.selectedRingIndex;
        }

        const count = rings.length;
        const nextIndex = ((Math.trunc(index) % count) + count) % count;
        astrolabeModel.selectedRingIndex = nextIndex;

        for (let i = 0; i < count; i += 1) {
            rings[i].isSelected = i === nextIndex;
        }

        const activeRing = rings[nextIndex];
        setStatusMessage(
            `Ring ${nextIndex + 1}/${count} (${activeRing.label}) selected. Use Left/Right Arrows or drag ring to rotate.`
        );
        return nextIndex;
    }

    /**
     * Manually rotates only the currently selected altitude ring and normalizes its angle.
     * @param {number} deltaAngle Rotation delta in radians.
     * @returns {boolean} True when rotation was applied.
     */
    function rotateSelectedRing(deltaAngle) {
        if (typeof deltaAngle !== 'number' || !Number.isFinite(deltaAngle)) {
            return false;
        }

        if (
            !isGameplayActive() ||
            isChallengeConcluded() ||
            areControlsLocked()
        ) {
            return false;
        }

        const ring = astrolabeModel.rings[astrolabeModel.selectedRingIndex];
        if (!ring || ring.isLocked) {
            return false;
        }

        ring.manualControl = true;
        ring.angle = normalizeAngle(ring.angle + deltaAngle);
        checkAnodeCollisions();
        checkAllRingsAligned();
        checkTriangulation();
        updateApertureState();
        detectTarget();
        updateObjectives();
        validateChallenge();
        return true;
    }

    /**
     * Converts screen mouse coordinates to logical 1200 x 700 Canvas coordinates.
     * @param {MouseEvent} event
     * @returns {{x: number, y: number}|null}
     */
    function getLogicalMousePosition(event) {
        if (!dom.canvas || !event) {
            return null;
        }

        const rect = dom.canvas.getBoundingClientRect();
        if (!rect || rect.width <= 0 || rect.height <= 0) {
            return null;
        }

        const scaleX = GAME_CONFIG.logicalWidth / rect.width;
        const scaleY = GAME_CONFIG.logicalHeight / rect.height;

        return {
            x: (event.clientX - rect.left) * scaleX,
            y: (event.clientY - rect.top) * scaleY
        };
    }

    /**
     * Finds the altitude ring index under logical coordinates, or -1 if outside all rings.
     * @param {number} x
     * @param {number} y
     * @returns {number}
     */
    function findRingAtPosition(x, y) {
        const rings = astrolabeModel.rings;
        const dx = x - astrolabeModel.centerX;
        const dy = y - astrolabeModel.centerY;
        const distance = Math.hypot(dx, dy);

        let matchedIndex = -1;
        let smallestOffset = Infinity;

        for (let i = 0; i < rings.length; i += 1) {
            const ring = rings[i];
            const hitTolerance = Math.max(12, ring.thickness * 0.5 + 8);
            const offset = Math.abs(distance - ring.radius);

            if (offset <= hitTolerance && offset < smallestOffset) {
                smallestOffset = offset;
                matchedIndex = i;
            }
        }

        return matchedIndex;
    }

    /**
     * Returns true when keyboard focus is inside a text input or editable control.
     * @param {EventTarget|null} target
     * @returns {boolean}
     */
    function isEditableTarget(target) {
        if (!target || typeof target.tagName !== 'string') {
            return false;
        }

        const tag = target.tagName.toUpperCase();
        return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target.isContentEditable);
    }

    /**
     * Toggles pause/resume gameplay (starting from READY if not yet started).
     */
    function togglePauseState() {
        if (gameState.gameStatus === GAME_STATUS.READY) {
            startGame();
            return;
        }

        if (gameState.gameStatus === GAME_STATUS.PLAYING) {
            pauseGame();
            return;
        }

        if (gameState.gameStatus === GAME_STATUS.PAUSED) {
            resumeGame();
        }
    }

    /**
     * Handles keyboard press controls for ring selection, rotation, pause, and level reset.
     * @param {KeyboardEvent} event
     */
    function handleKeyDown(event) {
        if (!event || isEditableTarget(event.target)) {
            return;
        }

        if (event.ctrlKey || event.metaKey || event.altKey) {
            return;
        }

        const key = event.key;

        if (key === 'ArrowLeft') {
            event.preventDefault();
            if (!isGameplayActive() || isChallengeConcluded()) {
                if (!event.repeat && gameState.gameStatus === GAME_STATUS.READY) {
                    setStatusMessage('Session on standby. Press SPACE to start before rotating rings.');
                }
                return;
            }
            if (areControlsLocked()) {
                if (!event.repeat) {
                    setStatusMessage('SYSTEM LOCKED — EMP active. Ring rotation disabled.');
                }
                return;
            }
            inputState.keysPressed.left = true;
            return;
        }

        if (key === 'ArrowRight') {
            event.preventDefault();
            if (!isGameplayActive() || isChallengeConcluded()) {
                if (!event.repeat && gameState.gameStatus === GAME_STATUS.READY) {
                    setStatusMessage('Session on standby. Press SPACE to start before rotating rings.');
                }
                return;
            }
            if (areControlsLocked()) {
                if (!event.repeat) {
                    setStatusMessage('SYSTEM LOCKED — EMP active. Ring rotation disabled.');
                }
                return;
            }
            inputState.keysPressed.right = true;
            return;
        }

        if (key === 'ArrowUp') {
            event.preventDefault();
            if (!event.repeat) {
                if (!isGameplayActive() || isChallengeConcluded()) {
                    if (gameState.gameStatus === GAME_STATUS.READY) {
                        setStatusMessage('Session on standby. Press SPACE to start before calibrating rings.');
                    }
                    return;
                }
                if (areControlsLocked()) {
                    setStatusMessage('SYSTEM LOCKED — EMP active. Ring selection disabled.');
                } else {
                    selectRing(astrolabeModel.selectedRingIndex + 1);
                }
            }
            return;
        }

        if (key === 'ArrowDown') {
            event.preventDefault();
            if (!event.repeat) {
                if (!isGameplayActive() || isChallengeConcluded()) {
                    if (gameState.gameStatus === GAME_STATUS.READY) {
                        setStatusMessage('Session on standby. Press SPACE to start before calibrating rings.');
                    }
                    return;
                }
                if (areControlsLocked()) {
                    setStatusMessage('SYSTEM LOCKED — EMP active. Ring selection disabled.');
                } else {
                    selectRing(astrolabeModel.selectedRingIndex - 1);
                }
            }
            return;
        }

        if (key === ' ' || event.code === 'Space') {
            event.preventDefault();
            if (!event.repeat) {
                togglePauseState();
            }
            return;
        }

        if (key === 'r' || key === 'R') {
            if (!event.repeat) {
                resetCurrentLevel();
            }
            return;
        }

        if ((key === 'c' || key === 'C') && thermalState.enabled) {
            event.preventDefault();
            if (!event.repeat) {
                ventCoolant();
            }
            return;
        }

        if ((key === 'e' || key === 'E' || key === 'Enter')) {
            if (thermalState.enabled) {
                event.preventDefault();
                if (!event.repeat) {
                    confirmThermalOpticalLock();
                }
            } else if (apertureState.enabled) {
                event.preventDefault();
                if (!event.repeat) {
                    confirmApertureLock();
                }
            }
        }
    }

    /**
     * Handles keyboard release events to stop continuous arrow rotation cleanly.
     * @param {KeyboardEvent} event
     */
    function handleKeyUp(event) {
        if (!event) {
            return;
        }

        if (event.key === 'ArrowLeft') {
            inputState.keysPressed.left = false;
        } else if (event.key === 'ArrowRight') {
            inputState.keysPressed.right = false;
        }
    }

    /**
     * Checks whether a logical coordinate falls within a rectangle bounds object.
     * @param {number} x
     * @param {number} y
     * @param {{x: number, y: number, width: number, height: number}|null} rect
     * @returns {boolean}
     */
    function isPointInRect(x, y, rect) {
        return Boolean(
            rect &&
            Number.isFinite(x) &&
            Number.isFinite(y) &&
            x >= rect.x &&
            x <= rect.x + rect.width &&
            y >= rect.y &&
            y <= rect.y + rect.height
        );
    }

    /**
     * Handles mouse down on the canvas to trigger end-screen restart or select/drag a ring.
     * @param {MouseEvent} event
     */
    function handleMouseDown(event) {
        if (!event || event.button !== 0) {
            return;
        }

        const pos = getLogicalMousePosition(event);
        if (!pos) {
            return;
        }

        if (
            gameState.isVictory ||
            gameState.isGameOver ||
            gameState.gameStatus === GAME_STATUS.VICTORY ||
            gameState.gameStatus === GAME_STATUS.GAME_OVER
        ) {
            if (isPointInRect(pos.x, pos.y, endScreenState.nextLevelButtonRect)) {
                advanceToNextLevel();
                return;
            }
            if (isPointInRect(pos.x, pos.y, endScreenState.restartButtonRect)) {
                resetCurrentLevel();
                return;
            }
        }

        if (isGameplayActive() && apertureState.enabled && !apertureState.isConfirmed) {
            const clickedConfirmBtn = isPointInRect(pos.x, pos.y, apertureState.confirmButtonRect);
            const clickedApertureReticle =
                apertureState.isAligned &&
                Number.isFinite(apertureState.x) &&
                Number.isFinite(apertureState.y) &&
                Math.hypot(pos.x - apertureState.x, pos.y - apertureState.y) <= apertureState.radius + 10;

            if (clickedConfirmBtn || clickedApertureReticle) {
                confirmApertureLock();
                return;
            }
        }

        if (isGameplayActive() && thermalState.enabled && !isChallengeConcluded()) {
            if (isPointInRect(pos.x, pos.y, thermalState.ventButtonRect)) {
                ventCoolant();
                return;
            }
            if (isPointInRect(pos.x, pos.y, thermalState.confirmButtonRect)) {
                confirmThermalOpticalLock();
                return;
            }
        }

        const hitRingIndex = findRingAtPosition(pos.x, pos.y);
        if (hitRingIndex === -1) {
            return;
        }

        if (!isGameplayActive() || isChallengeConcluded()) {
            if (gameState.gameStatus === GAME_STATUS.READY) {
                setStatusMessage('Session on standby. Press SPACE to start before calibrating rings.');
            }
            return;
        }

        if (areControlsLocked()) {
            setStatusMessage('SYSTEM LOCKED — EMP active. Ring controls temporarily disabled.');
            return;
        }

        selectRing(hitRingIndex);

        inputState.isDragging = true;
        inputState.dragRingIndex = hitRingIndex;
        inputState.pointerLogicalPos = { x: pos.x, y: pos.y };
        inputState.lastDragAngle = Math.atan2(
            pos.y - astrolabeModel.centerY,
            pos.x - astrolabeModel.centerX
        );

        if (dom.canvas) {
            dom.canvas.style.cursor = 'grabbing';
        }
    }

    /**
     * Handles mouse move for responsive hover cursors and click-and-drag ring rotation.
     * @param {MouseEvent} event
     */
    function handleMouseMove(event) {
        if (!event || !dom.canvas) {
            return;
        }

        const pos = getLogicalMousePosition(event);
        if (!pos) {
            return;
        }

        if (!inputState.isDragging) {
            if (
                (gameState.isVictory ||
                    gameState.isGameOver ||
                    gameState.gameStatus === GAME_STATUS.VICTORY ||
                    gameState.gameStatus === GAME_STATUS.GAME_OVER) &&
                (endScreenState.restartButtonRect || endScreenState.nextLevelButtonRect)
            ) {
                const restartHovered = isPointInRect(pos.x, pos.y, endScreenState.restartButtonRect);
                const nextHovered = isPointInRect(pos.x, pos.y, endScreenState.nextLevelButtonRect);
                endScreenState.isRestartHovered = restartHovered;
                endScreenState.isNextLevelHovered = nextHovered;
                if (event.target === dom.canvas) {
                    dom.canvas.style.cursor = restartHovered || nextHovered ? 'pointer' : 'default';
                }
                return;
            }

            endScreenState.isRestartHovered = false;
            endScreenState.isNextLevelHovered = false;
            if (isGameplayActive() && apertureState.enabled && !apertureState.isConfirmed) {
                const overConfirmBtn = isPointInRect(pos.x, pos.y, apertureState.confirmButtonRect);
                const overReticle =
                    apertureState.isAligned &&
                    Number.isFinite(apertureState.x) &&
                    Number.isFinite(apertureState.y) &&
                    Math.hypot(pos.x - apertureState.x, pos.y - apertureState.y) <= apertureState.radius + 10;
                apertureState.isConfirmHovered = overConfirmBtn;
                if (event.target === dom.canvas && (overConfirmBtn || overReticle)) {
                    dom.canvas.style.cursor = 'pointer';
                    return;
                }
            } else {
                apertureState.isConfirmHovered = false;
            }

            if (isGameplayActive() && thermalState.enabled && !isChallengeConcluded()) {
                const overVent = isPointInRect(pos.x, pos.y, thermalState.ventButtonRect);
                const overThermalConfirm = isPointInRect(pos.x, pos.y, thermalState.confirmButtonRect);
                thermalState.isVentHovered = overVent;
                thermalState.isConfirmHovered = overThermalConfirm;
                if (event.target === dom.canvas && (overVent || overThermalConfirm)) {
                    dom.canvas.style.cursor = 'pointer';
                    return;
                }
            } else {
                thermalState.isVentHovered = false;
                thermalState.isConfirmHovered = false;
            }

            if (event.target === dom.canvas) {
                if (isGameplayActive() && !isChallengeConcluded() && !areControlsLocked()) {
                    const hoverIndex = findRingAtPosition(pos.x, pos.y);
                    dom.canvas.style.cursor = hoverIndex !== -1 ? 'pointer' : 'default';
                } else {
                    dom.canvas.style.cursor = 'default';
                }
            }
            return;
        }

        if (!isGameplayActive() || isChallengeConcluded() || areControlsLocked()) {
            handleMouseUp();
            return;
        }

        const currentPointerAngle = Math.atan2(
            pos.y - astrolabeModel.centerY,
            pos.x - astrolabeModel.centerX
        );

        let deltaAngle = currentPointerAngle - inputState.lastDragAngle;
        if (deltaAngle > Math.PI) {
            deltaAngle -= TWO_PI;
        } else if (deltaAngle < -Math.PI) {
            deltaAngle += TWO_PI;
        }

        inputState.pointerLogicalPos = { x: pos.x, y: pos.y };
        rotateSelectedRing(deltaAngle);
        inputState.lastDragAngle = currentPointerAngle;
    }

    /**
     * Ends active mouse click-and-drag rotation cleanly.
     */
    function handleMouseUp() {
        inputState.pointerLogicalPos = null;
        if (!inputState.isDragging) {
            return;
        }

        inputState.isDragging = false;
        inputState.dragRingIndex = -1;

        if (dom.canvas) {
            dom.canvas.style.cursor = 'default';
        }
    }

    /**
     * Attaches UI button, keyboard, mouse, and browser resize event listeners once.
     */
    function bindEvents() {
        if (renderState.eventsBound) {
            return;
        }

        if (dom.btnStandby) {
            dom.btnStandby.addEventListener('click', (event) => {
                if (event && event.detail > 0) {
                    dom.btnStandby.blur();
                }
                const stateSnapshot = getCurrentGameState();
                const activeRing = astrolabeModel.rings[astrolabeModel.selectedRingIndex];
                setStatusMessage(
                    `Readiness confirmed: Level ${stateSnapshot.currentLevel}/${GAME_CONFIG.totalLevels}, Score ${stateSnapshot.score}, Lives ${stateSnapshot.lives}/${GAME_CONFIG.maxLives}, Ring ${astrolabeModel.selectedRingIndex + 1}/${astrolabeModel.rings.length} (${activeRing ? activeRing.label : 'N/A'}), Status ${stateSnapshot.gameStatus}.`
                );
            });
        }

        if (dom.btnGrid) {
            dom.btnGrid.addEventListener('click', (event) => {
                if (event && event.detail > 0) {
                    dom.btnGrid.blur();
                }
                renderState.showGrid = !renderState.showGrid;
                invalidateEnvironmentCache();
                const gridState = renderState.showGrid ? 'enabled' : 'hidden';
                setStatusMessage(`Laboratory coordinate grid ${gridState}.`);
            });
        }

        if (dom.canvas) {
            dom.canvas.addEventListener('mousedown', handleMouseDown);
        }

        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('keyup', handleKeyUp);
        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
        window.addEventListener('blur', resetInputState);

        window.addEventListener('resize', () => {
            resizeCanvasDisplay();
            render();
        });

        renderState.eventsBound = true;
    }

    /* ======================================================================
       VACUUM LABORATORY ENVIRONMENT RENDERING
       ====================================================================== */

    /**
     * Computes responsive geometric metrics from the logical canvas dimensions.
     * @param {number} width
     * @param {number} height
     * @returns {Object}
     */
    function getEnvironmentMetrics(width, height) {
        const minDim = Math.min(width, height);
        const margin = Math.round(minDim * 0.031);
        const chamberRadius = Math.round(minDim * 0.36);

        return {
            width,
            height,
            centerX: width * 0.5,
            centerY: height * 0.5,
            margin,
            chamberRadius,
            sideBayWidth: Math.round(width * 0.092),
            sideBayTop: Math.round(height * 0.225),
            sideBayBottom: Math.round(height * 0.775)
        };
    }

    /**
     * Marks the static offscreen environment cache dirty so it rebuilds on next render.
     */
    function invalidateEnvironmentCache() {
        renderState.envCacheDirty = true;
    }

    /**
     * Clears the entire logical canvas surface before drawing the next frame.
     */
    function clearCanvas() {
        if (!dom.ctx) {
            return;
        }

        dom.ctx.clearRect(0, 0, GAME_CONFIG.logicalWidth, GAME_CONFIG.logicalHeight);
    }

    /**
     * Draws the deep-space vacuum-laboratory backdrop and subtle ambient depth gradients.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} width
     * @param {number} height
     */
    function drawBackground(ctx, width, height) {
        const centerX = width * 0.5;
        const centerY = height * 0.5;

        ctx.save();

        const chamberGradient = ctx.createRadialGradient(
            centerX,
            centerY,
            40,
            centerX,
            centerY,
            width * 0.68
        );
        chamberGradient.addColorStop(0, GAME_CONFIG.colors.chamberNavy);
        chamberGradient.addColorStop(0.46, GAME_CONFIG.colors.deepNavy);
        chamberGradient.addColorStop(0.82, GAME_CONFIG.colors.deepSpace);
        chamberGradient.addColorStop(1, GAME_CONFIG.colors.voidBlack);

        ctx.fillStyle = chamberGradient;
        ctx.fillRect(0, 0, width, height);

        const cyanGlow = ctx.createRadialGradient(
            width * 0.16,
            height * 0.18,
            10,
            width * 0.16,
            height * 0.18,
            width * 0.3
        );
        cyanGlow.addColorStop(0, 'rgba(56, 232, 255, 0.055)');
        cyanGlow.addColorStop(1, 'rgba(56, 232, 255, 0)');
        ctx.fillStyle = cyanGlow;
        ctx.fillRect(0, 0, width, height);

        const tungstenAmbient = ctx.createRadialGradient(
            width * 0.84,
            height * 0.82,
            10,
            width * 0.84,
            height * 0.82,
            width * 0.3
        );
        tungstenAmbient.addColorStop(0, 'rgba(255, 190, 77, 0.045)');
        tungstenAmbient.addColorStop(1, 'rgba(255, 190, 77, 0)');
        ctx.fillStyle = tungstenAmbient;
        ctx.fillRect(0, 0, width, height);

        ctx.restore();
    }

    /**
     * Draws scientific coordinate grid lines and dashed optical center axes.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} width
     * @param {number} height
     */
    function drawGrid(ctx, width, height) {
        if (!renderState.showGrid) {
            return;
        }

        const minor = GAME_CONFIG.minorGridStep;
        const major = GAME_CONFIG.majorGridStep;
        const centerX = width * 0.5;
        const centerY = height * 0.5;

        ctx.save();

        ctx.strokeStyle = GAME_CONFIG.colors.minorGridLine;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = minor; x < width; x += minor) {
            ctx.moveTo(x, 0);
            ctx.lineTo(x, height);
        }
        for (let y = minor; y < height; y += minor) {
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
        }
        ctx.stroke();

        ctx.strokeStyle = GAME_CONFIG.colors.majorGridLine;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = major; x < width; x += major) {
            ctx.moveTo(x, 0);
            ctx.lineTo(x, height);
        }
        for (let y = major; y < height; y += major) {
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
        }
        ctx.stroke();

        ctx.strokeStyle = GAME_CONFIG.colors.axisLine;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.moveTo(centerX, 28);
        ctx.lineTo(centerX, height - 28);
        ctx.moveTo(28, centerY);
        ctx.lineTo(width - 28, centerY);
        ctx.stroke();

        ctx.restore();
    }

    /**
     * Draws futuristic laboratory structural panels, side instrument bays, and conduits.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} width
     * @param {number} height
     */
    function drawLaboratoryPanels(ctx, width, height) {
        const m = getEnvironmentMetrics(width, height);
        const bayHeight = m.sideBayBottom - m.sideBayTop;
        const leftBayX = m.margin + 14;
        const rightBayX = width - m.margin - 14 - m.sideBayWidth;

        ctx.save();

        // Subtle outer laboratory bulkhead border
        ctx.strokeStyle = 'rgba(56, 232, 255, 0.14)';
        ctx.lineWidth = 1;
        ctx.strokeRect(m.margin, m.margin, width - m.margin * 2, height - m.margin * 2);

        // Structural diagonal corner gussets
        const gusset = 44;
        const cornerLines = [
            [m.margin + gusset, m.margin, m.margin, m.margin + gusset],
            [width - m.margin - gusset, m.margin, width - m.margin, m.margin + gusset],
            [m.margin + gusset, height - m.margin, m.margin, height - m.margin - gusset],
            [width - m.margin - gusset, height - m.margin, width - m.margin, height - m.margin - gusset]
        ];
        ctx.strokeStyle = 'rgba(56, 232, 255, 0.12)';
        ctx.lineWidth = 1;
        for (const [x1, y1, x2, y2] of cornerLines) {
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
        }

        // Left & right recessed vacuum instrument bays
        const bays = [
            { x: leftBayX, isLeft: true },
            { x: rightBayX, isLeft: false }
        ];

        for (const bay of bays) {
            const bayGrad = ctx.createLinearGradient(bay.x, m.sideBayTop, bay.x + m.sideBayWidth, m.sideBayBottom);
            bayGrad.addColorStop(0, 'rgba(8, 18, 36, 0.84)');
            bayGrad.addColorStop(1, 'rgba(3, 8, 18, 0.92)');

            ctx.fillStyle = bayGrad;
            ctx.fillRect(bay.x, m.sideBayTop, m.sideBayWidth, bayHeight);

            ctx.strokeStyle = GAME_CONFIG.colors.panelBevel;
            ctx.lineWidth = 1;
            ctx.strokeRect(bay.x, m.sideBayTop, m.sideBayWidth, bayHeight);

            // Inner division seam and tungsten accent bar
            const barX = bay.isLeft ? bay.x + m.sideBayWidth - 5 : bay.x + 2;
            ctx.fillStyle = 'rgba(255, 190, 77, 0.25)';
            ctx.fillRect(barX, m.sideBayTop + 18, 3, bayHeight - 36);

            // Horizontal vacuum-tube conduit traces connecting bays toward outer chamber rim
            const conduitStartX = bay.isLeft ? bay.x + m.sideBayWidth : bay.x;
            const conduitEndX = bay.isLeft
                ? m.centerX - m.chamberRadius - 12
                : m.centerX + m.chamberRadius + 12;

            ctx.strokeStyle = 'rgba(56, 232, 255, 0.18)';
            ctx.lineWidth = 1.5;
            for (const offsetY of [-44, 0, 44]) {
                const cy = m.centerY + offsetY;
                ctx.beginPath();
                ctx.moveTo(conduitStartX, cy);
                ctx.lineTo(conduitEndX, cy);
                ctx.stroke();
            }

            // Corner rivet dots on bay frame
            ctx.fillStyle = 'rgba(137, 164, 194, 0.35)';
            for (const rx of [bay.x + 7, bay.x + m.sideBayWidth - 7]) {
                for (const ry of [m.sideBayTop + 7, m.sideBayBottom - 7]) {
                    ctx.beginPath();
                    ctx.arc(rx, ry, 1.5, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }

        // Top & bottom subtle telemetry console backing strips (left/right edges)
        ctx.fillStyle = 'rgba(5, 12, 24, 0.62)';
        ctx.fillRect(m.margin + 8, m.margin + 8, 224, 122);
        ctx.strokeStyle = 'rgba(56, 232, 255, 0.14)';
        ctx.strokeRect(m.margin + 8, m.margin + 8, 224, 122);

        ctx.fillRect(width - m.margin - 216, m.margin + 8, 208, 78);
        ctx.strokeRect(width - m.margin - 216, m.margin + 8, 208, 78);

        ctx.restore();
    }

    /**
     * Draws corner calibration brackets and X/Y coordinate ruler markings.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} width
     * @param {number} height
     */
    function drawCoordinateMarkings(ctx, width, height) {
        const m = getEnvironmentMetrics(width, height);
        const bracketArm = 26;

        ctx.save();

        const corners = [
            [m.margin, m.margin, 1, 1, GAME_CONFIG.colors.cyanSoft],
            [width - m.margin, m.margin, -1, 1, GAME_CONFIG.colors.tungstenDim],
            [m.margin, height - m.margin, 1, -1, GAME_CONFIG.colors.tungstenDim],
            [width - m.margin, height - m.margin, -1, -1, GAME_CONFIG.colors.cyanSoft]
        ];

        ctx.lineWidth = 2;
        for (const [cx, cy, dx, dy, color] of corners) {
            ctx.strokeStyle = color;
            ctx.beginPath();
            ctx.moveTo(cx + bracketArm * dx, cy);
            ctx.lineTo(cx, cy);
            ctx.lineTo(cx, cy + bracketArm * dy);
            ctx.stroke();
        }

        ctx.font = '600 10px "Cascadia Code", "Consolas", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = GAME_CONFIG.colors.textLabel;
        ctx.strokeStyle = 'rgba(56, 232, 255, 0.24)';
        ctx.lineWidth = 1;

        for (let x = GAME_CONFIG.majorGridStep; x < width - 60; x += GAME_CONFIG.majorGridStep) {
            ctx.beginPath();
            ctx.moveTo(x, m.margin);
            ctx.lineTo(x, m.margin + 7);
            ctx.moveTo(x, height - m.margin);
            ctx.lineTo(x, height - m.margin - 7);
            ctx.stroke();

            ctx.fillText(String(x).padStart(4, '0'), x, height - m.margin - 11);
        }

        ctx.textAlign = 'left';
        for (let y = GAME_CONFIG.majorGridStep; y < height - 40; y += GAME_CONFIG.majorGridStep) {
            ctx.beginPath();
            ctx.moveTo(m.margin, y);
            ctx.lineTo(m.margin + 7, y);
            ctx.moveTo(width - m.margin, y);
            ctx.lineTo(width - m.margin - 7, y);
            ctx.stroke();

            ctx.fillText(String(y).padStart(3, '0'), m.margin + 11, y + 3);
        }

        ctx.restore();
    }

    /**
     * Draws vertical instrument scales and bottom optical calibration reference bars.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} width
     * @param {number} height
     */
    function drawMeasurementScales(ctx, width, height) {
        const m = getEnvironmentMetrics(width, height);
        const leftBayX = m.margin + 14;
        const rightBayX = width - m.margin - 14 - m.sideBayWidth;

        ctx.save();
        ctx.strokeStyle = 'rgba(56, 232, 255, 0.28)';
        ctx.lineWidth = 1;

        // Left & right bay graduated scale ticks
        const scaleStartY = m.sideBayTop + 54;
        const scaleEndY = m.sideBayBottom - 54;
        const tickCount = 14;
        const stepY = (scaleEndY - scaleStartY) / tickCount;

        for (let i = 0; i <= tickCount; i += 1) {
            const y = scaleStartY + i * stepY;
            const isMajor = i % 2 === 0;
            const tickLen = isMajor ? 16 : 9;

            ctx.strokeStyle = isMajor ? 'rgba(56, 232, 255, 0.38)' : 'rgba(137, 164, 194, 0.24)';

            // Left bay ticks
            ctx.beginPath();
            ctx.moveTo(leftBayX + 14, y);
            ctx.lineTo(leftBayX + 14 + tickLen, y);
            ctx.stroke();

            // Right bay ticks
            ctx.beginPath();
            ctx.moveTo(rightBayX + m.sideBayWidth - 14, y);
            ctx.lineTo(rightBayX + m.sideBayWidth - 14 - tickLen, y);
            ctx.stroke();
        }

        // Bottom central calibration ruler bar
        const rulerHalfWidth = Math.round(m.chamberRadius * 0.72);
        const rulerY = height - m.margin - 26;
        ctx.strokeStyle = 'rgba(255, 190, 77, 0.28)';
        ctx.beginPath();
        ctx.moveTo(m.centerX - rulerHalfWidth, rulerY);
        ctx.lineTo(m.centerX + rulerHalfWidth, rulerY);
        for (let offset = -rulerHalfWidth; offset <= rulerHalfWidth; offset += 24) {
            const tickH = offset === 0 ? 8 : 4;
            ctx.moveTo(m.centerX + offset, rulerY - tickH);
            ctx.lineTo(m.centerX + offset, rulerY + 2);
        }
        ctx.stroke();

        ctx.restore();
    }

    /**
     * Draws small decorative technical labels around the laboratory perimeter.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} width
     * @param {number} height
     */
    function drawTechnicalLabels(ctx, width, height) {
        const m = getEnvironmentMetrics(width, height);
        const leftBayX = m.margin + 14;
        const rightBayX = width - m.margin - 14 - m.sideBayWidth;

        ctx.save();
        ctx.font = '600 10px "Cascadia Code", "Consolas", monospace';
        ctx.fillStyle = GAME_CONFIG.colors.textLabel;

        // Left bay labels
        ctx.textAlign = 'left';
        ctx.fillText('BUS-A // HV', leftBayX + 12, m.sideBayTop + 26);
        ctx.fillText('TORR SCALE', leftBayX + 12, m.sideBayBottom - 16);

        // Right bay labels
        ctx.textAlign = 'right';
        ctx.fillText('OPT-REF // 01', rightBayX + m.sideBayWidth - 12, m.sideBayTop + 26);
        ctx.fillText('DRIFT CAL', rightBayX + m.sideBayWidth - 12, m.sideBayBottom - 16);

        // Bottom-left chamber vacuum specification
        ctx.textAlign = 'left';
        ctx.fillText('VACUUM: 1.4E-7 TORR // THERMAL: 293.1K', m.margin + 18, height - m.margin - 14);

        // Top & bottom optical chamber labels
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(56, 232, 255, 0.45)';
        ctx.fillText('OPTICAL-AXIS 00.0°', m.centerX, m.margin + 22);

        ctx.fillStyle = GAME_CONFIG.colors.textLabel;
        ctx.fillText('OPTICAL CHAMBER 01 // FOCAL APERTURE', m.centerX, m.centerY + m.chamberRadius + 24);

        ctx.restore();
    }

    /**
     * Draws the centered optical chamber structure and uncluttered concentric reference circles.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} width
     * @param {number} height
     */
    function drawOpticalChamber(ctx, width, height) {
        const m = getEnvironmentMetrics(width, height);
        const { centerX, centerY, chamberRadius } = m;

        ctx.save();

        // Recessed optical aperture backing gradient
        const chamberWell = ctx.createRadialGradient(
            centerX,
            centerY,
            chamberRadius * 0.15,
            centerX,
            centerY,
            chamberRadius
        );
        chamberWell.addColorStop(0, 'rgba(13, 30, 56, 0.72)');
        chamberWell.addColorStop(0.68, 'rgba(6, 15, 30, 0.88)');
        chamberWell.addColorStop(1, 'rgba(2, 6, 14, 0.96)');

        ctx.fillStyle = chamberWell;
        ctx.beginPath();
        ctx.arc(centerX, centerY, chamberRadius, 0, Math.PI * 2);
        ctx.fill();

        // Outer structural flange & rim
        ctx.strokeStyle = 'rgba(56, 232, 255, 0.28)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(centerX, centerY, chamberRadius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 190, 77, 0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(centerX, centerY, chamberRadius + 8, 0, Math.PI * 2);
        ctx.stroke();

        // Static perimeter azimuth ticks (every 5 degrees)
        for (let deg = 0; deg < 360; deg += 5) {
            const rad = (deg * Math.PI) / 180;
            const isMajor = deg % 30 === 0;
            const isCardinal = deg % 90 === 0;
            const innerR = chamberRadius - (isCardinal ? 16 : isMajor ? 11 : 6);
            const outerR = chamberRadius - 1;

            ctx.strokeStyle = isCardinal
                ? GAME_CONFIG.colors.tungstenGold
                : isMajor
                    ? 'rgba(56, 232, 255, 0.55)'
                    : 'rgba(56, 232, 255, 0.2)';
            ctx.lineWidth = isCardinal ? 2 : 1;

            ctx.beginPath();
            ctx.moveTo(centerX + Math.cos(rad) * innerR, centerY + Math.sin(rad) * innerR);
            ctx.lineTo(centerX + Math.cos(rad) * outerR, centerY + Math.sin(rad) * outerR);
            ctx.stroke();
        }

        // Cardinal mounting clamps around chamber flange
        for (let i = 0; i < 4; i += 1) {
            const angle = (i * Math.PI) / 2;
            const cx = centerX + Math.cos(angle) * (chamberRadius + 4);
            const cy = centerY + Math.sin(angle) * (chamberRadius + 4);

            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(angle);
            ctx.fillStyle = '#0b182e';
            ctx.strokeStyle = 'rgba(56, 232, 255, 0.42)';
            ctx.lineWidth = 1.5;
            ctx.fillRect(-7, -10, 14, 20);
            ctx.strokeRect(-7, -10, 14, 20);
            ctx.restore();
        }

        // Subtle static concentric reference circles (leaving interior open for future astrolabe)
        ctx.strokeStyle = 'rgba(56, 232, 255, 0.24)';
        ctx.lineWidth = 1.25;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.arc(centerX, centerY, Math.round(chamberRadius * 0.78), 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = 'rgba(255, 190, 77, 0.26)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(centerX, centerY, Math.round(chamberRadius * 0.55), 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(237, 246, 255, 0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(centerX, centerY, Math.round(chamberRadius * 0.26), 0, Math.PI * 2);
        ctx.stroke();

        ctx.restore();
    }

    /**
     * Builds or refreshes the cached offscreen canvas containing all static laboratory layers.
     * @returns {HTMLCanvasElement|null}
     */
    function getStaticEnvironmentCanvas() {
        const width = GAME_CONFIG.logicalWidth;
        const height = GAME_CONFIG.logicalHeight;

        if (
            !renderState.envCacheDirty &&
            renderState.envCacheCanvas &&
            renderState.envCacheGridState === renderState.showGrid
        ) {
            return renderState.envCacheCanvas;
        }

        if (typeof document.createElement !== 'function') {
            return null;
        }

        if (!renderState.envCacheCanvas) {
            const offscreen = document.createElement('canvas');
            if (!offscreen || typeof offscreen.getContext !== 'function') {
                return null;
            }
            offscreen.width = width;
            offscreen.height = height;
            renderState.envCacheCanvas = offscreen;
        }

        const offCtx = renderState.envCacheCanvas.getContext('2d');
        if (!offCtx) {
            return null;
        }

        offCtx.clearRect(0, 0, width, height);
        drawBackground(offCtx, width, height);
        drawGrid(offCtx, width, height);
        drawLaboratoryPanels(offCtx, width, height);
        drawCoordinateMarkings(offCtx, width, height);
        drawMeasurementScales(offCtx, width, height);
        drawTechnicalLabels(offCtx, width, height);
        drawOpticalChamber(offCtx, width, height);

        renderState.envCacheDirty = false;
        renderState.envCacheGridState = renderState.showGrid;
        return renderState.envCacheCanvas;
    }

    /**
     * Draws dynamic ambient chamber illumination and the central tungsten-gold light source.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} width
     * @param {number} height
     * @param {number} glowIntensity Normalized pulse factor in [0, 1].
     */
    function drawChamberLighting(ctx, width, height, glowIntensity) {
        const m = getEnvironmentMetrics(width, height);
        const { centerX, centerY, chamberRadius } = m;

        ctx.save();

        // Gentle warm tungsten-gold ambient glow across the focal chamber
        const ambientGlow = ctx.createRadialGradient(
            centerX,
            centerY,
            8,
            centerX,
            centerY,
            chamberRadius * 0.92
        );
        ambientGlow.addColorStop(0, `rgba(255, 210, 120, ${0.14 + glowIntensity * 0.06})`);
        ambientGlow.addColorStop(0.32, `rgba(255, 190, 77, ${0.06 + glowIntensity * 0.03})`);
        ambientGlow.addColorStop(0.7, 'rgba(56, 232, 255, 0.035)');
        ambientGlow.addColorStop(1, 'rgba(2, 5, 11, 0)');

        ctx.fillStyle = ambientGlow;
        ctx.beginPath();
        ctx.arc(centerX, centerY, chamberRadius * 0.92, 0, Math.PI * 2);
        ctx.fill();

        // Central filament light source halo & core
        ctx.strokeStyle = `rgba(255, 190, 77, ${0.42 + glowIntensity * 0.25})`;
        ctx.lineWidth = 1.75;
        ctx.shadowColor = GAME_CONFIG.colors.tungstenGold;
        ctx.shadowBlur = 10 + glowIntensity * 6;
        ctx.beginPath();
        ctx.arc(centerX, centerY, 18, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = GAME_CONFIG.colors.tungstenCore;
        ctx.shadowBlur = 16 + glowIntensity * 8;
        ctx.beginPath();
        ctx.arc(centerX, centerY, 6.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    /**
     * Draws glowing status indicator LEDs on the side laboratory bays.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} width
     * @param {number} height
     * @param {number} glowIntensity Normalized pulse factor in [0, 1].
     */
    function drawLaboratoryIndicators(ctx, width, height, glowIntensity) {
        const m = getEnvironmentMetrics(width, height);
        const leftBayX = m.margin + 14;
        const rightBayX = width - m.margin - 14 - m.sideBayWidth;

        const indicators = [
            { x: leftBayX + 20, y: m.sideBayTop + 40, color: GAME_CONFIG.colors.cyan, alpha: 0.65 + glowIntensity * 0.3 },
            { x: leftBayX + 34, y: m.sideBayTop + 40, color: GAME_CONFIG.colors.tungstenGold, alpha: 0.7 + (1 - glowIntensity) * 0.25 },
            { x: leftBayX + 48, y: m.sideBayTop + 40, color: GAME_CONFIG.colors.cyan, alpha: 0.45 },
            { x: rightBayX + m.sideBayWidth - 20, y: m.sideBayTop + 40, color: GAME_CONFIG.colors.tungstenGold, alpha: 0.7 + glowIntensity * 0.25 },
            { x: rightBayX + m.sideBayWidth - 34, y: m.sideBayTop + 40, color: GAME_CONFIG.colors.cyan, alpha: 0.65 + (1 - glowIntensity) * 0.3 },
            { x: rightBayX + m.sideBayWidth - 48, y: m.sideBayTop + 40, color: GAME_CONFIG.colors.cyan, alpha: 0.45 }
        ];

        ctx.save();
        for (const led of indicators) {
            ctx.globalAlpha = led.alpha;
            ctx.fillStyle = led.color;
            ctx.shadowColor = led.color;
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.arc(led.x, led.y, 3, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    /* ======================================================================
       TUNGSTEN-GLOW ASTROLABE RENDERING
       ====================================================================== */

    /**
     * Draws subtle tungsten-gold and cyan light emission around the astrolabe instrument.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} centerX
     * @param {number} centerY
     * @param {number} outerRadius
     * @param {number} glowIntensity Normalized pulse factor in [0, 1].
     */
    function drawAstrolabeGlow(ctx, centerX, centerY, outerRadius, glowIntensity) {
        ctx.save();

        const glowRadius = outerRadius * 1.12;
        const emission = ctx.createRadialGradient(
            centerX,
            centerY,
            outerRadius * 0.08,
            centerX,
            centerY,
            glowRadius
        );
        emission.addColorStop(0, `rgba(255, 224, 148, ${0.18 + glowIntensity * 0.08})`);
        emission.addColorStop(0.35, `rgba(255, 190, 77, ${0.1 + glowIntensity * 0.04})`);
        emission.addColorStop(0.72, 'rgba(56, 232, 255, 0.045)');
        emission.addColorStop(1, 'rgba(2, 5, 11, 0)');

        ctx.fillStyle = emission;
        ctx.beginPath();
        ctx.arc(centerX, centerY, glowRadius, 0, Math.PI * 2);
        ctx.fill();

        // Subtle outer filament corona ring
        ctx.strokeStyle = `rgba(255, 190, 77, ${0.16 + glowIntensity * 0.1})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(centerX, centerY, outerRadius + 6, 0, Math.PI * 2);
        ctx.stroke();

        ctx.restore();
    }

    /**
     * Draws the outer mechanical astrolabe housing, metallic bevels, and degree graduations.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} centerX
     * @param {number} centerY
     * @param {number} outerRadius
     * @param {number} glowIntensity Normalized pulse factor in [0, 1].
     */
    function drawOuterFrame(ctx, centerX, centerY, outerRadius, glowIntensity) {
        const frameWidth = 14;
        const innerRim = outerRadius - frameWidth;

        ctx.save();

        // Metallic tungsten-bronze outer housing ring
        const bezelGradient = ctx.createLinearGradient(
            centerX - outerRadius,
            centerY - outerRadius,
            centerX + outerRadius,
            centerY + outerRadius
        );
        bezelGradient.addColorStop(0, '#5a3d16');
        bezelGradient.addColorStop(0.28, '#e39f37');
        bezelGradient.addColorStop(0.5, '#ffd782');
        bezelGradient.addColorStop(0.74, '#9b641d');
        bezelGradient.addColorStop(1, '#4a3111');

        ctx.strokeStyle = bezelGradient;
        ctx.lineWidth = frameWidth;
        ctx.shadowColor = 'rgba(255, 190, 77, 0.25)';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(centerX, centerY, outerRadius - frameWidth * 0.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Crisp outer and inner rim highlight hairlines
        ctx.strokeStyle = 'rgba(255, 230, 168, 0.52)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(centerX, centerY, outerRadius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(56, 232, 255, 0.42)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(centerX, centerY, innerRim, 0, Math.PI * 2);
        ctx.stroke();

        // Circular degree graduation ticks inside the housing bezel
        for (let deg = 0; deg < 360; deg += 5) {
            const rad = (deg * Math.PI) / 180;
            const isCardinal = deg % 90 === 0;
            const isMajor = deg % 30 === 0;
            const isMedium = deg % 15 === 0;

            const tickStart = innerRim + 1;
            const tickEnd = innerRim + (isCardinal ? 11 : isMajor ? 9 : isMedium ? 6 : 4);

            ctx.strokeStyle = isCardinal
                ? GAME_CONFIG.colors.cyan
                : isMajor
                    ? 'rgba(255, 230, 168, 0.85)'
                    : 'rgba(13, 24, 44, 0.72)';
            ctx.lineWidth = isCardinal ? 2 : 1.1;

            ctx.beginPath();
            ctx.moveTo(centerX + Math.cos(rad) * tickStart, centerY + Math.sin(rad) * tickStart);
            ctx.lineTo(centerX + Math.cos(rad) * tickEnd, centerY + Math.sin(rad) * tickEnd);
            ctx.stroke();
        }

        // Four cardinal mechanical vernier lugs around the outer frame
        for (let i = 0; i < 4; i += 1) {
            const angle = (i * Math.PI) / 2;
            const lugX = centerX + Math.cos(angle) * outerRadius;
            const lugY = centerY + Math.sin(angle) * outerRadius;

            ctx.save();
            ctx.translate(lugX, lugY);
            ctx.rotate(angle);

            ctx.fillStyle = '#0d1b33';
            ctx.strokeStyle = GAME_CONFIG.colors.tungstenGold;
            ctx.lineWidth = 1.5;
            ctx.fillRect(-6, -11, 12, 22);
            ctx.strokeRect(-6, -11, 12, 22);

            // Illuminated cyan vernier indicator pip on each cardinal lug
            ctx.fillStyle = GAME_CONFIG.colors.cyan;
            ctx.shadowColor = GAME_CONFIG.colors.cyan;
            ctx.shadowBlur = 6 + glowIntensity * 4;
            ctx.beginPath();
            ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
        }

        ctx.restore();
    }

    /**
     * Draws all independently rotating concentric altitude rings with graduation ticks and bearing notches.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} centerX
     * @param {number} centerY
     * @param {Array<Object>} rings
     * @param {number} glowIntensity Normalized pulse factor in [0, 1].
     */
    function drawRotatingRings(ctx, centerX, centerY, rings, glowIntensity) {
        if (!ctx || !Array.isArray(rings)) {
            return;
        }

        for (let r = 0; r < rings.length; r += 1) {
            const ring = rings[r];
            const halfBand = ring.thickness * 0.5;
            const outerEdge = ring.radius + halfBand;
            const innerEdge = ring.radius - halfBand;

            ctx.save();
            ctx.translate(centerX, centerY);
            ctx.rotate(ring.angle);

            // Metallic tungsten-gold altitude ring body
            const ringGradient = ctx.createLinearGradient(-outerEdge, -outerEdge, outerEdge, outerEdge);
            ringGradient.addColorStop(0, 'rgba(138, 87, 24, 0.9)');
            ringGradient.addColorStop(0.32, 'rgba(255, 198, 92, 0.94)');
            ringGradient.addColorStop(0.55, 'rgba(255, 232, 174, 0.96)');
            ringGradient.addColorStop(0.8, 'rgba(199, 126, 30, 0.9)');
            ringGradient.addColorStop(1, 'rgba(96, 61, 16, 0.9)');

            ctx.strokeStyle = ringGradient;
            ctx.lineWidth = ring.thickness;
            ctx.shadowColor = 'rgba(255, 190, 77, 0.22)';
            ctx.shadowBlur = 6 + glowIntensity * 3;
            ctx.beginPath();
            ctx.arc(0, 0, ring.radius, 0, TWO_PI);
            ctx.stroke();
            ctx.shadowBlur = 0;

            // Inner recessed groove along the ring centerline
            ctx.strokeStyle = 'rgba(7, 17, 34, 0.72)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, ring.radius, 0, TWO_PI);
            ctx.stroke();

            // Outer & inner luminous edge highlights (green when aligned, cyan when selected)
            if (ring.isAligned) {
                ctx.strokeStyle = GAME_CONFIG.colors.alignedGreen;
                ctx.lineWidth = 2.4;
                ctx.shadowColor = GAME_CONFIG.colors.alignedGreen;
                ctx.shadowBlur = 9 + glowIntensity * 4;
                ctx.beginPath();
                ctx.arc(0, 0, outerEdge + 1.5, 0, TWO_PI);
                ctx.stroke();

                ctx.lineWidth = 1.8;
                ctx.beginPath();
                ctx.arc(0, 0, innerEdge - 1.5, 0, TWO_PI);
                ctx.stroke();
                ctx.shadowBlur = 0;

                if (ring.isSelected) {
                    ctx.strokeStyle = GAME_CONFIG.colors.cyan;
                    ctx.lineWidth = 1.2;
                    ctx.setLineDash([6, 6]);
                    ctx.beginPath();
                    ctx.arc(0, 0, outerEdge + 4, 0, TWO_PI);
                    ctx.stroke();
                    ctx.setLineDash([]);
                }
            } else if (ring.isSelected) {
                ctx.strokeStyle = GAME_CONFIG.colors.cyan;
                ctx.lineWidth = 2.2;
                ctx.shadowColor = GAME_CONFIG.colors.cyan;
                ctx.shadowBlur = 8 + glowIntensity * 4;
                ctx.beginPath();
                ctx.arc(0, 0, outerEdge + 1.5, 0, TWO_PI);
                ctx.stroke();

                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.arc(0, 0, innerEdge - 1.5, 0, TWO_PI);
                ctx.stroke();
                ctx.shadowBlur = 0;
            } else {
                ctx.strokeStyle = 'rgba(255, 230, 168, 0.65)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(0, 0, outerEdge, 0, TWO_PI);
                ctx.stroke();

                ctx.strokeStyle = 'rgba(56, 232, 255, 0.38)';
                ctx.beginPath();
                ctx.arc(0, 0, innerEdge, 0, TWO_PI);
                ctx.stroke();
            }

            // Subtle secondary cyan calibration arc opposite the primary bearing notch
            const counterArcCenter = ring.pointerOffset + Math.PI;
            ctx.strokeStyle = ring.accentColor;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(0, 0, ring.radius, counterArcCenter - 0.16, counterArcCenter + 0.16);
            ctx.stroke();

            // Precomputed circular measurement ticks along this ring's local coordinate system
            const tStart = innerEdge + 1;
            const tEnd = outerEdge - 1;
            const tickVectors = ring.tickVectors;
            for (let i = 0; i < tickVectors.length; i += 1) {
                const tick = tickVectors[i];
                ctx.strokeStyle = tick.isQuad
                    ? GAME_CONFIG.colors.cyan
                    : 'rgba(11, 24, 46, 0.78)';
                ctx.lineWidth = tick.isQuad ? 1.6 : 1;

                ctx.beginPath();
                ctx.moveTo(tick.cos * tStart, tick.sin * tStart);
                ctx.lineTo(tick.cos * tEnd, tick.sin * tEnd);
                ctx.stroke();
            }

            // Bearing indicator / optical alignment notch on the ring
            const notchAngle = ring.pointerOffset;
            const notchX = Math.cos(notchAngle) * ring.radius;
            const notchY = Math.sin(notchAngle) * ring.radius;
            const notchColor = ring.isAligned ? GAME_CONFIG.colors.alignedGreen : ring.accentColor;

            ctx.save();
            ctx.translate(notchX, notchY);
            ctx.rotate(notchAngle);

            ctx.fillStyle = '#081326';
            ctx.strokeStyle = notchColor;
            ctx.lineWidth = 1.6;
            ctx.fillRect(-halfBand - 3, -5, ring.thickness + 6, 10);
            ctx.strokeRect(-halfBand - 3, -5, ring.thickness + 6, 10);

            ctx.fillStyle = notchColor;
            ctx.shadowColor = notchColor;
            ctx.shadowBlur = 5 + glowIntensity * 3;
            ctx.beginPath();
            ctx.arc(0, 0, ring.isAligned ? 2.8 : 2.2, 0, TWO_PI);
            ctx.fill();
            ctx.restore();

            ctx.restore();
        }
    }

    /**
     * Draws stationary target alignment gates on each ring's orbit in tungsten gold and cyan
     * (turning green when that ring's bearing notch enters alignment tolerance).
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} centerX
     * @param {number} centerY
     * @param {Array<Object>} rings
     * @param {number} glowIntensity Normalized pulse factor in [0, 1].
     */
    function drawTargetIndicators(ctx, centerX, centerY, rings, glowIntensity) {
        if (!ctx || !Array.isArray(rings)) {
            return;
        }

        for (let i = 0; i < rings.length; i += 1) {
            const ring = rings[i];
            if (typeof ring.targetAngle !== 'number' || !Number.isFinite(ring.targetAngle)) {
                continue;
            }

            const targetWorldAngle = normalizeAngle(ring.targetAngle + ring.pointerOffset);
            const halfBand = ring.thickness * 0.5 + 5;
            const innerR = ring.radius - halfBand;
            const outerR = ring.radius + halfBand;
            const gateSpan = 0.085;
            const primaryColor = ring.isAligned
                ? GAME_CONFIG.colors.alignedGreen
                : GAME_CONFIG.colors.tungstenGold;
            const secondaryColor = ring.isAligned
                ? GAME_CONFIG.colors.alignedGreen
                : GAME_CONFIG.colors.cyan;

            ctx.save();
            ctx.translate(centerX, centerY);
            ctx.rotate(targetWorldAngle);

            // Outer & inner target gate brackets flanking the ring
            ctx.strokeStyle = primaryColor;
            ctx.lineWidth = 2;
            ctx.shadowColor = primaryColor;
            ctx.shadowBlur = ring.isAligned ? 10 : 6 + glowIntensity * 3;

            ctx.beginPath();
            ctx.arc(0, 0, outerR, -gateSpan, gateSpan);
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(0, 0, innerR, -gateSpan, gateSpan);
            ctx.stroke();

            // Side guide ticks in cyan (or green when locked)
            ctx.strokeStyle = secondaryColor;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(innerR, -halfBand * 0.65);
            ctx.lineTo(outerR, -halfBand * 0.65);
            ctx.moveTo(innerR, halfBand * 0.65);
            ctx.lineTo(outerR, halfBand * 0.65);
            ctx.stroke();

            // Small outer target diamond pip
            ctx.fillStyle = secondaryColor;
            ctx.beginPath();
            ctx.moveTo(outerR + 7, 0);
            ctx.lineTo(outerR + 3, -3.5);
            ctx.lineTo(outerR + 0, 0);
            ctx.lineTo(outerR + 3, 3.5);
            ctx.closePath();
            ctx.fill();

            ctx.restore();
        }
    }

    /**
     * Preserved wrapper for drawing concentric altitude rings.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} centerX
     * @param {number} centerY
     * @param {Array<Object>} rings
     * @param {number} glowIntensity Normalized pulse factor in [0, 1].
     */
    function drawAltitudeRings(ctx, centerX, centerY, rings, glowIntensity) {
        drawRotatingRings(ctx, centerX, centerY, rings, glowIntensity);
    }

    /**
     * Draws secondary cyan radial indicators and optical sighting crosshairs.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} centerX
     * @param {number} centerY
     * @param {Array<Object>} rings
     * @param {number} outerRadius
     * @param {number} glowIntensity Normalized pulse factor in [0, 1].
     */
    function drawRadialMarkers(ctx, centerX, centerY, rings, outerRadius, glowIntensity) {
        const innermostRadius = rings.length > 0 ? rings[rings.length - 1].radius - 14 : outerRadius * 0.3;
        const sightingStart = Math.max(34, Math.round(innermostRadius * 0.62));
        const sightingEnd = outerRadius - 18;

        ctx.save();

        // 8 subtle radial bearing sighting lines (4 cardinal + 4 ordinal)
        for (let i = 0; i < 8; i += 1) {
            const angle = (i * Math.PI) / 4;
            const isCardinal = i % 2 === 0;

            ctx.strokeStyle = isCardinal
                ? 'rgba(56, 232, 255, 0.32)'
                : 'rgba(255, 190, 77, 0.16)';
            ctx.lineWidth = isCardinal ? 1.2 : 0.9;
            ctx.setLineDash(isCardinal ? [5, 6] : [3, 8]);

            ctx.beginPath();
            ctx.moveTo(centerX + Math.cos(angle) * sightingStart, centerY + Math.sin(angle) * sightingStart);
            ctx.lineTo(centerX + Math.cos(angle) * sightingEnd, centerY + Math.sin(angle) * sightingEnd);
            ctx.stroke();
        }
        ctx.setLineDash([]);

        // Electric-cyan inward pointer triangles at the 4 cardinal outer reference axes
        for (let i = 0; i < 4; i += 1) {
            const angle = (i * Math.PI) / 2;
            const tipRadius = outerRadius - 21;
            const baseRadius = outerRadius - 14;

            ctx.save();
            ctx.translate(centerX, centerY);
            ctx.rotate(angle);

            ctx.fillStyle = GAME_CONFIG.colors.cyan;
            ctx.shadowColor = GAME_CONFIG.colors.cyan;
            ctx.shadowBlur = 6 + glowIntensity * 4;
            ctx.beginPath();
            ctx.moveTo(tipRadius, 0);
            ctx.lineTo(baseRadius, -4);
            ctx.lineTo(baseRadius, 4);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }

        // Small cyan telemetry indicator nodes at ordinal positions outside the outer ring
        if (rings.length > 0) {
            const nodeOrbit = rings[0].radius + rings[0].thickness * 0.5 + 10;
            for (let i = 0; i < 4; i += 1) {
                const angle = (i * Math.PI) / 2 + Math.PI / 4;
                const nx = centerX + Math.cos(angle) * nodeOrbit;
                const ny = centerY + Math.sin(angle) * nodeOrbit;

                ctx.fillStyle = `rgba(56, 232, 255, ${0.55 + glowIntensity * 0.3})`;
                ctx.shadowColor = GAME_CONFIG.colors.cyan;
                ctx.shadowBlur = 6;
                ctx.beginPath();
                ctx.arc(nx, ny, 2.1, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        ctx.restore();
    }

    /**
     * Draws the central glowing tungsten star inside the astrolabe's innermost aperture.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} centerX
     * @param {number} centerY
     * @param {number} baseRadius
     * @param {number} glowIntensity Normalized pulse factor in [0, 1].
     */
    function drawCentralStar(ctx, centerX, centerY, baseRadius, glowIntensity) {
        ctx.save();
        ctx.translate(centerX, centerY);

        // Warm starlight bloom behind the filament star
        const starBloom = ctx.createRadialGradient(0, 0, 2, 0, 0, baseRadius * 1.9);
        starBloom.addColorStop(0, `rgba(255, 245, 212, ${0.55 + glowIntensity * 0.2})`);
        starBloom.addColorStop(0.35, `rgba(255, 190, 77, ${0.28 + glowIntensity * 0.12})`);
        starBloom.addColorStop(0.75, 'rgba(56, 232, 255, 0.08)');
        starBloom.addColorStop(1, 'rgba(2, 5, 11, 0)');

        ctx.fillStyle = starBloom;
        ctx.beginPath();
        ctx.arc(0, 0, baseRadius * 1.9, 0, Math.PI * 2);
        ctx.fill();

        // Cyan optical containment reticle around the central star
        const reticleRadius = Math.round(baseRadius * 1.28);
        ctx.strokeStyle = 'rgba(56, 232, 255, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, reticleRadius, 0, Math.PI * 2);
        ctx.stroke();

        // 8-point tungsten-gold astrolabe star
        const spikeCount = 8;
        const innerValley = Math.round(baseRadius * 0.26);
        const primaryTip = baseRadius;
        const secondaryTip = Math.round(baseRadius * 0.62);

        const starGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, primaryTip);
        starGrad.addColorStop(0, '#fff9e6');
        starGrad.addColorStop(0.35, GAME_CONFIG.colors.tungstenCore);
        starGrad.addColorStop(0.75, GAME_CONFIG.colors.tungstenGold);
        starGrad.addColorStop(1, '#c97714');

        ctx.fillStyle = starGrad;
        ctx.strokeStyle = 'rgba(255, 236, 184, 0.85)';
        ctx.lineWidth = 1;
        ctx.shadowColor = GAME_CONFIG.colors.tungstenGold;
        ctx.shadowBlur = 12 + glowIntensity * 8;

        ctx.beginPath();
        for (let i = 0; i < spikeCount * 2; i += 1) {
            const angle = (i * Math.PI) / spikeCount - Math.PI / 2;
            const isTip = i % 2 === 0;
            const isPrimary = i % 4 === 0;
            const radius = isTip ? (isPrimary ? primaryTip : secondaryTip) : innerValley;
            const px = Math.cos(angle) * radius;
            const py = Math.sin(angle) * radius;

            if (i === 0) {
                ctx.moveTo(px, py);
            } else {
                ctx.lineTo(px, py);
            }
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Brilliant central tungsten filament core
        ctx.fillStyle = '#fff9e6';
        ctx.shadowBlur = 14 + glowIntensity * 8;
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    /**
     * Draws fixed star reference points around the astrolabe and the designated target locus.
     * @param {CanvasRenderingContext2D} ctx
     * @param {Array<Object>} stars
     * @param {{x: number, y: number}} targetPoint
     * @param {boolean} isTriangulated
     * @param {number} glowIntensity
     */
    function drawStarReferences(ctx, stars, targetPoint, isTriangulated, glowIntensity) {
        if (!ctx || !Array.isArray(stars)) {
            return;
        }

        ctx.save();

        // Designated hidden/marked astronomical target point inside the focal chamber
        if (targetPoint && Number.isFinite(targetPoint.x) && Number.isFinite(targetPoint.y)) {
            ctx.save();
            ctx.translate(targetPoint.x, targetPoint.y);

            if (isTriangulated) {
                const lockColor = GAME_CONFIG.colors.alignedGreen;
                ctx.strokeStyle = lockColor;
                ctx.lineWidth = 2;
                ctx.shadowColor = lockColor;
                ctx.shadowBlur = 12 + glowIntensity * 6;
                ctx.beginPath();
                ctx.arc(0, 0, 14, 0, TWO_PI);
                ctx.stroke();

                ctx.beginPath();
                ctx.moveTo(-20, 0);
                ctx.lineTo(-7, 0);
                ctx.moveTo(7, 0);
                ctx.lineTo(20, 0);
                ctx.moveTo(0, -20);
                ctx.lineTo(0, -7);
                ctx.moveTo(0, 7);
                ctx.lineTo(0, 20);
                ctx.stroke();

                ctx.fillStyle = GAME_CONFIG.colors.tungstenCore;
                ctx.beginPath();
                ctx.arc(0, 0, 4, 0, TWO_PI);
                ctx.fill();
            } else {
                // Keep undiscovered target location subtle so player relies on bearing triangulation
                ctx.strokeStyle = `rgba(56, 232, 255, ${0.14 + glowIntensity * 0.06})`;
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(0, 0, 5, 0, TWO_PI);
                ctx.stroke();

                ctx.fillStyle = 'rgba(255, 190, 77, 0.25)';
                ctx.beginPath();
                ctx.arc(0, 0, 1.5, 0, TWO_PI);
                ctx.fill();
            }

            ctx.restore();
        }

        // Fixed star reference beacons around the outer perimeter
        for (let i = 0; i < stars.length; i += 1) {
            const star = stars[i];
            const ray = triangulationState.rays[i];
            const isEstablished = Boolean(ray && ray.isEstablished);
            const starColor = isTriangulated
                ? GAME_CONFIG.colors.alignedGreen
                : isEstablished
                    ? GAME_CONFIG.colors.tungstenGold
                    : GAME_CONFIG.colors.cyan;

            ctx.save();
            ctx.translate(star.x, star.y);

            // Ambient star halo
            const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
            halo.addColorStop(
                0,
                isEstablished
                    ? `rgba(255, 220, 140, ${0.42 + glowIntensity * 0.18})`
                    : `rgba(56, 232, 255, ${0.28 + glowIntensity * 0.12})`
            );
            halo.addColorStop(1, 'rgba(2, 5, 11, 0)');
            ctx.fillStyle = halo;
            ctx.beginPath();
            ctx.arc(0, 0, 22, 0, TWO_PI);
            ctx.fill();

            // Outer circular star reticle
            ctx.strokeStyle = starColor;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(0, 0, 12, 0, TWO_PI);
            ctx.stroke();

            // 4-point reference star glyph
            ctx.fillStyle = isEstablished ? GAME_CONFIG.colors.tungstenCore : starColor;
            ctx.shadowColor = starColor;
            ctx.shadowBlur = 8 + glowIntensity * 4;
            ctx.beginPath();
            for (let p = 0; p < 8; p += 1) {
                const a = (p * Math.PI) / 4;
                const r = p % 2 === 0 ? 8.5 : 3;
                const px = Math.cos(a) * r;
                const py = Math.sin(a) * r;
                if (p === 0) {
                    ctx.moveTo(px, py);
                } else {
                    ctx.lineTo(px, py);
                }
            }
            ctx.closePath();
            ctx.fill();
            ctx.shadowBlur = 0;

            // Star designation label positioned clear of the chamber
            ctx.font = '600 10px "Cascadia Code", "Consolas", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = starColor;
            ctx.fillText(`${star.id} // ${star.name}`, 0, -18);

            ctx.restore();
        }

        ctx.restore();
    }

    /**
     * Draws optical bearing lines projected from each star reference across the astrolabe.
     * Visually distinguishes inactive dashed bearings from active/locked glowing beams.
     * @param {CanvasRenderingContext2D} ctx
     * @param {Array<Object>} rays
     * @param {boolean} isTriangulated
     * @param {number} glowIntensity
     */
    function drawBearingLines(ctx, rays, isTriangulated, glowIntensity) {
        if (!ctx || !Array.isArray(rays)) {
            return;
        }

        ctx.save();

        for (let i = 0; i < rays.length; i += 1) {
            const ray = rays[i];
            if (
                !ray ||
                !Number.isFinite(ray.ox) ||
                !Number.isFinite(ray.oy) ||
                !Number.isFinite(ray.endX) ||
                !Number.isFinite(ray.endY)
            ) {
                continue;
            }

            ctx.save();

            if (isTriangulated) {
                ctx.strokeStyle = GAME_CONFIG.colors.alignedGreen;
                ctx.lineWidth = 2;
                ctx.shadowColor = GAME_CONFIG.colors.alignedGreen;
                ctx.shadowBlur = 10 + glowIntensity * 4;
                ctx.globalAlpha = 0.85;
            } else if (ray.isEstablished) {
                ctx.strokeStyle = GAME_CONFIG.colors.tungstenGold;
                ctx.lineWidth = 1.8;
                ctx.shadowColor = GAME_CONFIG.colors.tungstenGold;
                ctx.shadowBlur = 8 + glowIntensity * 4;
                ctx.globalAlpha = 0.78;
            } else {
                ctx.strokeStyle = GAME_CONFIG.colors.cyan;
                ctx.lineWidth = 1.25;
                ctx.setLineDash([7, 7]);
                ctx.globalAlpha = 0.34;
            }

            ctx.beginPath();
            ctx.moveTo(ray.ox, ray.oy);
            ctx.lineTo(ray.endX, ray.endY);
            ctx.stroke();

            ctx.restore();
        }

        ctx.restore();
    }

    /**
     * Renders convergence, off-target warning, or triangulation success indicators.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} glowIntensity
     */
    function drawTriangulationFeedback(ctx, glowIntensity) {
        if (!ctx) {
            return;
        }

        const centroid = triangulationState.convergenceCentroid;
        const intersections = triangulationState.intersections;

        ctx.save();

        // Draw pairwise ray intersection pips
        for (let i = 0; i < intersections.length; i += 1) {
            const pt = intersections[i];
            ctx.fillStyle = triangulationState.isTriangulated
                ? GAME_CONFIG.colors.alignedGreen
                : triangulationState.isConverging
                    ? GAME_CONFIG.colors.tungstenGold
                    : GAME_CONFIG.colors.warnRed;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, 2.5, 0, TWO_PI);
            ctx.fill();
        }

        if (centroid) {
            if (triangulationState.isTriangulated) {
                ctx.strokeStyle = GAME_CONFIG.colors.alignedGreen;
                ctx.lineWidth = 1.8;
                ctx.shadowColor = GAME_CONFIG.colors.alignedGreen;
                ctx.shadowBlur = 10 + glowIntensity * 5;
                ctx.beginPath();
                ctx.arc(centroid.x, centroid.y, 22, 0, TWO_PI);
                ctx.stroke();
            } else if (triangulationState.isConverging) {
                ctx.strokeStyle = GAME_CONFIG.colors.tungstenGold;
                ctx.lineWidth = 1.6;
                ctx.setLineDash([4, 4]);
                ctx.shadowColor = GAME_CONFIG.colors.tungstenGold;
                ctx.shadowBlur = 8;
                ctx.beginPath();
                ctx.arc(centroid.x, centroid.y, 16 + glowIntensity * 3, 0, TWO_PI);
                ctx.stroke();
            } else if (triangulationState.isIncorrectConvergence) {
                ctx.strokeStyle = GAME_CONFIG.colors.warnRed;
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.moveTo(centroid.x - 7, centroid.y - 7);
                ctx.lineTo(centroid.x + 7, centroid.y + 7);
                ctx.moveTo(centroid.x + 7, centroid.y - 7);
                ctx.lineTo(centroid.x - 7, centroid.y + 7);
                ctx.stroke();
            }
        }

        ctx.restore();
    }

    /**
     * Renders scanning pulses while approaching convergence and success beacon upon target detection.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} glowIntensity
     */
    function drawTargetDetectionEffects(ctx, glowIntensity) {
        if (!ctx) {
            return;
        }

        const centroid = triangulationState.convergenceCentroid;
        const detectedPos = missionState.detectedPosition;

        ctx.save();

        // Active scanning sweep centered on converging player bearings (without spoiling target)
        if (
            !missionState.targetDetected &&
            centroid &&
            Number.isFinite(centroid.x) &&
            Number.isFinite(centroid.y) &&
            (triangulationState.isConverging || triangulationState.establishedCount >= 2)
        ) {
            const scanWave = (missionState.scanPhase % 1 + 1) % 1;
            const pulseRadius = 10 + scanWave * 28;
            const pulseAlpha = (1 - scanWave) * 0.55;

            ctx.strokeStyle = `rgba(56, 232, 255, ${pulseAlpha})`;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(centroid.x, centroid.y, pulseRadius, 0, TWO_PI);
            ctx.stroke();

            // Rotating dual scanner arcs around convergence zone
            const sweepAngle = missionState.scanPhase * TWO_PI;
            ctx.strokeStyle = GAME_CONFIG.colors.tungstenGold;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(centroid.x, centroid.y, 20, sweepAngle, sweepAngle + 0.9);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(centroid.x, centroid.y, 20, sweepAngle + Math.PI, sweepAngle + Math.PI + 0.9);
            ctx.stroke();
        }

        // Clear target identification success effect when detected
        if (
            missionState.targetDetected &&
            detectedPos &&
            Number.isFinite(detectedPos.x) &&
            Number.isFinite(detectedPos.y)
        ) {
            ctx.save();
            ctx.translate(detectedPos.x, detectedPos.y);

            const beaconGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
            beaconGlow.addColorStop(0, `rgba(61, 255, 158, ${0.42 + glowIntensity * 0.2})`);
            beaconGlow.addColorStop(0.55, 'rgba(255, 190, 77, 0.16)');
            beaconGlow.addColorStop(1, 'rgba(2, 5, 11, 0)');

            ctx.fillStyle = beaconGlow;
            ctx.beginPath();
            ctx.arc(0, 0, 34, 0, TWO_PI);
            ctx.fill();

            ctx.strokeStyle = GAME_CONFIG.colors.alignedGreen;
            ctx.lineWidth = 2;
            ctx.shadowColor = GAME_CONFIG.colors.alignedGreen;
            ctx.shadowBlur = 12 + glowIntensity * 6;
            ctx.beginPath();
            ctx.arc(0, 0, 22 + glowIntensity * 3, 0, TWO_PI);
            ctx.stroke();
            ctx.shadowBlur = 0;

            ctx.font = '700 10px "Cascadia Code", "Consolas", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = GAME_CONFIG.colors.alignedGreen;
            ctx.fillText('TARGET IDENTIFIED', 0, -28);

            ctx.restore();
        }

        ctx.restore();
    }

    /**
     * Renders the mission objective HUD panel at bottom-left without overlapping existing HUD.
     * @param {CanvasRenderingContext2D} ctx
     */
    function drawObjectives(ctx) {
        if (!ctx || !Array.isArray(missionState.objectives) || missionState.objectives.length === 0) {
            return;
        }

        const activeObj =
            missionState.objectives[missionState.activeObjectiveIndex] || missionState.objectives[0];
        const status = activeObj.status;
        const boxX = 36;
        const boxY = 548;
        const boxW = 310;
        const boxH = 96;

        const statusColor =
            status === OBJECTIVE_STATUS.COMPLETED
                ? GAME_CONFIG.colors.alignedGreen
                : status === OBJECTIVE_STATUS.FAILED
                    ? GAME_CONFIG.colors.warnRed
                    : status === OBJECTIVE_STATUS.ACTIVE
                        ? GAME_CONFIG.colors.cyan
                        : GAME_CONFIG.colors.textMuted;

        ctx.save();

        // Recessed mission HUD backing card
        ctx.fillStyle = 'rgba(5, 12, 24, 0.78)';
        ctx.fillRect(boxX, boxY, boxW, boxH);
        ctx.strokeStyle = challengeValidationState.isValid
            ? 'rgba(61, 255, 158, 0.48)'
            : status === OBJECTIVE_STATUS.FAILED
                ? 'rgba(255, 107, 87, 0.45)'
                : 'rgba(56, 232, 255, 0.22)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(boxX, boxY, boxW, boxH);

        // Left status accent stripe
        ctx.fillStyle = statusColor;
        ctx.fillRect(boxX, boxY, 3, boxH);

        ctx.font = '700 11px "Cascadia Code", "Consolas", monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = GAME_CONFIG.colors.tungstenGold;
        ctx.fillText(
            `MISSION OBJECTIVE [${missionState.completedCount}/${missionState.totalCount}]`,
            boxX + 12,
            boxY + 19
        );

        ctx.textAlign = 'right';
        ctx.fillStyle = statusColor;
        ctx.fillText(status, boxX + boxW - 10, boxY + 19);

        ctx.textAlign = 'left';
        ctx.font = '600 12px "Cascadia Code", "Consolas", monospace';
        ctx.fillStyle = GAME_CONFIG.colors.textPrimary;
        ctx.fillText(activeObj.title, boxX + 12, boxY + 41, boxW - 24);

        ctx.font = '500 10.5px "Cascadia Code", "Consolas", monospace';
        ctx.fillStyle = status === OBJECTIVE_STATUS.COMPLETED
            ? GAME_CONFIG.colors.alignedGreen
            : GAME_CONFIG.colors.textMuted;

        const subText =
            status === OBJECTIVE_STATUS.COMPLETED
                ? 'Target identified & coordinates locked'
                : status === OBJECTIVE_STATUS.FAILED
                    ? 'Objective failed — press R to retry'
                    : triangulationState.isConverging
                        ? 'Scanning convergence zone...'
                        : activeObj.description;
        ctx.fillText(subText, boxX + 12, boxY + 60, boxW - 24);

        // Challenge validation result & condition checklist
        const cv = challengeValidationState;
        ctx.font = '600 10px "Cascadia Code", "Consolas", monospace';
        ctx.fillStyle = cv.isValid
            ? GAME_CONFIG.colors.alignedGreen
            : cv.statusLabel === 'CHALLENGE FAILED'
                ? GAME_CONFIG.colors.warnRed
                : GAME_CONFIG.colors.cyan;

        const validationText = cv.isValid
            ? 'VALIDATOR: CHALLENGE VALIDATED'
            : cv.statusLabel === 'CHALLENGE FAILED'
                ? `VALIDATOR: FAILED (${cv.failureReason || 'LOSS'})`
                : `VALIDATOR: ALN[${cv.ringsAligned ? 'OK' : '--'}] TRI[${cv.triangulationValid ? 'OK' : '--'}] TGT[${cv.targetDetected ? 'OK' : '--'}]`;
        ctx.fillText(validationText, boxX + 12, boxY + 82);

        ctx.restore();
    }

    /**
     * Master astrolabe drawing function composing outer frame, rings, markers, and central star.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} width
     * @param {number} height
     * @param {number} glowIntensity Normalized pulse factor in [0, 1].
     */
    function drawAstrolabe(ctx, width, height, glowIntensity) {
        if (!ctx) {
            return;
        }

        syncAstrolabeGeometry(width, height);
        const { centerX, centerY, outerRadius, starRadius, rings } = astrolabeModel;

        drawAstrolabeGlow(ctx, centerX, centerY, outerRadius, glowIntensity);
        drawOuterFrame(ctx, centerX, centerY, outerRadius, glowIntensity);
        drawAltitudeRings(ctx, centerX, centerY, rings, glowIntensity);
        drawTargetIndicators(ctx, centerX, centerY, rings, glowIntensity);
        drawRadialMarkers(ctx, centerX, centerY, rings, outerRadius, glowIntensity);
        drawCentralStar(ctx, centerX, centerY, starRadius, glowIntensity);

        drawBearingLines(
            ctx,
            triangulationState.rays,
            triangulationState.isTriangulated,
            glowIntensity
        );
        drawStarReferences(
            ctx,
            triangulationState.stars,
            triangulationState.targetPoint,
            triangulationState.isTriangulated,
            glowIntensity
        );
        drawTriangulationFeedback(ctx, glowIntensity);
        drawApertureZone(ctx, glowIntensity);
        drawCentralThermalGauge(ctx, centerX, centerY, outerRadius, glowIntensity);
        drawTargetDetectionEffects(ctx, glowIntensity);

        if (timerState.hasTimedOut || gameState.isGameOver || empState.status !== EMP_STATUS.INACTIVE) {
            return;
        }

        if (challengeValidationState.isValid) {
            ctx.save();
            ctx.font = '700 15px "Cascadia Code", "Consolas", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = GAME_CONFIG.colors.alignedGreen;
            ctx.shadowColor = GAME_CONFIG.colors.alignedGreen;
            ctx.shadowBlur = 12;
            ctx.fillText('CHALLENGE VALIDATED // TARGET IDENTIFIED', centerX, centerY - outerRadius - 22);
            ctx.restore();
        } else if (missionState.targetDetected) {
            ctx.save();
            ctx.font = '700 15px "Cascadia Code", "Consolas", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = GAME_CONFIG.colors.alignedGreen;
            ctx.shadowColor = GAME_CONFIG.colors.alignedGreen;
            ctx.shadowBlur = 12;
            ctx.fillText('OBJECTIVE COMPLETE // TARGET IDENTIFIED', centerX, centerY - outerRadius - 22);
            ctx.restore();
        } else if (triangulationState.isTriangulated) {
            ctx.save();
            ctx.font = '700 15px "Cascadia Code", "Consolas", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = GAME_CONFIG.colors.alignedGreen;
            ctx.shadowColor = GAME_CONFIG.colors.alignedGreen;
            ctx.shadowBlur = 12;
            ctx.fillText('ASTROLABE ALIGNED // TARGET TRIANGULATED', centerX, centerY - outerRadius - 22);
            ctx.restore();
        } else if (astrolabeModel.isPuzzleCompleted) {
            ctx.save();
            ctx.font = '700 15px "Cascadia Code", "Consolas", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = GAME_CONFIG.colors.alignedGreen;
            ctx.shadowColor = GAME_CONFIG.colors.alignedGreen;
            ctx.shadowBlur = 12;
            ctx.fillText('ASTROLABE ALIGNED', centerX, centerY - outerRadius - 22);
            ctx.restore();
        }
    }

    /**
     * Reusable horizontal progress bar helper for HUD meters.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} x
     * @param {number} y
     * @param {number} width
     * @param {number} height
     * @param {number} ratio Value in [0, 1]
     * @param {string} fillColor
     * @param {string} [trackColor]
     */
    function drawProgressBar(ctx, x, y, width, height, ratio, fillColor, trackColor = 'rgba(13, 27, 51, 0.9)') {
        const clamped = Number.isFinite(ratio) ? Math.max(0, Math.min(1, ratio)) : 0;
        ctx.fillStyle = trackColor;
        ctx.fillRect(x, y, width, height);
        if (clamped > 0) {
            ctx.fillStyle = fillColor;
            ctx.fillRect(x, y, Math.round(width * clamped), height);
        }
    }

    /**
     * Draws on-canvas telemetry synchronized with gameState, life pips, and progress bars.
     */
    function drawCanvasTelemetry() {
        if (!dom.ctx) {
            return;
        }

        const ctx = dom.ctx;
        const width = GAME_CONFIG.logicalWidth;
        const height = GAME_CONFIG.logicalHeight;

        ctx.save();
        ctx.font = '600 13px "Cascadia Code", "Consolas", monospace';

        const puzzleCfg = getLevelPuzzleConfig(gameState.currentLevel);

        ctx.textAlign = 'left';
        ctx.fillStyle = GAME_CONFIG.colors.cyan;
        ctx.fillText(
            `LEVEL ${gameState.currentLevel}/${GAME_CONFIG.totalLevels} // ${puzzleCfg.name.toUpperCase()} [${puzzleCfg.difficulty.toUpperCase()}]`,
            42,
            48
        );

        ctx.fillStyle = GAME_CONFIG.colors.tungstenGold;
        ctx.fillText(`SCORE: ${gameState.score}`, 42, 70);

        ctx.fillStyle = GAME_CONFIG.colors.textMuted;
        ctx.fillText(`LIVES: ${gameState.lives}/${GAME_CONFIG.maxLives}`, 42, 92);

        // Life indicator pips
        for (let i = 0; i < GAME_CONFIG.maxLives; i += 1) {
            const pipX = 148 + i * 16;
            const pipY = 83;
            const isAlive = i < gameState.lives;
            ctx.fillStyle = isAlive ? GAME_CONFIG.colors.tungstenGold : 'rgba(137, 164, 194, 0.2)';
            ctx.fillRect(pipX, pipY, 11, 8);
        }

        const activeRing = astrolabeModel.rings[astrolabeModel.selectedRingIndex];
        ctx.fillStyle = GAME_CONFIG.colors.cyan;
        ctx.fillText(
            `RING: ${astrolabeModel.selectedRingIndex + 1}/${astrolabeModel.rings.length} (${activeRing ? activeRing.label : 'N/A'})`,
            42,
            114
        );

        const totalRings = astrolabeModel.rings.length;
        const alignedRatio = totalRings > 0 ? astrolabeModel.alignedCount / totalRings : 0;
        const alignedColor =
            astrolabeModel.alignedCount === totalRings
                ? GAME_CONFIG.colors.alignedGreen
                : astrolabeModel.alignedCount > 0
                    ? GAME_CONFIG.colors.tungstenGold
                    : GAME_CONFIG.colors.textMuted;
        ctx.fillStyle = alignedColor;
        ctx.fillText(`ALIGNED: ${astrolabeModel.alignedCount}/${totalRings}`, 42, 136);
        drawProgressBar(ctx, 148, 128, 92, 6, alignedRatio, alignedColor);

        ctx.textAlign = 'right';
        ctx.fillStyle = GAME_CONFIG.colors.textMuted;
        ctx.fillText(`STATUS: ${gameState.gameStatus}`, width - 42, 48);

        const timeLimit = timerState.limitSeconds > 0
            ? timerState.limitSeconds
            : GAME_CONFIG.initialTimerSeconds;
        const timerRatio = timeLimit > 0
            ? Math.max(0, Math.min(1, gameState.remainingTime / timeLimit))
            : 0;
        const warnLevel = timerState.warningLevel;
        const criticalPulse = 0.6 + 0.4 * Math.sin(renderState.glowPhase * 3);
        const timerColor =
            warnLevel === TIMER_WARNING_LEVEL.EXPIRED || warnLevel === TIMER_WARNING_LEVEL.CRITICAL_10
                ? GAME_CONFIG.colors.warnRed
                : warnLevel === TIMER_WARNING_LEVEL.WARN_30
                    ? '#ff8559'
                    : warnLevel === TIMER_WARNING_LEVEL.WARN_60
                        ? GAME_CONFIG.colors.tungstenGold
                        : GAME_CONFIG.colors.cyan;

        ctx.save();
        if (warnLevel === TIMER_WARNING_LEVEL.CRITICAL_10) {
            ctx.globalAlpha = criticalPulse;
        }
        ctx.fillStyle = timerColor;
        ctx.fillText(`TIMER: ${formatTime(gameState.remainingTime)}`, width - 42, 70);
        drawProgressBar(ctx, width - 208, 62, 54, 6, timerRatio, timerColor);

        if (warnLevel !== TIMER_WARNING_LEVEL.NONE) {
            const warnLabel =
                warnLevel === TIMER_WARNING_LEVEL.EXPIRED
                    ? 'TIMEOUT'
                    : warnLevel === TIMER_WARNING_LEVEL.CRITICAL_10
                        ? 'CRIT <10s'
                        : warnLevel === TIMER_WARNING_LEVEL.WARN_30
                            ? 'WARN <30s'
                            : 'WARN <60s';
            ctx.font = '700 10.5px "Cascadia Code", "Consolas", monospace';
            ctx.textAlign = 'right';
            ctx.fillText(warnLabel, width - 218, 70);
            ctx.font = '600 13px "Cascadia Code", "Consolas", monospace';
        }
        ctx.restore();

        if (timerState.hasTimedOut) {
            ctx.save();
            ctx.font = '700 13px "Cascadia Code", "Consolas", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = GAME_CONFIG.colors.warnRed;
            ctx.shadowColor = GAME_CONFIG.colors.warnRed;
            ctx.shadowBlur = 10;
            ctx.fillText('DAWN EXPIRED — TIME LIMIT REACHED (PRESS R TO RESET)', width * 0.5, 109);
            ctx.restore();
        } else if (gameState.isGameOver) {
            ctx.save();
            ctx.font = '700 13px "Cascadia Code", "Consolas", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = GAME_CONFIG.colors.warnRed;
            ctx.shadowColor = GAME_CONFIG.colors.warnRed;
            ctx.shadowBlur = 10;
            ctx.fillText('CHAMBER FAILURE — GAME OVER (PRESS R TO RESET)', width * 0.5, 109);
            ctx.restore();
        }

        const totalStars = triangulationState.rays.length;
        const bearingRatio = totalStars > 0 ? triangulationState.establishedCount / totalStars : 0;
        const bearingColor = triangulationState.isTriangulated
            ? GAME_CONFIG.colors.alignedGreen
            : triangulationState.establishedCount > 0
                ? GAME_CONFIG.colors.tungstenGold
                : GAME_CONFIG.colors.textMuted;
        ctx.fillStyle = bearingColor;
        ctx.fillText(
            `BEARINGS: ${triangulationState.establishedCount}/${totalStars}`,
            width - 42,
            92
        );
        drawProgressBar(ctx, width - 208, 84, 54, 6, bearingRatio, bearingColor);

        ctx.fillStyle = GAME_CONFIG.colors.textMuted;
        ctx.fillText(
            `${GAME_CONFIG.gameId} // ${GAME_CONFIG.logicalWidth}x${GAME_CONFIG.logicalHeight}`,
            width - 40,
            height - 36
        );

        ctx.restore();
    }

    /**
     * Renders the player statistics panel cleanly inside the left laboratory bay.
     * @param {CanvasRenderingContext2D} ctx
     */
    function drawStatsPanel(ctx) {
        if (!ctx) {
            return;
        }

        const boxX = 38;
        const boxY = 208;
        const boxW = 140;
        const boxH = 284;

        const rows = [
            ['TIME', formatTime(playerStats.totalTimeElapsed), GAME_CONFIG.colors.cyan],
            ['SCORE', String(playerStats.totalScore), GAME_CONFIG.colors.tungstenGold],
            ['ALIGNS', String(playerStats.totalRingAlignments), GAME_CONFIG.colors.textPrimary],
            ['TRIANG', String(playerStats.successfulTriangulations), GAME_CONFIG.colors.textPrimary],
            ['TARGETS', String(playerStats.targetsDetected), GAME_CONFIG.colors.alignedGreen],
            ['HAZARDS', String(playerStats.hazardCollisions), playerStats.hazardCollisions > 0 ? GAME_CONFIG.colors.warnRed : GAME_CONFIG.colors.textMuted],
            ['EMP LCK', String(playerStats.empEncounters), playerStats.empEncounters > 0 ? GAME_CONFIG.colors.tungstenGold : GAME_CONFIG.colors.textMuted],
            ['FAILED', String(playerStats.failedAttempts), playerStats.failedAttempts > 0 ? GAME_CONFIG.colors.warnRed : GAME_CONFIG.colors.textMuted]
        ];

        ctx.save();

        ctx.fillStyle = 'rgba(5, 12, 24, 0.86)';
        ctx.fillRect(boxX, boxY, boxW, boxH);
        ctx.strokeStyle = 'rgba(56, 232, 255, 0.22)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(boxX, boxY, boxW, boxH);

        ctx.fillStyle = GAME_CONFIG.colors.tungstenGold;
        ctx.fillRect(boxX, boxY, boxW, 2);

        ctx.font = '700 10.5px "Cascadia Code", "Consolas", monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = GAME_CONFIG.colors.cyan;
        ctx.fillText('PLAYER STATS', boxX + 10, boxY + 20);

        ctx.strokeStyle = 'rgba(56, 232, 255, 0.14)';
        ctx.beginPath();
        ctx.moveTo(boxX + 8, boxY + 28);
        ctx.lineTo(boxX + boxW - 8, boxY + 28);
        ctx.stroke();

        ctx.font = '600 10.5px "Cascadia Code", "Consolas", monospace';
        for (let i = 0; i < rows.length; i += 1) {
            const [label, value, valueColor] = rows[i];
            const rowY = boxY + 50 + i * 30;

            ctx.textAlign = 'left';
            ctx.fillStyle = GAME_CONFIG.colors.textMuted;
            ctx.fillText(label, boxX + 10, rowY);

            ctx.textAlign = 'right';
            ctx.fillStyle = valueColor;
            ctx.fillText(value, boxX + boxW - 10, rowY);
        }

        ctx.restore();
    }

    /**
     * Renders short transient score/penalty feedback banner at top-center.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} width
     */
    function drawHudFeedback(ctx, width) {
        if (!ctx || hudFeedback.timer <= 0 || !hudFeedback.text) {
            return;
        }

        const alpha = Math.max(0, Math.min(1, hudFeedback.timer / 0.6));
        const centerX = width * 0.5;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = '700 12px "Cascadia Code", "Consolas", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = hudFeedback.color;
        ctx.shadowColor = hudFeedback.color;
        ctx.shadowBlur = 8;
        ctx.fillText(hudFeedback.text, centerX, 74);
        ctx.restore();
    }

    /**
     * Renders the interactive optical aperture window on the chamber canvas (Level 5+).
     * Shows sealed, outside-region, aligned-ready, and confirmed lock visual states.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} glowIntensity
     */
    function drawApertureZone(ctx, glowIntensity) {
        if (!ctx || !apertureState.enabled || !Number.isFinite(apertureState.x) || !Number.isFinite(apertureState.y)) {
            return;
        }

        const { x, y, radius, isActive, isAligned, isConfirmed } = apertureState;
        const ringColor = isConfirmed
            ? GAME_CONFIG.colors.alignedGreen
            : isAligned
                ? GAME_CONFIG.colors.alignedGreen
                : isActive
                    ? GAME_CONFIG.colors.tungstenGold
                    : 'rgba(137, 164, 194, 0.45)';

        ctx.save();
        ctx.translate(x, y);

        // Outer optical iris housing
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = isAligned || isConfirmed ? 2.2 : 1.5;
        if (!isActive) {
            ctx.setLineDash([4, 4]);
        }
        if (isActive) {
            ctx.shadowColor = ringColor;
            ctx.shadowBlur = isAligned ? 12 + glowIntensity * 6 : 6;
        }
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, TWO_PI);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.shadowBlur = 0;

        // Corner iris brackets
        const b = radius + 6;
        ctx.strokeStyle = isActive ? ringColor : 'rgba(137, 164, 194, 0.3)';
        ctx.lineWidth = 1.4;
        for (let i = 0; i < 4; i += 1) {
            ctx.save();
            ctx.rotate((i * Math.PI) / 2);
            ctx.beginPath();
            ctx.moveTo(b - 5, -b);
            ctx.lineTo(b, -b);
            ctx.lineTo(b, -b + 5);
            ctx.stroke();
            ctx.restore();
        }

        // Crosshair ticks when active
        if (isActive && !isConfirmed) {
            ctx.strokeStyle = isAligned ? 'rgba(61, 255, 158, 0.7)' : 'rgba(255, 190, 77, 0.45)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(-radius + 4, 0);
            ctx.lineTo(-4, 0);
            ctx.moveTo(4, 0);
            ctx.lineTo(radius - 4, 0);
            ctx.moveTo(0, -radius + 4);
            ctx.lineTo(0, -4);
            ctx.moveTo(0, 4);
            ctx.lineTo(0, radius - 4);
            ctx.stroke();
        }

        ctx.font = '700 9.5px "Cascadia Code", "Consolas", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = ringColor;
        const caption = isConfirmed
            ? 'OPTICAL LOCKED'
            : isAligned
                ? 'APERTURE READY [E]'
                : isActive
                    ? 'APERTURE WINDOW'
                    : 'APERTURE SEALED';
        ctx.fillText(caption, 0, radius + 18);

        ctx.restore();
    }

    /**
     * Renders the optical aperture calibration HUD card in the right chamber bay (Level 5+).
     * @param {CanvasRenderingContext2D} ctx
     */
    function drawApertureHud(ctx) {
        if (!ctx || !apertureState.enabled) {
            apertureState.confirmButtonRect = null;
            return;
        }

        const compact = thermalState.enabled;
        const boxX = compact ? 988 : 1004;
        const boxY = compact ? 194 : 208;
        const boxW = compact ? 174 : 158;
        const boxH = compact ? 74 : 122;
        const { status, isActive, isAligned, isConfirmed, distanceFromCentroid, radius } = apertureState;

        const statusColor = isConfirmed || isAligned
            ? GAME_CONFIG.colors.alignedGreen
            : status === APERTURE_STATUS.OUTSIDE
                ? GAME_CONFIG.colors.warnRed
                : isActive
                    ? GAME_CONFIG.colors.tungstenGold
                    : GAME_CONFIG.colors.textMuted;

        ctx.save();

        ctx.fillStyle = 'rgba(5, 12, 24, 0.84)';
        ctx.fillRect(boxX, boxY, boxW, boxH);
        ctx.strokeStyle = isAligned || isConfirmed
            ? 'rgba(61, 255, 158, 0.48)'
            : status === APERTURE_STATUS.OUTSIDE
                ? 'rgba(255, 107, 87, 0.45)'
                : 'rgba(56, 232, 255, 0.22)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(boxX, boxY, boxW, boxH);

        ctx.fillStyle = statusColor;
        ctx.fillRect(boxX + boxW - 3, boxY, 3, boxH);

        ctx.font = '700 10.5px "Cascadia Code", "Consolas", monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = GAME_CONFIG.colors.cyan;
        ctx.fillText('APERTURE', boxX + 10, boxY + 20);

        ctx.textAlign = 'right';
        ctx.fillStyle = statusColor;
        ctx.fillText(status, boxX + boxW - 10, boxY + 20);

        ctx.textAlign = 'left';
        ctx.font = '600 10px "Cascadia Code", "Consolas", monospace';
        ctx.fillStyle = GAME_CONFIG.colors.textPrimary;
        const detail = isConfirmed
            ? 'Optical Lock Confirmed'
            : isAligned
                ? `Centered (${Math.round(distanceFromCentroid)}px/${radius}px)`
                : !isActive
                    ? (compact ? 'Sealed: Stabilize & Align' : 'Sealed: Align 3 Rings')
                    : Number.isFinite(distanceFromCentroid)
                        ? `Outside: ${Math.round(distanceFromCentroid)}px/${radius}px`
                        : 'Awaiting Convergence';
        ctx.fillText(detail, boxX + 10, boxY + (compact ? 40 : 42));

        const alignRatio = isConfirmed || isAligned
            ? 1
            : isActive && Number.isFinite(distanceFromCentroid)
                ? Math.max(0, Math.min(1, 1 - (distanceFromCentroid - radius) / 80))
                : 0;
        drawProgressBar(ctx, boxX + 10, boxY + (compact ? 52 : 54), boxW - 20, 6, alignRatio, statusColor);

        if (compact) {
            apertureState.confirmButtonRect = null;
        } else if (isAligned && !isConfirmed && isGameplayActive() && !areControlsLocked()) {
            const btnRect = { x: boxX + 10, y: boxY + 76, width: boxW - 20, height: 30 };
            apertureState.confirmButtonRect = btnRect;
            const hovered = apertureState.isConfirmHovered;

            ctx.fillStyle = hovered ? 'rgba(61, 255, 158, 0.28)' : 'rgba(12, 42, 40, 0.92)';
            ctx.fillRect(btnRect.x, btnRect.y, btnRect.width, btnRect.height);
            ctx.strokeStyle = hovered ? GAME_CONFIG.colors.tungstenGold : GAME_CONFIG.colors.alignedGreen;
            ctx.lineWidth = hovered ? 1.8 : 1.3;
            ctx.strokeRect(btnRect.x, btnRect.y, btnRect.width, btnRect.height);

            ctx.textAlign = 'center';
            ctx.font = '700 10.5px "Cascadia Code", "Consolas", monospace';
            ctx.fillStyle = hovered ? GAME_CONFIG.colors.tungstenCore : GAME_CONFIG.colors.alignedGreen;
            ctx.fillText('CONFIRM LOCK [E]', btnRect.x + btnRect.width * 0.5, btnRect.y + 19);
        } else {
            apertureState.confirmButtonRect = null;
            ctx.textAlign = 'left';
            ctx.font = '500 9.5px "Cascadia Code", "Consolas", monospace';
            ctx.fillStyle = GAME_CONFIG.colors.textMuted;
            ctx.fillText(
                isConfirmed
                    ? 'Beam Synchronized'
                    : areControlsLocked()
                        ? 'EMP Lock Active'
                        : isActive
                            ? 'Converge Inside Ring'
                            : 'Step 1: Calibrate Rings',
                boxX + 10,
                boxY + 95
            );
        }

        ctx.restore();
    }

    /**
     * Draws a subtle concentric central thermal gauge arc around the astrolabe frame (Level 6+).
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} centerX
     * @param {number} centerY
     * @param {number} outerRadius
     * @param {number} glowIntensity
     */
    function drawCentralThermalGauge(ctx, centerX, centerY, outerRadius, glowIntensity) {
        if (!ctx || !thermalState.enabled) {
            return;
        }

        const cfg = getLevelThermalConfig(gameState.currentLevel);
        if (!cfg) {
            return;
        }

        const ratio = Math.max(
            0,
            Math.min(1, (thermalState.temperature - cfg.minTemp) / Math.max(1, cfg.maxTemp - cfg.minTemp))
        );
        const gaugeR = outerRadius + 8;
        const startAngle = Math.PI * 0.75;
        const spanAngle = Math.PI * 1.5;
        const endAngle = startAngle + spanAngle * ratio;

        const gaugeColor =
            thermalState.status === THERMAL_STATUS.OVERHEATED ||
            thermalState.status === THERMAL_STATUS.CRITICAL
                ? GAME_CONFIG.colors.warnRed
                : thermalState.status === THERMAL_STATUS.WARNING
                    ? GAME_CONFIG.colors.tungstenGold
                    : GAME_CONFIG.colors.alignedGreen;

        ctx.save();
        ctx.strokeStyle = 'rgba(137, 164, 194, 0.16)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(centerX, centerY, gaugeR, startAngle, startAngle + spanAngle);
        ctx.stroke();

        ctx.strokeStyle = gaugeColor;
        ctx.lineWidth = 4;
        ctx.shadowColor = gaugeColor;
        ctx.shadowBlur = thermalState.status === THERMAL_STATUS.OVERHEATED ? 12 + glowIntensity * 4 : 6;
        ctx.beginPath();
        ctx.arc(centerX, centerY, gaugeR, startAngle, endAngle);
        ctx.stroke();
        ctx.restore();
    }

    /**
     * Renders the interactive thermal monitor panel in the right chamber bay (Level 6+).
     * Shows chamber temperature, stabilization timer, individual anode temps, coolant, and buttons.
     * @param {CanvasRenderingContext2D} ctx
     */
    function drawThermalHud(ctx) {
        if (!ctx || !thermalState.enabled) {
            thermalState.ventButtonRect = null;
            thermalState.confirmButtonRect = null;
            return;
        }

        const cfg = getLevelThermalConfig(gameState.currentLevel);
        if (!cfg) {
            return;
        }

        const readyToConfirm =
            thermalState.isStabilized &&
            thermalState.isSafe &&
            !thermalState.isLockConfirmed &&
            astrolabeModel.isPuzzleCompleted &&
            astrolabeModel.alignedCount === astrolabeModel.rings.length &&
            triangulationState.isTriangulated &&
            (!apertureState.enabled || (apertureState.isActive && apertureState.isAligned)) &&
            isGameplayActive() &&
            !areControlsLocked();

        const hasApertureCard = apertureState.enabled;
        const boxX = 988;
        const boxY = hasApertureCard ? 274 : 200;
        const boxW = 174;
        const boxH = hasApertureCard ? 240 : (readyToConfirm ? 268 : 238);

        const statusColor =
            thermalState.status === THERMAL_STATUS.OVERHEATED ||
            thermalState.status === THERMAL_STATUS.CRITICAL
                ? GAME_CONFIG.colors.warnRed
                : thermalState.status === THERMAL_STATUS.WARNING
                    ? GAME_CONFIG.colors.tungstenGold
                    : GAME_CONFIG.colors.alignedGreen;

        ctx.save();

        ctx.fillStyle = 'rgba(5, 12, 24, 0.88)';
        ctx.fillRect(boxX, boxY, boxW, boxH);
        ctx.strokeStyle =
            thermalState.status === THERMAL_STATUS.OVERHEATED ||
            thermalState.status === THERMAL_STATUS.CRITICAL
                ? 'rgba(255, 107, 87, 0.5)'
                : thermalState.isSafe
                    ? 'rgba(61, 255, 158, 0.42)'
                    : 'rgba(255, 190, 77, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(boxX, boxY, boxW, boxH);

        ctx.fillStyle = statusColor;
        ctx.fillRect(boxX + boxW - 3, boxY, 3, boxH);

        ctx.font = '700 10.5px "Cascadia Code", "Consolas", monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = GAME_CONFIG.colors.cyan;
        ctx.fillText('THERMAL', boxX + 10, boxY + 19);

        ctx.textAlign = 'right';
        ctx.fillStyle = statusColor;
        ctx.fillText(thermalState.status, boxX + boxW - 10, boxY + 19);

        // Central gauge reading & bar
        ctx.textAlign = 'left';
        ctx.font = '600 10px "Cascadia Code", "Consolas", monospace';
        ctx.fillStyle = GAME_CONFIG.colors.textPrimary;
        ctx.fillText(
            `CHAMBER: ${Math.round(thermalState.temperature)}°C / <=${cfg.safeThreshold}°C`,
            boxX + 10,
            boxY + 38,
            boxW - 20
        );
        const tempRatio = (thermalState.temperature - cfg.minTemp) / Math.max(1, cfg.maxTemp - cfg.minTemp);
        drawProgressBar(ctx, boxX + 10, boxY + 46, boxW - 20, 6, tempRatio, statusColor);

        // Stabilization hold progress
        ctx.fillStyle = thermalState.isStabilized ? GAME_CONFIG.colors.alignedGreen : GAME_CONFIG.colors.textMuted;
        const stabText = thermalState.isStabilized
            ? 'STAB: COMPLETE'
            : `STAB: ${thermalState.stabilizationTimer.toFixed(1)}/${thermalState.requiredHoldSeconds.toFixed(1)}s`;
        ctx.fillText(stabText, boxX + 10, boxY + 69);
        const stabRatio = thermalState.requiredHoldSeconds > 0
            ? thermalState.stabilizationTimer / thermalState.requiredHoldSeconds
            : 0;
        drawProgressBar(
            ctx,
            boxX + 10,
            boxY + 76,
            boxW - 20,
            5,
            thermalState.isStabilized ? 1 : stabRatio,
            thermalState.isStabilized ? GAME_CONFIG.colors.alignedGreen : GAME_CONFIG.colors.cyan
        );

        // Individual anode temperatures
        ctx.fillStyle = GAME_CONFIG.colors.textMuted;
        ctx.font = '600 9.5px "Cascadia Code", "Consolas", monospace';
        for (let i = 0; i < anodeHazardState.anodes.length; i += 1) {
            const anode = anodeHazardState.anodes[i];
            const rowY = boxY + 99 + i * 16;
            const aColor = anode.temperature >= cfg.overheatThreshold || anode.temperature >= cfg.criticalThreshold
                ? GAME_CONFIG.colors.warnRed
                : anode.temperature > cfg.safeThreshold
                    ? GAME_CONFIG.colors.tungstenGold
                    : GAME_CONFIG.colors.alignedGreen;
            ctx.textAlign = 'left';
            ctx.fillStyle = GAME_CONFIG.colors.textMuted;
            ctx.fillText(anode.id, boxX + 10, rowY);
            ctx.textAlign = 'right';
            ctx.fillStyle = aColor;
            ctx.fillText(`${Math.round(anode.temperature)}°C`, boxX + boxW - 10, rowY);
        }

        // Coolant resource & cooldown
        const coolantRatio = thermalState.coolantMax > 0 ? thermalState.coolant / thermalState.coolantMax : 0;
        ctx.textAlign = 'left';
        ctx.fillStyle = GAME_CONFIG.colors.cyan;
        ctx.fillText(`COOLANT: ${Math.round(thermalState.coolant)}%`, boxX + 10, boxY + 153);
        ctx.textAlign = 'right';
        ctx.fillStyle = thermalState.coolantCooldown > 0 ? GAME_CONFIG.colors.tungstenGold : GAME_CONFIG.colors.alignedGreen;
        ctx.fillText(
            thermalState.coolantCooldown > 0 ? `CD ${thermalState.coolantCooldown.toFixed(1)}s` : 'READY',
            boxX + boxW - 10,
            boxY + 153
        );
        drawProgressBar(ctx, boxX + 10, boxY + 160, boxW - 20, 6, coolantRatio, GAME_CONFIG.colors.cyan);

        // Interactive Vent Coolant button
        if (isGameplayActive() && !isChallengeConcluded()) {
            const vRect = { x: boxX + 10, y: boxY + 178, width: boxW - 20, height: 26 };
            thermalState.ventButtonRect = vRect;
            const canVent = thermalState.coolantCooldown <= 0 && thermalState.coolant >= cfg.coolantCost;
            const vHovered = thermalState.isVentHovered && canVent;

            ctx.fillStyle = !canVent
                ? 'rgba(13, 27, 51, 0.55)'
                : vHovered
                    ? 'rgba(56, 232, 255, 0.28)'
                    : 'rgba(10, 34, 58, 0.92)';
            ctx.fillRect(vRect.x, vRect.y, vRect.width, vRect.height);
            ctx.strokeStyle = !canVent
                ? 'rgba(137, 164, 194, 0.3)'
                : vHovered
                    ? GAME_CONFIG.colors.tungstenGold
                    : GAME_CONFIG.colors.cyan;
            ctx.lineWidth = vHovered ? 1.6 : 1.2;
            ctx.strokeRect(vRect.x, vRect.y, vRect.width, vRect.height);

            ctx.textAlign = 'center';
            ctx.font = '700 10px "Cascadia Code", "Consolas", monospace';
            ctx.fillStyle = !canVent ? GAME_CONFIG.colors.textMuted : GAME_CONFIG.colors.textPrimary;
            ctx.fillText('VENT COOLANT [C]', vRect.x + vRect.width * 0.5, vRect.y + 17);
        } else {
            thermalState.ventButtonRect = null;
        }

        // Optional Confirm Lock button when Objective 3/4 conditions are satisfied
        if (readyToConfirm) {
            const cRect = { x: boxX + 10, y: boxY + (hasApertureCard ? 208 : 214), width: boxW - 20, height: 26 };
            thermalState.confirmButtonRect = cRect;
            const cHovered = thermalState.isConfirmHovered;

            ctx.fillStyle = cHovered ? 'rgba(61, 255, 158, 0.28)' : 'rgba(12, 42, 40, 0.92)';
            ctx.fillRect(cRect.x, cRect.y, cRect.width, cRect.height);
            ctx.strokeStyle = cHovered ? GAME_CONFIG.colors.tungstenGold : GAME_CONFIG.colors.alignedGreen;
            ctx.lineWidth = cHovered ? 1.8 : 1.3;
            ctx.strokeRect(cRect.x, cRect.y, cRect.width, cRect.height);

            ctx.textAlign = 'center';
            ctx.font = '700 10.5px "Cascadia Code", "Consolas", monospace';
            ctx.fillStyle = cHovered ? GAME_CONFIG.colors.tungstenCore : GAME_CONFIG.colors.alignedGreen;
            ctx.fillText('CONFIRM LOCK [E]', cRect.x + cRect.width * 0.5, cRect.y + 17);
        } else {
            thermalState.confirmButtonRect = null;
            ctx.textAlign = 'left';
            ctx.font = '500 9.5px "Cascadia Code", "Consolas", monospace';
            ctx.fillStyle = GAME_CONFIG.colors.textMuted;
            ctx.fillText(
                thermalState.isLockConfirmed
                    ? 'Thermal Lock Confirmed'
                    : !thermalState.isStabilized
                        ? `Hold <=${cfg.safeThreshold}°C for ${thermalState.requiredHoldSeconds.toFixed(1)}s`
                        : !astrolabeModel.isPuzzleCompleted
                            ? 'Step 2: Calibrate Rings'
                            : apertureState.enabled && !apertureState.isAligned
                                ? 'Step 3: Align Aperture'
                                : !thermalState.isSafe
                                    ? `Cool <=${cfg.safeThreshold}°C to Lock`
                                    : 'Converge Bearings',
                boxX + 10,
                boxY + 224
            );
        }

        ctx.restore();
    }

    /**
     * Master HUD renderer organizing objective, hazard, EMP, stats, and telemetry panels.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} width
     */
    function drawHud(ctx, width) {
        drawObjectives(ctx);
        drawEmpHud(ctx);
        drawAnodeHud(ctx);
        drawApertureHud(ctx);
        drawThermalHud(ctx);
        drawStatsPanel(ctx);
        drawCanvasTelemetry();
        drawHudFeedback(ctx, width);
    }

    /**
     * Draws electrical pulse waves, subtle interference, and EMP alert banners.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} width
     * @param {number} height
     * @param {number} glowIntensity
     */
    function drawEmpEffects(ctx, width, height, glowIntensity) {
        if (!ctx || empState.status === EMP_STATUS.INACTIVE || gameState.isGameOver || timerState.hasTimedOut) {
            return;
        }

        const metrics = getEnvironmentMetrics(width, height);
        const { centerX, centerY, chamberRadius } = metrics;
        const outerRadius = astrolabeModel.outerRadius;
        const pulseNorm = (empState.pulsePhase * 0.35) % 1;

        ctx.save();

        if (empState.status === EMP_STATUS.WARNING) {
            const flash = 0.5 + 0.5 * Math.sin(empState.pulsePhase * 2.5);
            ctx.strokeStyle = `rgba(255, 190, 77, ${0.35 + flash * 0.45})`;
            ctx.lineWidth = 3;
            ctx.setLineDash([12, 8]);
            ctx.beginPath();
            ctx.arc(centerX, centerY, outerRadius + 14, 0, TWO_PI);
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.font = '700 15px "Cascadia Code", "Consolas", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = GAME_CONFIG.colors.tungstenGold;
            ctx.shadowColor = GAME_CONFIG.colors.tungstenGold;
            ctx.shadowBlur = 10;
            ctx.fillText(
                `EMP WARNING — SURGE IN ${empState.stateTimer.toFixed(1)}s`,
                centerX,
                centerY - outerRadius - 22
            );
        } else if (empState.status === EMP_STATUS.ACTIVE) {
            // Temporary subtle electromagnetic interference glow and scanlines
            const screenFlash = 0.05 + glowIntensity * 0.04;
            ctx.fillStyle = `rgba(56, 232, 255, ${screenFlash})`;
            ctx.fillRect(0, 0, width, height);

            ctx.fillStyle = 'rgba(255, 107, 87, 0.04)';
            for (let y = 24; y < height - 24; y += 16) {
                ctx.fillRect(24, y, width - 48, 2);
            }

            // Expanding electrical energy wave around the astrolabe
            const waveR = 32 + pulseNorm * (chamberRadius + 26);
            ctx.strokeStyle = `rgba(56, 232, 255, ${(1 - pulseNorm) * 0.72})`;
            ctx.lineWidth = 2.6;
            ctx.shadowColor = GAME_CONFIG.colors.cyan;
            ctx.shadowBlur = 14;
            ctx.beginPath();
            ctx.arc(centerX, centerY, waveR, 0, TWO_PI);
            ctx.stroke();

            // Secondary coral/cyan crackling electric arc segments around the outer housing
            for (let i = 0; i < 6; i += 1) {
                const baseAngle = empState.pulsePhase * 0.8 + (i * TWO_PI) / 6;
                const arcR = outerRadius + 10 + (i % 2) * 5;
                ctx.strokeStyle = i % 2 === 0 ? GAME_CONFIG.colors.cyan : GAME_CONFIG.colors.warnRed;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(centerX, centerY, arcR, baseAngle, baseAngle + 0.34);
                ctx.stroke();
            }

            ctx.font = '700 15px "Cascadia Code", "Consolas", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = GAME_CONFIG.colors.warnRed;
            ctx.shadowColor = GAME_CONFIG.colors.warnRed;
            ctx.shadowBlur = 12;
            ctx.fillText(
                `SYSTEM LOCKED — CONTROLS DISABLED (${empState.stateTimer.toFixed(1)}s)`,
                centerX,
                centerY - outerRadius - 22
            );
        } else if (empState.status === EMP_STATUS.RECOVERY) {
            const fade = empState.stateDuration > 0
                ? empState.stateTimer / empState.stateDuration
                : 0;
            ctx.strokeStyle = `rgba(61, 255, 158, ${0.45 * fade})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(centerX, centerY, outerRadius + 12, 0, TWO_PI);
            ctx.stroke();

            ctx.font = '700 15px "Cascadia Code", "Consolas", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = GAME_CONFIG.colors.alignedGreen;
            ctx.shadowColor = GAME_CONFIG.colors.alignedGreen;
            ctx.shadowBlur = 10;
            ctx.fillText('EMP RECOVERY — CONTROLS RESTORED', centerX, centerY - outerRadius - 22);
        }

        ctx.restore();
    }

    /**
     * Renders the EMP hazard status panel at bottom-right without overlapping existing HUD.
     * @param {CanvasRenderingContext2D} ctx
     */
    function drawEmpHud(ctx) {
        if (!ctx) {
            return;
        }

        const boxX = 916;
        const boxY = 556;
        const boxW = 248;
        const boxH = 80;
        const status = empState.status;

        const statusLabel =
            status === EMP_STATUS.ACTIVE
                ? 'LOCKED'
                : status === EMP_STATUS.WARNING
                    ? 'WARNING'
                    : status === EMP_STATUS.RECOVERY
                        ? 'RECOVERY'
                        : 'STANDBY';

        const statusColor =
            status === EMP_STATUS.ACTIVE
                ? GAME_CONFIG.colors.warnRed
                : status === EMP_STATUS.WARNING
                    ? GAME_CONFIG.colors.tungstenGold
                    : status === EMP_STATUS.RECOVERY
                        ? GAME_CONFIG.colors.alignedGreen
                        : GAME_CONFIG.colors.textMuted;

        ctx.save();

        ctx.fillStyle = 'rgba(5, 12, 24, 0.78)';
        ctx.fillRect(boxX, boxY, boxW, boxH);
        ctx.strokeStyle =
            status === EMP_STATUS.ACTIVE
                ? 'rgba(255, 107, 87, 0.52)'
                : status === EMP_STATUS.WARNING
                    ? 'rgba(255, 190, 77, 0.45)'
                    : 'rgba(56, 232, 255, 0.22)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(boxX, boxY, boxW, boxH);

        ctx.fillStyle = statusColor;
        ctx.fillRect(boxX + boxW - 3, boxY, 3, boxH);

        ctx.font = '700 11px "Cascadia Code", "Consolas", monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = GAME_CONFIG.colors.cyan;
        ctx.fillText('EMP MONITOR', boxX + 12, boxY + 20);

        ctx.textAlign = 'right';
        ctx.fillStyle = statusColor;
        ctx.fillText(statusLabel, boxX + boxW - 12, boxY + 20);

        ctx.textAlign = 'left';
        ctx.font = '500 11px "Cascadia Code", "Consolas", monospace';
        ctx.fillStyle = status === EMP_STATUS.INACTIVE
            ? GAME_CONFIG.colors.textMuted
            : GAME_CONFIG.colors.textPrimary;

        const detailText =
            status === EMP_STATUS.WARNING
                ? `EMP WARNING: ${empState.stateTimer.toFixed(1)}s`
                : status === EMP_STATUS.ACTIVE
                    ? `SYSTEM LOCKED: ${empState.stateTimer.toFixed(1)}s`
                    : status === EMP_STATUS.RECOVERY
                        ? `Controls Restoring: ${empState.stateTimer.toFixed(1)}s`
                        : 'Grid Nominal // Controls Free';
        ctx.fillText(detailText, boxX + 12, boxY + 44);

        // Progress bar for active EMP phase
        const barX = boxX + 12;
        const barY = boxY + 58;
        const barW = boxW - 24;
        const barH = 6;
        let fillRatio = 0;
        if (status !== EMP_STATUS.INACTIVE && empState.stateDuration > 0) {
            fillRatio = Math.max(0, Math.min(1, empState.stateTimer / empState.stateDuration));
        }

        ctx.fillStyle = 'rgba(13, 27, 51, 0.9)';
        ctx.fillRect(barX, barY, barW, barH);
        if (fillRatio > 0) {
            ctx.fillStyle = statusColor;
            ctx.fillRect(barX, barY, Math.round(barW * fillRatio), barH);
        }

        ctx.restore();
    }

    /**
     * Draws glass anode hazard tubes around the astrolabe with progressive heat, critical,
     * cooldown, and post-penalty invulnerability visual effects.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} glowIntensity
     */
    function drawAnodeHazards(ctx, glowIntensity) {
        if (!ctx) {
            return;
        }

        const cfg = GAME_CONFIG.anodes;
        const anodes = anodeHazardState.anodes;

        ctx.save();

        for (let i = 0; i < anodes.length; i += 1) {
            const anode = anodes[i];
            if (!Number.isFinite(anode.x) || !Number.isFinite(anode.y)) {
                continue;
            }

            const isCritical = anode.status === ANODE_STATUS.CRITICAL;
            const isHeating = anode.status === ANODE_STATUS.HEATING;
            const isCooldown = anode.status === ANODE_STATUS.COOLDOWN;

            const coreColor = isCritical
                ? GAME_CONFIG.colors.warnRed
                : isHeating
                    ? GAME_CONFIG.colors.tungstenGold
                    : isCooldown
                        ? GAME_CONFIG.colors.cyan
                        : 'rgba(114, 182, 201, 0.72)';

            ctx.save();
            ctx.translate(anode.x, anode.y);

            // Critical hazard danger zone boundary
            if (isCritical) {
                const pulse = 0.5 + 0.5 * Math.sin(renderState.glowPhase * 3.5);
                ctx.strokeStyle = `rgba(255, 107, 87, ${0.42 + pulse * 0.4})`;
                ctx.lineWidth = 1.6;
                ctx.setLineDash([4, 4]);
                ctx.beginPath();
                ctx.arc(0, 0, cfg.hazardRadius, 0, TWO_PI);
                ctx.stroke();
                ctx.setLineDash([]);
            } else if (isCooldown) {
                // Cooling vapor ring
                ctx.strokeStyle = `rgba(56, 232, 255, ${0.28 + glowIntensity * 0.16})`;
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.arc(0, 0, 17 + glowIntensity * 2, 0, TWO_PI);
                ctx.stroke();
            }

            // Progressive thermal bloom scaled by heatLevel
            if (anode.heatLevel > 0.05) {
                const bloomR = 14 + anode.heatLevel * 18;
                const bloom = ctx.createRadialGradient(0, 0, 2, 0, 0, bloomR);
                if (isCritical) {
                    bloom.addColorStop(0, `rgba(255, 130, 96, ${0.48 + glowIntensity * 0.22})`);
                    bloom.addColorStop(0.55, 'rgba(255, 107, 87, 0.2)');
                    bloom.addColorStop(1, 'rgba(255, 107, 87, 0)');
                } else if (isCooldown) {
                    bloom.addColorStop(0, 'rgba(56, 232, 255, 0.26)');
                    bloom.addColorStop(1, 'rgba(56, 232, 255, 0)');
                } else {
                    bloom.addColorStop(0, `rgba(255, 190, 77, ${0.18 + anode.heatLevel * 0.3})`);
                    bloom.addColorStop(1, 'rgba(255, 190, 77, 0)');
                }

                ctx.fillStyle = bloom;
                ctx.beginPath();
                ctx.arc(0, 0, bloomR, 0, TWO_PI);
                ctx.fill();
            }

            // Glass vacuum anode tube housing (oriented radially)
            ctx.save();
            ctx.rotate(anode.orbitAngle);

            ctx.fillStyle = 'rgba(6, 16, 32, 0.88)';
            ctx.strokeStyle = isCritical
                ? GAME_CONFIG.colors.warnRed
                : 'rgba(137, 164, 194, 0.65)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.roundRect
                ? ctx.roundRect(-11, -7, 22, 14, 5)
                : ctx.rect(-11, -7, 22, 14);
            ctx.fill();
            ctx.stroke();

            // Metallic anode end-caps
            ctx.fillStyle = '#89a4c2';
            ctx.fillRect(-12, -5, 3, 10);
            ctx.fillRect(9, -5, 3, 10);

            // Inner glowing filament rod
            ctx.strokeStyle = coreColor;
            ctx.lineWidth = 2.4;
            ctx.shadowColor = coreColor;
            ctx.shadowBlur = isCritical ? 12 : 4 + anode.heatLevel * 8;
            ctx.beginPath();
            ctx.moveTo(-6, 0);
            ctx.lineTo(6, 0);
            ctx.stroke();
            ctx.shadowBlur = 0;

            ctx.restore();

            // Temperature & warning badge below anode tube
            ctx.font = '600 9.5px "Cascadia Code", "Consolas", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = coreColor;
            const tempText = isCritical
                ? `! ${anode.id} CRIT`
                : isCooldown
                    ? `${anode.id} COOL`
                    : `${anode.id} ${Math.round(anode.temperature)}°C`;
            ctx.fillText(tempText, 0, 20);

            ctx.restore();
        }

        // Active ring collision boundary ring (drawn when any anode is hot/critical)
        if (anodeHazardState.criticalCount > 0 || anodeHazardState.invulnerabilityTimer > 0) {
            const activeRing = astrolabeModel.rings[astrolabeModel.selectedRingIndex];
            if (activeRing && Number.isFinite(activeRing.radius)) {
                const notchWorldAngle = normalizeAngle(activeRing.angle + activeRing.pointerOffset);
                const nx = astrolabeModel.centerX + Math.cos(notchWorldAngle) * activeRing.radius;
                const ny = astrolabeModel.centerY + Math.sin(notchWorldAngle) * activeRing.radius;

                if (anodeHazardState.invulnerabilityTimer > 0) {
                    ctx.strokeStyle = `rgba(56, 232, 255, ${0.45 + glowIntensity * 0.35})`;
                    ctx.lineWidth = 1.8;
                    ctx.setLineDash([4, 3]);
                    ctx.beginPath();
                    ctx.arc(nx, ny, 16, 0, TWO_PI);
                    ctx.stroke();
                    ctx.setLineDash([]);
                } else {
                    ctx.strokeStyle = 'rgba(255, 190, 77, 0.5)';
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.arc(nx, ny, 6, 0, TWO_PI);
                    ctx.stroke();
                }
            }
        }

        // Top-center proximity warning banner when near a hot/critical anode (and EMP banner inactive)
        if (
            anodeHazardState.nearCriticalAnode &&
            empState.status === EMP_STATUS.INACTIVE &&
            !missionState.targetDetected &&
            !astrolabeModel.isPuzzleCompleted
        ) {
            const warnAnode = anodeHazardState.nearCriticalAnode;
            ctx.font = '700 13px "Cascadia Code", "Consolas", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = warnAnode.status === ANODE_STATUS.CRITICAL
                ? GAME_CONFIG.colors.warnRed
                : GAME_CONFIG.colors.tungstenGold;
            ctx.fillText(
                `THERMAL WARNING — NEAR ${warnAnode.id} (${warnAnode.status})`,
                astrolabeModel.centerX,
                astrolabeModel.centerY - astrolabeModel.outerRadius - 22
            );
        }

        ctx.restore();
    }

    /**
     * Renders the glass anode thermal summary badge beneath the top-right telemetry card
     * without overlapping existing HUD or side instrument bays.
     * @param {CanvasRenderingContext2D} ctx
     */
    function drawAnodeHud(ctx) {
        if (!ctx) {
            return;
        }

        const boxX = 946;
        const boxY = 114;
        const boxW = 216;
        const boxH = 38;
        const critCount = anodeHazardState.criticalCount;
        const totalAnodes = anodeHazardState.anodes.length;
        const isInvuln = anodeHazardState.invulnerabilityTimer > 0;
        const hasNear = Boolean(anodeHazardState.nearCriticalAnode);

        const accentColor =
            critCount > 0
                ? GAME_CONFIG.colors.warnRed
                : isInvuln
                    ? GAME_CONFIG.colors.cyan
                    : GAME_CONFIG.colors.textMuted;

        ctx.save();

        ctx.fillStyle = 'rgba(5, 12, 24, 0.72)';
        ctx.fillRect(boxX, boxY, boxW, boxH);
        ctx.strokeStyle = critCount > 0 ? 'rgba(255, 107, 87, 0.45)' : 'rgba(56, 232, 255, 0.16)';
        ctx.lineWidth = 1;
        ctx.strokeRect(boxX, boxY, boxW, boxH);

        ctx.font = '700 11px "Cascadia Code", "Consolas", monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = critCount > 0 ? GAME_CONFIG.colors.warnRed : GAME_CONFIG.colors.tungstenGold;
        ctx.fillText(`ANODES CRIT: ${critCount}/${totalAnodes}`, boxX + 10, boxY + 15);

        ctx.font = '500 10px "Cascadia Code", "Consolas", monospace';
        ctx.fillStyle = accentColor;
        const subText = isInvuln
            ? `THERMAL SHIELD: ${anodeHazardState.invulnerabilityTimer.toFixed(1)}s`
            : hasNear
                ? `PROXIMITY: ${anodeHazardState.nearCriticalAnode.id}`
                : 'Glass Anodes Monitored';
        ctx.fillText(subText, boxX + 10, boxY + 30);

        ctx.restore();
    }

    /**
     * Computes button rectangles for Victory and Game Over screens.
     * @param {number} width
     * @param {number} height
     * @param {boolean} hasNextLevelButton
     * @returns {{restartRect: Object, nextRect: Object|null}}
     */
    function getEndScreenButtonRects(width, height, hasNextLevelButton) {
        const panelH = 360;
        const panelY = Math.round((height - panelH) * 0.5);
        const btnY = panelY + panelH - 74;
        const btnH = 38;
        const centerX = Math.round(width * 0.5);

        if (hasNextLevelButton) {
            const btnW = 192;
            return {
                restartRect: { x: centerX - btnW - 10, y: btnY, width: btnW, height: btnH },
                nextRect: { x: centerX + 10, y: btnY, width: btnW, height: btnH }
            };
        }

        const singleW = 220;
        return {
            restartRect: { x: Math.round((width - singleW) * 0.5), y: btnY, width: singleW, height: btnH },
            nextRect: null
        };
    }

    /**
     * Renders a shared vacuum-laboratory modal shell for Victory and Game Over screens
     * inside the central chamber without overlapping edge HUD cards.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} width
     * @param {number} height
     * @param {Object} options
     */
    function drawModalPanelShell(ctx, width, height, options) {
        const panelW = 470;
        const panelH = 360;
        const panelX = Math.round((width - panelW) * 0.5);
        const panelY = Math.round((height - panelH) * 0.5);
        const centerX = width * 0.5;
        const centerY = height * 0.5;
        const accentColor = options.accentColor || GAME_CONFIG.colors.cyan;
        const hasNextBtn = Boolean(options.nextButtonLabel);
        const { restartRect, nextRect } = getEndScreenButtonRects(width, height, hasNextBtn);
        endScreenState.restartButtonRect = restartRect;
        endScreenState.nextLevelButtonRect = nextRect;

        ctx.save();

        // Soft chamber-centered backdrop so outer HUD cards remain sharp
        const backdrop = ctx.createRadialGradient(centerX, centerY, 90, centerX, centerY, 340);
        backdrop.addColorStop(0, 'rgba(2, 6, 14, 0.86)');
        backdrop.addColorStop(0.78, 'rgba(2, 6, 14, 0.72)');
        backdrop.addColorStop(1, 'rgba(2, 6, 14, 0)');
        ctx.fillStyle = backdrop;
        ctx.fillRect(panelX - 90, panelY - 50, panelW + 180, panelH + 100);

        // Main modal card surface
        ctx.fillStyle = 'rgba(5, 13, 27, 0.95)';
        ctx.fillRect(panelX, panelY, panelW, panelH);

        ctx.strokeStyle = options.borderColor || 'rgba(56, 232, 255, 0.45)';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(panelX, panelY, panelW, panelH);

        // Top glowing accent bar
        ctx.fillStyle = accentColor;
        ctx.shadowColor = accentColor;
        ctx.shadowBlur = 10;
        ctx.fillRect(panelX, panelY, panelW, 3);
        ctx.shadowBlur = 0;

        // Eyebrow label
        ctx.textAlign = 'center';
        ctx.font = '600 10.5px "Cascadia Code", "Consolas", monospace';
        ctx.fillStyle = GAME_CONFIG.colors.textMuted;
        ctx.fillText(options.eyebrow, centerX, panelY + 28);

        // Main title (VICTORY / GAME OVER)
        ctx.font = '700 26px "Cascadia Code", "Consolas", monospace';
        ctx.fillStyle = accentColor;
        ctx.shadowColor = accentColor;
        ctx.shadowBlur = 12;
        ctx.fillText(options.title, centerX, panelY + 60);
        ctx.shadowBlur = 0;

        // Subtitle / challenge name
        ctx.font = '600 12px "Cascadia Code", "Consolas", monospace';
        ctx.fillStyle = GAME_CONFIG.colors.tungstenCore;
        ctx.fillText(options.subtitle, centerX, panelY + 84);

        // Horizontal divider
        ctx.strokeStyle = 'rgba(56, 232, 255, 0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(panelX + 28, panelY + 98);
        ctx.lineTo(panelX + panelW - 28, panelY + 98);
        ctx.stroke();

        // Key-value telemetry summary rows
        const rows = Array.isArray(options.rows) ? options.rows : [];
        for (let i = 0; i < rows.length; i += 1) {
            const [label, value, valueColor] = rows[i];
            const rowY = panelY + 124 + i * 26;

            ctx.textAlign = 'left';
            ctx.font = '600 11.5px "Cascadia Code", "Consolas", monospace';
            ctx.fillStyle = GAME_CONFIG.colors.textMuted;
            ctx.fillText(label, panelX + 34, rowY);

            ctx.textAlign = 'right';
            ctx.font = '700 12px "Cascadia Code", "Consolas", monospace';
            ctx.fillStyle = valueColor || GAME_CONFIG.colors.textPrimary;
            ctx.fillText(value, panelX + panelW - 34, rowY);
        }

        // Interactive Restart Button
        const hoveredRestart = endScreenState.isRestartHovered;
        ctx.fillStyle = hoveredRestart ? 'rgba(56, 232, 255, 0.22)' : 'rgba(13, 30, 56, 0.92)';
        ctx.fillRect(restartRect.x, restartRect.y, restartRect.width, restartRect.height);

        ctx.strokeStyle = hoveredRestart ? GAME_CONFIG.colors.tungstenGold : accentColor;
        ctx.lineWidth = hoveredRestart ? 1.8 : 1.3;
        ctx.strokeRect(restartRect.x, restartRect.y, restartRect.width, restartRect.height);

        ctx.textAlign = 'center';
        ctx.font = '700 12.5px "Cascadia Code", "Consolas", monospace';
        ctx.fillStyle = hoveredRestart ? GAME_CONFIG.colors.tungstenCore : GAME_CONFIG.colors.textPrimary;
        ctx.fillText('RESTART LEVEL', restartRect.x + restartRect.width * 0.5, restartRect.y + 23);

        // Optional Next Level Button (Victory on Levels 1..6 when unlocked)
        if (nextRect) {
            const hoveredNext = endScreenState.isNextLevelHovered;
            ctx.fillStyle = hoveredNext ? 'rgba(61, 255, 158, 0.24)' : 'rgba(12, 42, 40, 0.92)';
            ctx.fillRect(nextRect.x, nextRect.y, nextRect.width, nextRect.height);

            ctx.strokeStyle = hoveredNext ? GAME_CONFIG.colors.tungstenGold : GAME_CONFIG.colors.alignedGreen;
            ctx.lineWidth = hoveredNext ? 1.8 : 1.4;
            ctx.strokeRect(nextRect.x, nextRect.y, nextRect.width, nextRect.height);

            ctx.fillStyle = hoveredNext ? GAME_CONFIG.colors.tungstenCore : GAME_CONFIG.colors.alignedGreen;
            ctx.fillText(options.nextButtonLabel, nextRect.x + nextRect.width * 0.5, nextRect.y + 23);
        }

        // Keyboard / progression instruction hint
        ctx.font = '500 10.5px "Cascadia Code", "Consolas", monospace';
        ctx.fillStyle = GAME_CONFIG.colors.textMuted;
        ctx.fillText(
            options.hintText || 'Press R to restart current level',
            centerX,
            restartRect.y + restartRect.height + 19
        );

        ctx.restore();
    }

    /**
     * Renders the Victory summary screen when the current level challenge succeeds.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} width
     * @param {number} height
     */
    function drawVictoryScreen(ctx, width, height) {
        const puzzleCfg = getLevelPuzzleConfig(gameState.currentLevel);
        const nextLevel = gameState.currentLevel + 1;
        const canAdvance =
            gameState.currentLevel < GAME_CONFIG.totalLevels && isLevelUnlocked(nextLevel);
        const completedLevels = getCompletedLevelCount();
        const isFinalVictory =
            gameState.currentLevel === GAME_CONFIG.totalLevels &&
            (levelManagerState.isCampaignCompleted || completedLevels === GAME_CONFIG.totalLevels);

        drawModalPanelShell(ctx, width, height, {
            accentColor: isFinalVictory ? GAME_CONFIG.colors.tungstenGold : GAME_CONFIG.colors.alignedGreen,
            borderColor: isFinalVictory ? 'rgba(255, 190, 77, 0.58)' : 'rgba(61, 255, 158, 0.48)',
            eyebrow: canAdvance
                ? `OPTICAL CHAMBER CALIBRATION COMPLETE // LEVEL ${nextLevel} UNLOCKED`
                : `CAMPAIGN COMPLETE // ALL ${GAME_CONFIG.totalLevels} SECTORS CALIBRATED`,
            title: isFinalVictory ? 'DAWN APEX MASTERED' : 'VICTORY',
            subtitle: `LVL ${gameState.currentLevel} (${puzzleCfg.difficulty.toUpperCase()}) // ${puzzleCfg.name.toUpperCase()}`,
            rows: [
                ['FINAL SCORE', String(gameState.score), GAME_CONFIG.colors.tungstenGold],
                ['TIME REMAINING', formatTime(gameState.remainingTime), GAME_CONFIG.colors.cyan],
                ['LIVES REMAINING', `${gameState.lives}/${GAME_CONFIG.maxLives}`, GAME_CONFIG.colors.alignedGreen],
                ['TARGETS COMPLETED', `${missionState.completedCount}/${missionState.totalCount}`, GAME_CONFIG.colors.alignedGreen],
                ['CAMPAIGN PROGRESS', `${completedLevels}/${GAME_CONFIG.totalLevels}`, GAME_CONFIG.colors.cyan]
            ],
            nextButtonLabel: canAdvance ? `NEXT LEVEL (${nextLevel})` : null,
            hintText: canAdvance
                ? `Press R to restart Level ${gameState.currentLevel} or click NEXT LEVEL (${nextLevel})`
                : isFinalVictory
                    ? 'All 7 sectors mastered! Press R to replay Dawn Apex'
                    : 'Press R to replay current level'
        });
    }

    /**
     * Renders the Game Over summary screen when lives or time reach zero.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} width
     * @param {number} height
     */
    function drawGameOverScreen(ctx, width, height) {
        const puzzleCfg = getLevelPuzzleConfig(gameState.currentLevel);
        const reason =
            challengeValidationState.failureReason ||
            (gameState.lives <= 0 ? 'Anode thermal depletion' : 'Dawn timer expired');

        drawModalPanelShell(ctx, width, height, {
            accentColor: GAME_CONFIG.colors.warnRed,
            borderColor: 'rgba(255, 107, 87, 0.5)',
            eyebrow: 'OPTICAL CHAMBER TERMINATED',
            title: 'GAME OVER',
            subtitle: `LEVEL ${gameState.currentLevel} (${puzzleCfg.name.toUpperCase()} // ${puzzleCfg.difficulty.toUpperCase()})`,
            rows: [
                ['FINAL SCORE', String(gameState.score), GAME_CONFIG.colors.tungstenGold],
                ['TARGETS COMPLETED', `${missionState.completedCount}/${missionState.totalCount}`, GAME_CONFIG.colors.cyan],
                ['LIVES REMAINING', `${gameState.lives}/${GAME_CONFIG.maxLives}`, GAME_CONFIG.colors.warnRed],
                ['FAILURE REASON', reason.toUpperCase(), GAME_CONFIG.colors.warnRed]
            ]
        });
    }

    /**
     * Draws Victory or Game Over screen overlay when active; clears button bounds otherwise.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} width
     * @param {number} height
     */
    function drawEndScreenOverlay(ctx, width, height) {
        if (!ctx) {
            return;
        }

        if (gameState.isVictory || gameState.gameStatus === GAME_STATUS.VICTORY) {
            drawVictoryScreen(ctx, width, height);
        } else if (gameState.isGameOver || gameState.gameStatus === GAME_STATUS.GAME_OVER) {
            drawGameOverScreen(ctx, width, height);
        } else {
            endScreenState.restartButtonRect = null;
            endScreenState.nextLevelButtonRect = null;
            endScreenState.isRestartHovered = false;
            endScreenState.isNextLevelHovered = false;
        }
    }

    /**
     * Master rendering pass for the vacuum laboratory environment and telemetry.
     */
    function render() {
        if (!dom.ctx || !dom.canvas) {
            return;
        }

        const width = GAME_CONFIG.logicalWidth;
        const height = GAME_CONFIG.logicalHeight;
        const glowIntensity = 0.5 + 0.5 * Math.sin(renderState.glowPhase);

        clearCanvas();

        const cachedEnv = getStaticEnvironmentCanvas();
        if (cachedEnv) {
            dom.ctx.drawImage(cachedEnv, 0, 0);
        } else {
            // Fallback path when offscreen canvas caching is unavailable
            drawBackground(dom.ctx, width, height);
            drawGrid(dom.ctx, width, height);
            drawLaboratoryPanels(dom.ctx, width, height);
            drawCoordinateMarkings(dom.ctx, width, height);
            drawMeasurementScales(dom.ctx, width, height);
            drawTechnicalLabels(dom.ctx, width, height);
            drawOpticalChamber(dom.ctx, width, height);
        }

        drawChamberLighting(dom.ctx, width, height, glowIntensity);
        drawLaboratoryIndicators(dom.ctx, width, height, glowIntensity);
        drawAstrolabe(dom.ctx, width, height, glowIntensity);
        drawAnodeHazards(dom.ctx, glowIntensity);
        drawEmpEffects(dom.ctx, width, height, glowIntensity);
        drawHud(dom.ctx, width);
        drawEndScreenOverlay(dom.ctx, width, height);
    }

    /* ======================================================================
       ANIMATION LOOP & LIFECYCLE
       ====================================================================== */

    /**
     * Updates each altitude ring's independent rotation angle using frame-rate-independent deltaTime.
     * Applies manual keyboard rotation to the selected ring without conflicting with automatic drift,
     * and pauses ring motion when the game is paused or concluded.
     * @param {number} deltaTime Elapsed frame time in seconds.
     */
    function updateRingRotation(deltaTime) {
        if (typeof deltaTime !== 'number' || !Number.isFinite(deltaTime) || deltaTime <= 0) {
            return;
        }

        if (
            !isGameplayActive() ||
            isChallengeConcluded() ||
            areControlsLocked()
        ) {
            return;
        }

        const keyDir = (inputState.keysPressed.right ? 1 : 0) - (inputState.keysPressed.left ? 1 : 0);
        if (keyDir !== 0) {
            rotateSelectedRing(keyDir * GAME_CONFIG.manualRotationSpeed * deltaTime);
        }

        if (astrolabeModel.isPuzzleCompleted) {
            return;
        }

        const isManualActive = inputState.isDragging || keyDir !== 0;
        const rings = astrolabeModel.rings;
        for (let i = 0; i < rings.length; i += 1) {
            const ring = rings[i];
            if (ring.isLocked || ring.manualControl) {
                continue;
            }

            // Skip automatic drift on the selected ring while player is actively rotating it
            if (isManualActive && i === astrolabeModel.selectedRingIndex) {
                continue;
            }

            ring.angle = normalizeAngle(
                ring.angle + ring.rotationSpeed * ring.direction * deltaTime
            );
        }
    }

    /**
     * Advances active session timer, glow phase, independent ring rotations, and triangulation.
     * Pauses ring/triangulation calculations when paused or concluded.
     * @param {number} deltaSeconds
     */
    function updateFrameState(deltaSeconds) {
        renderState.glowPhase += deltaSeconds * 2;

        if (hudFeedback.timer > 0) {
            hudFeedback.timer = Math.max(0, hudFeedback.timer - deltaSeconds);
        }

        if (isGameplayActive()) {
            missionState.scanPhase += deltaSeconds * 0.9;
            updateEmpState(deltaSeconds);
            updateAnodeHazards(deltaSeconds);
            updateThermalState(deltaSeconds);
            updateRingRotation(deltaSeconds);
            checkAnodeCollisions();
            checkAllRingsAligned();
            checkTriangulation();
            updateApertureState();
            detectTarget();
            updateObjectives();
            validateChallenge();
        }

        updateCountdownTimer(deltaSeconds);
    }

    /**
     * Single-instance animation frame callback driven by requestAnimationFrame.
     * @param {number} timestamp
     */
    function animate(timestamp) {
        if (!renderState.isLoopRunning) {
            return;
        }

        if (!renderState.lastFrameTime) {
            renderState.lastFrameTime = timestamp;
        }

        const deltaSeconds = Math.min((timestamp - renderState.lastFrameTime) / 1000, 0.1);
        renderState.lastFrameTime = timestamp;

        updateFrameState(deltaSeconds);
        render();
        renderState.animationFrameId = window.requestAnimationFrame(animate);
    }

    /**
     * Starts the animation loop while preventing duplicate concurrent loops.
     */
    function startAnimationLoop() {
        if (renderState.isLoopRunning || renderState.animationFrameId !== null) {
            return;
        }

        renderState.isLoopRunning = true;
        renderState.lastFrameTime = 0;
        renderState.animationFrameId = window.requestAnimationFrame(animate);
    }

    /**
     * Initializes configuration, runtime game state, canvas, HUD, and loop.
     */
    function initializeGame() {
        cacheInterfaceElements();
        applyInitialGameState();

        if (!initializeCanvas()) {
            syncHud();
            setStatusMessage('Canvas initialization failed: HTML5 2D rendering context unavailable.');
            return;
        }

        syncHud();
        bindEvents();
        render();
        startAnimationLoop();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initializeGame);
    } else {
        initializeGame();
    }
})();
