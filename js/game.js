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
            minorGridLine: 'rgba(56, 232, 255, 0.055)',
            majorGridLine: 'rgba(56, 232, 255, 0.12)',
            axisLine: 'rgba(56, 232, 255, 0.24)',
            cyan: '#38e8ff',
            cyanSoft: 'rgba(56, 232, 255, 0.45)',
            cyanDim: 'rgba(56, 232, 255, 0.22)',
            tungstenGold: '#ffbe4d',
            tungstenCore: '#ffe39e',
            tungstenDim: 'rgba(255, 190, 77, 0.32)',
            textPrimary: '#edf6ff',
            textMuted: '#89a4c2'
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
     * Internal rendering and animation loop state (separate from gameplay state).
     */
    const renderState = {
        showGrid: true,
        glowPhase: 0,
        lastFrameTime: 0,
        animationFrameId: null,
        isLoopRunning: false,
        eventsBound: false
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
       CANVAS RENDERING SYSTEM
       ====================================================================== */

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
     * Draws the deep-space vacuum-laboratory backdrop and subtle chamber vignette.
     */
    function drawBackground() {
        if (!dom.ctx) {
            return;
        }

        const ctx = dom.ctx;
        const width = GAME_CONFIG.logicalWidth;
        const height = GAME_CONFIG.logicalHeight;
        const centerX = width * 0.5;
        const centerY = height * 0.5;

        ctx.save();

        const chamberGradient = ctx.createRadialGradient(
            centerX,
            centerY,
            48,
            centerX,
            centerY,
            width * 0.68
        );
        chamberGradient.addColorStop(0, GAME_CONFIG.colors.chamberNavy);
        chamberGradient.addColorStop(0.5, GAME_CONFIG.colors.deepNavy);
        chamberGradient.addColorStop(0.84, GAME_CONFIG.colors.deepSpace);
        chamberGradient.addColorStop(1, GAME_CONFIG.colors.voidBlack);

        ctx.fillStyle = chamberGradient;
        ctx.fillRect(0, 0, width, height);

        const cyanGlow = ctx.createRadialGradient(
            width * 0.22,
            height * 0.2,
            10,
            width * 0.22,
            height * 0.2,
            320
        );
        cyanGlow.addColorStop(0, 'rgba(56, 232, 255, 0.05)');
        cyanGlow.addColorStop(1, 'rgba(56, 232, 255, 0)');
        ctx.fillStyle = cyanGlow;
        ctx.fillRect(0, 0, width, height);

        const tungstenAmbient = ctx.createRadialGradient(
            width * 0.78,
            height * 0.8,
            10,
            width * 0.78,
            height * 0.8,
            340
        );
        tungstenAmbient.addColorStop(0, 'rgba(255, 190, 77, 0.045)');
        tungstenAmbient.addColorStop(1, 'rgba(255, 190, 77, 0)');
        ctx.fillStyle = tungstenAmbient;
        ctx.fillRect(0, 0, width, height);

        ctx.restore();
    }

    /**
     * Draws scientific coordinate grid lines and optical center axes.
     */
    function drawGrid() {
        if (!dom.ctx || !renderState.showGrid) {
            return;
        }

        const ctx = dom.ctx;
        const width = GAME_CONFIG.logicalWidth;
        const height = GAME_CONFIG.logicalHeight;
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
     * Draws decorative laboratory ruler ticks, corner brackets, and coordinate markings.
     */
    function drawCoordinateMarkings() {
        if (!dom.ctx) {
            return;
        }

        const ctx = dom.ctx;
        const width = GAME_CONFIG.logicalWidth;
        const height = GAME_CONFIG.logicalHeight;
        const margin = 22;
        const bracketArm = 26;

        ctx.save();

        ctx.strokeStyle = 'rgba(56, 232, 255, 0.14)';
        ctx.lineWidth = 1;
        ctx.strokeRect(margin, margin, width - margin * 2, height - margin * 2);

        const corners = [
            [margin, margin, 1, 1, GAME_CONFIG.colors.cyanSoft],
            [width - margin, margin, -1, 1, GAME_CONFIG.colors.tungstenDim],
            [margin, height - margin, 1, -1, GAME_CONFIG.colors.tungstenDim],
            [width - margin, height - margin, -1, -1, GAME_CONFIG.colors.cyanSoft]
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
        ctx.fillStyle = 'rgba(137, 164, 194, 0.55)';
        ctx.strokeStyle = 'rgba(56, 232, 255, 0.25)';
        ctx.lineWidth = 1;

        for (let x = GAME_CONFIG.majorGridStep; x < width - 60; x += GAME_CONFIG.majorGridStep) {
            ctx.beginPath();
            ctx.moveTo(x, margin);
            ctx.lineTo(x, margin + 7);
            ctx.moveTo(x, height - margin);
            ctx.lineTo(x, height - margin - 7);
            ctx.stroke();

            ctx.fillText(String(x).padStart(4, '0'), x, height - margin - 11);
        }

        ctx.textAlign = 'left';
        for (let y = GAME_CONFIG.majorGridStep; y < height - 40; y += GAME_CONFIG.majorGridStep) {
            ctx.beginPath();
            ctx.moveTo(margin, y);
            ctx.lineTo(margin + 7, y);
            ctx.moveTo(width - margin, y);
            ctx.lineTo(width - margin - 7, y);
            ctx.stroke();

            ctx.fillText(String(y).padStart(3, '0'), margin + 11, y + 3);
        }

        ctx.restore();
    }

    /**
     * Draws the centered static astrolabe placeholder until ring mechanics are added.
     * @param {number} glowIntensity Normalized pulse factor in [0, 1].
     */
    function drawAstrolabePlaceholder(glowIntensity) {
        if (!dom.ctx) {
            return;
        }

        const ctx = dom.ctx;
        const centerX = GAME_CONFIG.logicalWidth * 0.5;
        const centerY = GAME_CONFIG.logicalHeight * 0.5;

        ctx.save();

        const aura = ctx.createRadialGradient(centerX, centerY, 14, centerX, centerY, 225);
        aura.addColorStop(0, `rgba(255, 190, 77, ${0.14 + glowIntensity * 0.08})`);
        aura.addColorStop(0.52, 'rgba(56, 232, 255, 0.06)');
        aura.addColorStop(1, 'rgba(2, 5, 11, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(centerX, centerY, 225, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = GAME_CONFIG.colors.cyanDim;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(centerX, centerY, 192, 0, Math.PI * 2);
        ctx.stroke();

        ctx.save();
        ctx.strokeStyle = GAME_CONFIG.colors.cyanSoft;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.arc(centerX, centerY, 154, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.strokeStyle = GAME_CONFIG.colors.tungstenGold;
        ctx.lineWidth = 2.5;
        ctx.shadowColor = GAME_CONFIG.colors.tungstenGold;
        ctx.shadowBlur = 12 + glowIntensity * 8;
        ctx.beginPath();
        ctx.arc(centerX, centerY, 108, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        ctx.strokeStyle = 'rgba(237, 246, 255, 0.32)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(centerX, centerY, 60, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = GAME_CONFIG.colors.cyan;
        ctx.lineWidth = 2;
        for (let i = 0; i < 12; i += 1) {
            const angle = (i * Math.PI) / 6;
            const innerR = i % 3 === 0 ? 176 : 184;
            const outerR = 198;
            ctx.beginPath();
            ctx.moveTo(centerX + Math.cos(angle) * innerR, centerY + Math.sin(angle) * innerR);
            ctx.lineTo(centerX + Math.cos(angle) * outerR, centerY + Math.sin(angle) * outerR);
            ctx.stroke();
        }

        ctx.save();
        ctx.fillStyle = GAME_CONFIG.colors.tungstenCore;
        ctx.shadowColor = GAME_CONFIG.colors.tungstenGold;
        ctx.shadowBlur = 16 + glowIntensity * 8;
        ctx.beginPath();
        ctx.arc(centerX, centerY, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = GAME_CONFIG.colors.textMuted;
        ctx.font = '600 12px "Cascadia Code", "Consolas", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('ASTROLABE PLACEHOLDER // STANDBY', centerX, centerY + 234);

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
        ctx.fillText(`LEVEL: ${gameState.currentLevel}/${GAME_CONFIG.totalLevels}`, 40, 48);

        ctx.fillStyle = GAME_CONFIG.colors.tungstenGold;
        ctx.fillText(`SCORE: ${gameState.score}`, 40, 70);

        ctx.fillStyle = GAME_CONFIG.colors.textMuted;
        ctx.fillText(`LIVES: ${gameState.lives}/${GAME_CONFIG.maxLives}`, 40, 92);

        ctx.textAlign = 'right';
        ctx.fillStyle = GAME_CONFIG.colors.textMuted;
        ctx.fillText(`STATUS: ${gameState.gameStatus}`, width - 40, 48);
        ctx.fillStyle = GAME_CONFIG.colors.cyan;
        ctx.fillText(`TIMER: ${formatTime(gameState.remainingTime)}`, width - 40, 70);

        ctx.fillStyle = GAME_CONFIG.colors.textMuted;
        ctx.fillText(
            `${GAME_CONFIG.gameId} // ${GAME_CONFIG.logicalWidth}x${GAME_CONFIG.logicalHeight}`,
            width - 40,
            height - 36
        );

        ctx.restore();
    }

    /**
     * Master rendering pass for the laboratory chamber and astrolabe viewport.
     */
    function render() {
        if (!dom.ctx || !dom.canvas) {
            return;
        }

        const glowIntensity = 0.5 + 0.5 * Math.sin(renderState.glowPhase);

        clearCanvas();
        drawBackground();
        drawGrid();
        drawCoordinateMarkings();
        drawAstrolabePlaceholder(glowIntensity);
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
