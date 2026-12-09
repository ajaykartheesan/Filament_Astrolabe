(() => {
    'use strict';

    /**
     * Core configuration for Filament Astrolabe (Game ID: G1351).
     * Logical coordinates are locked to 1200 x 700 regardless of display scaling.
     */
    const GAME_CONFIG = {
        gameId: 'G1351',
        title: 'Filament Astrolabe',
        category: 'Strategy',
        difficulty: 'Hard',
        logicalWidth: 1200,
        logicalHeight: 700,
        minorGridStep: 40,
        majorGridStep: 160,
        colors: {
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
        }
    };

    const gameState = {
        currentLevel: 1,
        score: 0,
        timerText: '00:00',
        status: 'ready',
        showGrid: true,
        glowPhase: 0,
        lastFrameTime: 0,
        animationFrameId: null,
        isLoopRunning: false
    };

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

    /**
     * Caches DOM references and initializes the 2D Canvas rendering context safely.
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
     * Synchronizes DOM HUD metrics and status badge with gameState.
     */
    function syncHud() {
        if (dom.hudLevel) {
            dom.hudLevel.textContent = String(gameState.currentLevel);
        }
        if (dom.hudScore) {
            dom.hudScore.textContent = String(gameState.score);
        }
        if (dom.hudTimer) {
            dom.hudTimer.textContent = gameState.timerText;
        }
        if (dom.statusBadge) {
            dom.statusBadge.textContent = gameState.status.toUpperCase();
        }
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
     * Attaches UI button and browser resize event listeners.
     */
    function bindEvents() {
        if (dom.btnStandby) {
            dom.btnStandby.addEventListener('click', () => {
                setStatusMessage(
                    `Readiness confirmed: Level ${gameState.currentLevel} baseline active, Score ${gameState.score}, Status ${gameState.status.toUpperCase()}.`
                );
            });
        }

        if (dom.btnGrid) {
            dom.btnGrid.addEventListener('click', () => {
                gameState.showGrid = !gameState.showGrid;
                const gridState = gameState.showGrid ? 'enabled' : 'hidden';
                setStatusMessage(`Laboratory coordinate grid ${gridState}.`);
            });
        }

        window.addEventListener('resize', () => {
            resizeCanvasDisplay();
            render();
        });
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

        // Primary radial laboratory chamber depth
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

        // Subtle off-center cyan and tungsten ambient illumination pools
        const cyanGlow = ctx.createRadialGradient(width * 0.22, height * 0.2, 10, width * 0.22, height * 0.2, 320);
        cyanGlow.addColorStop(0, 'rgba(56, 232, 255, 0.05)');
        cyanGlow.addColorStop(1, 'rgba(56, 232, 255, 0)');
        ctx.fillStyle = cyanGlow;
        ctx.fillRect(0, 0, width, height);

        const tungstenAmbient = ctx.createRadialGradient(width * 0.78, height * 0.8, 10, width * 0.78, height * 0.8, 340);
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
        if (!dom.ctx || !gameState.showGrid) {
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

        // Minor scientific grid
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

        // Major sector grid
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

        // Dashed optical reference axes through chamber center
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

        // Outer laboratory frame border
        ctx.strokeStyle = 'rgba(56, 232, 255, 0.14)';
        ctx.lineWidth = 1;
        ctx.strokeRect(margin, margin, width - margin * 2, height - margin * 2);

        // Corner calibration brackets in cyan and tungsten gold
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

        // Top and bottom scale tick markings along X-axis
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

        // Left and right scale tick markings along Y-axis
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

        // Soft tungsten ambient aura behind instrument center
        const aura = ctx.createRadialGradient(centerX, centerY, 14, centerX, centerY, 225);
        aura.addColorStop(0, `rgba(255, 190, 77, ${0.14 + glowIntensity * 0.08})`);
        aura.addColorStop(0.52, 'rgba(56, 232, 255, 0.06)');
        aura.addColorStop(1, 'rgba(2, 5, 11, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(centerX, centerY, 225, 0, Math.PI * 2);
        ctx.fill();

        // Static outer vacuum housing ring
        ctx.strokeStyle = GAME_CONFIG.colors.cyanDim;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(centerX, centerY, 192, 0, Math.PI * 2);
        ctx.stroke();

        // Static dashed calibration ring
        ctx.save();
        ctx.strokeStyle = GAME_CONFIG.colors.cyanSoft;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.arc(centerX, centerY, 154, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Static tungsten filament placeholder ring
        ctx.save();
        ctx.strokeStyle = GAME_CONFIG.colors.tungstenGold;
        ctx.lineWidth = 2.5;
        ctx.shadowColor = GAME_CONFIG.colors.tungstenGold;
        ctx.shadowBlur = 12 + glowIntensity * 8;
        ctx.beginPath();
        ctx.arc(centerX, centerY, 108, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Inner static reticle ring
        ctx.strokeStyle = 'rgba(237, 246, 255, 0.32)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(centerX, centerY, 60, 0, Math.PI * 2);
        ctx.stroke();

        // Static cardinal and intercardinal tick marks on outer bezel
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

        // Center tungsten filament core node
        ctx.save();
        ctx.fillStyle = GAME_CONFIG.colors.tungstenCore;
        ctx.shadowColor = GAME_CONFIG.colors.tungstenGold;
        ctx.shadowBlur = 16 + glowIntensity * 8;
        ctx.beginPath();
        ctx.arc(centerX, centerY, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Instrument standby label
        ctx.fillStyle = GAME_CONFIG.colors.textMuted;
        ctx.font = '600 12px "Cascadia Code", "Consolas", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('ASTROLABE PLACEHOLDER // STANDBY', centerX, centerY + 234);

        ctx.restore();
    }

    /**
     * Draws on-canvas telemetry aligned with the laboratory coordinate frame.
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
        ctx.fillText(`LEVEL: ${gameState.currentLevel}`, 40, 48);

        ctx.fillStyle = GAME_CONFIG.colors.tungstenGold;
        ctx.fillText(`SCORE: ${gameState.score}`, 40, 70);

        ctx.textAlign = 'right';
        ctx.fillStyle = GAME_CONFIG.colors.textMuted;
        ctx.fillText(`STATUS: ${gameState.status.toUpperCase()}`, width - 40, 48);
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

        const glowIntensity = 0.5 + 0.5 * Math.sin(gameState.glowPhase);

        clearCanvas();
        drawBackground();
        drawGrid();
        drawCoordinateMarkings();
        drawAstrolabePlaceholder(glowIntensity);
        drawCanvasTelemetry();
    }

    /**
     * Single-instance animation frame callback driven by requestAnimationFrame.
     * @param {number} timestamp
     */
    function animate(timestamp) {
        if (!gameState.isLoopRunning) {
            return;
        }

        if (!gameState.lastFrameTime) {
            gameState.lastFrameTime = timestamp;
        }

        const deltaSeconds = Math.min((timestamp - gameState.lastFrameTime) / 1000, 0.1);
        gameState.lastFrameTime = timestamp;
        gameState.glowPhase += deltaSeconds * 2;

        render();
        gameState.animationFrameId = window.requestAnimationFrame(animate);
    }

    /**
     * Starts the animation loop while preventing duplicate concurrent loops.
     */
    function startAnimationLoop() {
        if (gameState.isLoopRunning || gameState.animationFrameId !== null) {
            return;
        }

        gameState.isLoopRunning = true;
        gameState.lastFrameTime = 0;
        gameState.animationFrameId = window.requestAnimationFrame(animate);
    }

    /**
     * Initializes the Filament Astrolabe Phase 4 canvas and interface.
     */
    function initGame() {
        cacheInterfaceElements();

        if (!initializeCanvas()) {
            setStatusMessage('Canvas initialization failed: HTML5 2D rendering context unavailable.');
            return;
        }

        syncHud();
        bindEvents();
        render();
        startAnimationLoop();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initGame);
    } else {
        initGame();
    }
})();
