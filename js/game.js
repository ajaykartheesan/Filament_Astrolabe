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
        maxLives: 3,
        initialTargets: 3,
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
     * Formats seconds into MM:SS for HUD and Canvas telemetry.
     * @param {number} totalSeconds
     * @returns {string}
     */
    function formatTime(totalSeconds) {
        const clamped = Math.max(0, Math.ceil(totalSeconds));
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
     * Validates and applies a level number if valid.
     * @param {number} level
     * @returns {boolean}
     */
    function setLevel(level) {
        if (!isValidLevel(level)) {
            return false;
        }

        gameState.currentLevel = level;
        syncHud();
        return true;
    }

    /**
     * Restores all gameState fields to their configured initial values.
     */
    function applyInitialGameState() {
        gameState.currentLevel = GAME_CONFIG.initialLevel;
        gameState.score = GAME_CONFIG.initialScore;
        gameState.lives = GAME_CONFIG.maxLives;
        gameState.remainingTime = GAME_CONFIG.initialTimerSeconds;
        gameState.gameStatus = GAME_STATUS.READY;
        gameState.isPaused = false;
        gameState.isGameOver = false;
        gameState.isVictory = false;
        gameState.targetsCompleted = 0;
        gameState.totalTargets = GAME_CONFIG.initialTargets;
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
        }
        if (dom.statusBadge) {
            dom.statusBadge.textContent = gameState.gameStatus.replace(/_/g, ' ');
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

        syncHud();
        setStatusMessage(
            `Chamber active: Level ${gameState.currentLevel} of ${GAME_CONFIG.totalLevels} | Lives ${gameState.lives}/${GAME_CONFIG.maxLives}.`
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
        syncHud();
        setStatusMessage(
            `Vacuum chamber stabilized. Astrolabe baseline initialized for Level ${gameState.currentLevel}.`
        );
        render();
    }

    /**
     * Adjusts the score safely, ensuring it never drops below zero.
     * @param {number} points
     * @returns {number} Updated score.
     */
    function updateScore(points) {
        if (typeof points !== 'number' || !Number.isFinite(points)) {
            return gameState.score;
        }

        gameState.score = Math.max(0, Math.round(gameState.score + points));
        syncHud();
        return gameState.score;
    }

    /**
     * Adjusts player lives safely, clamping to [0..maxLives] and keeping GAME_OVER consistent.
     * @param {number} amount
     * @returns {number} Updated lives count.
     */
    function updateLives(amount) {
        if (typeof amount !== 'number' || !Number.isFinite(amount)) {
            return gameState.lives;
        }

        const nextLives = Math.trunc(gameState.lives + amount);
        gameState.lives = Math.max(0, Math.min(GAME_CONFIG.maxLives, nextLives));

        if (gameState.lives === 0) {
            gameState.gameStatus = GAME_STATUS.GAME_OVER;
            gameState.isPaused = false;
            gameState.isGameOver = true;
            gameState.isVictory = false;
            setStatusMessage('Optical filament integrity depleted. Game Over.');
        }

        syncHud();
        return gameState.lives;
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

    /**
     * Attaches UI button and browser resize event listeners once.
     */
    function bindEvents() {
        if (renderState.eventsBound) {
            return;
        }

        if (dom.btnStandby) {
            dom.btnStandby.addEventListener('click', () => {
                const stateSnapshot = getCurrentGameState();
                setStatusMessage(
                    `Readiness confirmed: Level ${stateSnapshot.currentLevel}/${GAME_CONFIG.totalLevels}, Score ${stateSnapshot.score}, Lives ${stateSnapshot.lives}/${GAME_CONFIG.maxLives}, Status ${stateSnapshot.gameStatus}.`
                );
            });
        }

        if (dom.btnGrid) {
            dom.btnGrid.addEventListener('click', () => {
                renderState.showGrid = !renderState.showGrid;
                invalidateEnvironmentCache();
                const gridState = renderState.showGrid ? 'enabled' : 'hidden';
                setStatusMessage(`Laboratory coordinate grid ${gridState}.`);
            });
        }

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
        ctx.fillRect(m.margin + 8, m.margin + 8, 200, 76);
        ctx.strokeStyle = 'rgba(56, 232, 255, 0.14)';
        ctx.strokeRect(m.margin + 8, m.margin + 8, 200, 76);

        ctx.fillRect(width - m.margin - 208, m.margin + 8, 200, 56);
        ctx.strokeRect(width - m.margin - 208, m.margin + 8, 200, 56);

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

    /**
     * Draws on-canvas telemetry synchronized with gameState.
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

        ctx.textAlign = 'left';
        ctx.fillStyle = GAME_CONFIG.colors.cyan;
        ctx.fillText(`LEVEL: ${gameState.currentLevel}/${GAME_CONFIG.totalLevels}`, 42, 48);

        ctx.fillStyle = GAME_CONFIG.colors.tungstenGold;
        ctx.fillText(`SCORE: ${gameState.score}`, 42, 70);

        ctx.fillStyle = GAME_CONFIG.colors.textMuted;
        ctx.fillText(`LIVES: ${gameState.lives}/${GAME_CONFIG.maxLives}`, 42, 92);

        ctx.textAlign = 'right';
        ctx.fillStyle = GAME_CONFIG.colors.textMuted;
        ctx.fillText(`STATUS: ${gameState.gameStatus}`, width - 42, 48);
        ctx.fillStyle = GAME_CONFIG.colors.cyan;
        ctx.fillText(`TIMER: ${formatTime(gameState.remainingTime)}`, width - 42, 70);

        ctx.fillStyle = GAME_CONFIG.colors.textMuted;
        ctx.fillText(
            `${GAME_CONFIG.gameId} // ${GAME_CONFIG.logicalWidth}x${GAME_CONFIG.logicalHeight}`,
            width - 40,
            height - 36
        );

        ctx.restore();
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
        drawCanvasTelemetry();
    }

    /* ======================================================================
       ANIMATION LOOP & LIFECYCLE
       ====================================================================== */

    /**
     * Advances active session timer when PLAYING and updates ambient glow phase.
     * @param {number} deltaSeconds
     */
    function updateFrameState(deltaSeconds) {
        renderState.glowPhase += deltaSeconds * 2;

        if (gameState.gameStatus === GAME_STATUS.PLAYING && !gameState.isPaused) {
            const previousDisplay = formatTime(gameState.remainingTime);
            gameState.remainingTime = Math.max(0, gameState.remainingTime - deltaSeconds);

            if (gameState.remainingTime === 0) {
                gameState.gameStatus = GAME_STATUS.GAME_OVER;
                gameState.isPaused = false;
                gameState.isGameOver = true;
                gameState.isVictory = false;
                setStatusMessage('Dawn arrived before triangulation completed. Game Over.');
                syncHud();
                return;
            }

            if (formatTime(gameState.remainingTime) !== previousDisplay) {
                syncHud();
            }
        }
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
