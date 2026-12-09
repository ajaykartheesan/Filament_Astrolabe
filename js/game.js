'use strict';

const GAME_CONFIG = {
    gameId: 'G1351',
    title: 'Filament Astrolabe',
    category: 'Strategy',
    difficulty: 'Hard',
    canvasWidth: 960,
    canvasHeight: 600,
    colors: {
        voidBlack: '#03060c',
        deepNavy: '#07101f',
        chamberNavy: '#0c182c',
        gridLine: 'rgba(56, 232, 255, 0.08)',
        gridAxis: 'rgba(56, 232, 255, 0.2)',
        cyan: '#38e8ff',
        cyanDim: 'rgba(56, 232, 255, 0.28)',
        tungstenGold: '#ffbe4d',
        tungstenCore: '#ffe29a',
        tungstenGlow: 'rgba(255, 190, 77, 0.32)',
        textPrimary: '#e6f3ff',
        textMuted: '#8ea7c2'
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
    animationFrameId: null
};

const dom = {
    canvas: null,
    ctx: null,
    hudLevel: null,
    hudScore: null,
    hudTimer: null,
    statusBadge: null,
    statusMessage: null,
    btnStandby: null,
    btnGrid: null
};

function cacheDomElements() {
    dom.canvas = document.getElementById('gameCanvas');
    dom.ctx = dom.canvas ? dom.canvas.getContext('2d') : null;
    dom.hudLevel = document.getElementById('hud-level');
    dom.hudScore = document.getElementById('hud-score');
    dom.hudTimer = document.getElementById('hud-timer');
    dom.statusBadge = document.getElementById('status-badge');
    dom.statusMessage = document.getElementById('game-status');
    dom.btnStandby = document.getElementById('btn-standby');
    dom.btnGrid = document.getElementById('btn-grid');
}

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

function setStatusMessage(message) {
    if (dom.statusMessage) {
        dom.statusMessage.textContent = message;
    }
}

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
}

function drawLaboratoryBackground(ctx, width, height) {
    const bgGradient = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        40,
        width * 0.5,
        height * 0.5,
        width * 0.72
    );
    bgGradient.addColorStop(0, GAME_CONFIG.colors.chamberNavy);
    bgGradient.addColorStop(0.58, GAME_CONFIG.colors.deepNavy);
    bgGradient.addColorStop(1, GAME_CONFIG.colors.voidBlack);

    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, 0, width, height);

    if (gameState.showGrid) {
        const step = 40;
        ctx.save();
        ctx.strokeStyle = GAME_CONFIG.colors.gridLine;
        ctx.lineWidth = 1;

        for (let x = step; x < width; x += step) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, height);
            ctx.stroke();
        }

        for (let y = step; y < height; y += step) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
            ctx.stroke();
        }

        ctx.strokeStyle = GAME_CONFIG.colors.gridAxis;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(width * 0.5, 24);
        ctx.lineTo(width * 0.5, height - 24);
        ctx.moveTo(24, height * 0.5);
        ctx.lineTo(width - 24, height * 0.5);
        ctx.stroke();
        ctx.restore();
    }

    // Chamber corner calibration brackets
    const margin = 22;
    const arm = 24;
    ctx.save();
    ctx.strokeStyle = GAME_CONFIG.colors.cyanDim;
    ctx.lineWidth = 2;

    const corners = [
        [margin, margin, 1, 1],
        [width - margin, margin, -1, 1],
        [margin, height - margin, 1, -1],
        [width - margin, height - margin, -1, -1]
    ];

    for (const [cx, cy, dx, dy] of corners) {
        ctx.beginPath();
        ctx.moveTo(cx + arm * dx, cy);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx, cy + arm * dy);
        ctx.stroke();
    }
    ctx.restore();
}

function drawAstrolabePlaceholder(ctx, centerX, centerY, glowIntensity) {
    ctx.save();

    // Soft tungsten ambient aura behind placeholder
    const aura = ctx.createRadialGradient(centerX, centerY, 12, centerX, centerY, 195);
    aura.addColorStop(0, `rgba(255, 190, 77, ${0.14 + glowIntensity * 0.08})`);
    aura.addColorStop(0.5, 'rgba(56, 232, 255, 0.06)');
    aura.addColorStop(1, 'rgba(3, 6, 12, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(centerX, centerY, 195, 0, Math.PI * 2);
    ctx.fill();

    // Static outer housing ring
    ctx.strokeStyle = GAME_CONFIG.colors.cyanDim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(centerX, centerY, 170, 0, Math.PI * 2);
    ctx.stroke();

    // Static dashed calibration ring
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 232, 255, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.arc(centerX, centerY, 136, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Static tungsten filament placeholder ring
    ctx.save();
    ctx.strokeStyle = GAME_CONFIG.colors.tungstenGold;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = GAME_CONFIG.colors.tungstenGold;
    ctx.shadowBlur = 12 + glowIntensity * 8;
    ctx.beginPath();
    ctx.arc(centerX, centerY, 96, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Inner static reticle ring
    ctx.strokeStyle = 'rgba(230, 243, 255, 0.3)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(centerX, centerY, 54, 0, Math.PI * 2);
    ctx.stroke();

    // Static cardinal tick marks on outer housing
    ctx.strokeStyle = GAME_CONFIG.colors.cyan;
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i += 1) {
        const angle = (i * Math.PI) / 6;
        const innerR = i % 3 === 0 ? 156 : 163;
        const outerR = 176;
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
    ctx.arc(centerX, centerY, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Placeholder caption
    ctx.fillStyle = GAME_CONFIG.colors.textMuted;
    ctx.font = '600 12px "Cascadia Code", "Consolas", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ASTROLABE PLACEHOLDER // STANDBY', centerX, centerY + 208);

    ctx.restore();
}

function drawCanvasTelemetry(ctx, width, height) {
    ctx.save();
    ctx.font = '600 13px "Cascadia Code", "Consolas", monospace';

    ctx.textAlign = 'left';
    ctx.fillStyle = GAME_CONFIG.colors.cyan;
    ctx.fillText(`LEVEL: ${gameState.currentLevel}`, 38, 46);

    ctx.fillStyle = GAME_CONFIG.colors.tungstenGold;
    ctx.fillText(`SCORE: ${gameState.score}`, 38, 68);

    ctx.textAlign = 'right';
    ctx.fillStyle = GAME_CONFIG.colors.textMuted;
    ctx.fillText(`STATUS: ${gameState.status.toUpperCase()}`, width - 38, 46);
    ctx.fillText(`${GAME_CONFIG.gameId} // VACUUM LAB`, width - 38, height - 34);

    ctx.restore();
}

function render() {
    if (!dom.ctx || !dom.canvas) {
        return;
    }

    const { width, height } = dom.canvas;
    const glowIntensity = 0.5 + 0.5 * Math.sin(gameState.glowPhase);

    drawLaboratoryBackground(dom.ctx, width, height);
    drawAstrolabePlaceholder(dom.ctx, width * 0.5, height * 0.5, glowIntensity);
    drawCanvasTelemetry(dom.ctx, width, height);
}

function animate(timestamp) {
    if (!gameState.lastFrameTime) {
        gameState.lastFrameTime = timestamp;
    }

    const deltaSeconds = Math.min((timestamp - gameState.lastFrameTime) / 1000, 0.1);
    gameState.lastFrameTime = timestamp;
    gameState.glowPhase += deltaSeconds * 2;

    render();
    gameState.animationFrameId = window.requestAnimationFrame(animate);
}

function initGame() {
    cacheDomElements();

    if (!dom.canvas || !dom.ctx) {
        setStatusMessage('Canvas initialization failed: 2D context unavailable.');
        return;
    }

    dom.canvas.width = GAME_CONFIG.canvasWidth;
    dom.canvas.height = GAME_CONFIG.canvasHeight;

    syncHud();
    bindEvents();
    render();
    gameState.animationFrameId = window.requestAnimationFrame(animate);
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGame);
} else {
    initGame();
}
