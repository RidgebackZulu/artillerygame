// UI Manager - Handles all HUD and panel interactions
import * as THREE from 'three';
import { Building } from '../base/BaseManager.js';

export class UIManager {
    constructor(game) {
        this.game = game;
        this.elements = {};
        this.activePanelId = null;
        this.selectedArtillery = null;
        this.selectedShellType = 'HE';
        this.breechState = 'closed';

        // Drone flight path waypoints
        this.droneWaypoints = [];
        this.pathMapCanvas = null;
        this.pathMapCtx = null;

        this.cacheElements();
        this.bindEvents();
        this.initDronePathMap();
        this.updateGold(this.game.economy?.gold || 5000);
    }

    cacheElements() {
        const ids = ['gold-amount', 'turn-number', 'game-time', 'weather-icon',
            'fire-control-panel', 'drone-panel', 'build-panel', 'shop-panel', 'intel-panel',
            'azimuth-display', 'azimuth-slider', 'elevation-display', 'elevation-slider',
            'power-display', 'power-slider', 'range-estimate', 'wind-info',
            'shell-options', 'breech', 'shell-chamber', 'loader-status',
            'btn-open-breech', 'btn-load-shell', 'btn-close-breech',
            'safety-switch', 'safety-label', 'fire-button',
            'drone-feed', 'path-map', 'build-grid', 'shop-grid', 'inventory-grid',
            'message-log', 'minimap', 'loading-screen', 'main-menu'];

        ids.forEach(id => {
            const key = id.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
            this.elements[key] = document.getElementById(id);
        });
    }

    bindEvents() {
        document.getElementById('btn-new-game')?.addEventListener('click', () => this.game.startGame());
        document.getElementById('btn-fire')?.addEventListener('click', () => this.togglePanel('fire-control-panel'));
        document.getElementById('btn-build')?.addEventListener('click', () => this.togglePanel('build-panel'));
        document.getElementById('btn-drone')?.addEventListener('click', () => this.togglePanel('drone-panel'));
        document.getElementById('btn-intel')?.addEventListener('click', () => this.togglePanel('intel-panel'));
        document.getElementById('btn-shop')?.addEventListener('click', () => this.togglePanel('shop-panel'));
        document.getElementById('btn-end-turn')?.addEventListener('click', () => this.endTurn());

        document.querySelectorAll('.close-btn').forEach(btn => btn.addEventListener('click', () => this.closeAllPanels()));
        document.querySelectorAll('.speed-btn').forEach(btn => {
            btn.addEventListener('click', e => this.game.setGameSpeed(parseInt(e.target.dataset.speed)));
        });

        this.elements.azimuthSlider?.addEventListener('input', e => this.updateAzimuth(parseFloat(e.target.value)));
        this.elements.elevationSlider?.addEventListener('input', e => this.updateElevation(parseFloat(e.target.value)));
        this.elements.powerSlider?.addEventListener('input', e => this.updatePower(parseInt(e.target.value)));

        this.elements.btnOpenBreech?.addEventListener('click', () => this.openBreech());
        this.elements.btnLoadShell?.addEventListener('click', () => this.loadShell());
        this.elements.btnCloseBreech?.addEventListener('click', () => this.closeBreech());
        this.elements.safetySwitch?.addEventListener('change', e => this.toggleSafety(e.target.checked));
        this.elements.fireButton?.addEventListener('click', () => this.fire());

        document.getElementById('drone-eo')?.addEventListener('click', () => this.setDroneMode('EO'));
        document.getElementById('drone-ir')?.addEventListener('click', () => this.setDroneMode('IR'));
        document.getElementById('btn-launch-drone')?.addEventListener('click', () => this.launchDrone());

        this.populateShellOptions();
        this.populateBuildGrid('structures');
        this.populateShopGrid('shells');
    }

    togglePanel(panelId) {
        const panel = document.getElementById(panelId);
        if (this.activePanelId === panelId) { this.closeAllPanels(); return; }
        this.closeAllPanels();
        panel?.classList.remove('hidden');
        this.activePanelId = panelId;
        if (panelId === 'fire-control-panel') {
            this.selectedArtillery = this.game.playerArtillery[0];
            this.updateFireControlDisplay();
        }
    }

    closeAllPanels() {
        document.querySelectorAll('.panel').forEach(p => p.classList.add('hidden'));
        this.activePanelId = null;
    }

    updateAzimuth(v) {
        if (this.elements.azimuthDisplay) this.elements.azimuthDisplay.textContent = v.toFixed(1) + '°';
        this.selectedArtillery?.setAzimuth(v);
        this.updateRangeEstimate();
    }

    updateElevation(v) {
        if (this.elements.elevationDisplay) this.elements.elevationDisplay.textContent = v.toFixed(1) + '°';
        this.selectedArtillery?.setElevation(v);
        this.updateRangeEstimate();
    }

    updatePower(v) {
        if (this.elements.powerDisplay) this.elements.powerDisplay.textContent = v.toString();
        this.selectedArtillery?.setPower(v);
        this.updateRangeEstimate();
    }

    updateRangeEstimate() {
        if (this.selectedArtillery && this.elements.rangeEstimate) {
            this.elements.rangeEstimate.textContent = this.selectedArtillery.calculateRange() + 'm';
        }
    }

    updateFireControlDisplay() {
        if (!this.selectedArtillery) return;
        const a = this.selectedArtillery;
        if (this.elements.azimuthSlider) { this.elements.azimuthSlider.value = a.azimuth; this.updateAzimuth(a.azimuth); }
        if (this.elements.elevationSlider) { this.elements.elevationSlider.value = a.elevation; this.updateElevation(a.elevation); }
        if (this.elements.powerSlider) { this.elements.powerSlider.value = a.power; this.updatePower(a.power); }
    }

    populateShellOptions() {
        if (!this.elements.shellOptions) return;
        const shells = [{ type: 'HE', icon: '💥' }, { type: 'AP', icon: '🎯' }, { type: 'SMOKE', icon: '💨' },
        { type: 'INCENDIARY', icon: '🔥' }, { type: 'CLUSTER', icon: '💣' }, { type: 'GUIDED', icon: '🚀' }];
        this.elements.shellOptions.innerHTML = shells.map(s => {
            const c = this.game.economy?.shellInventory.getCount(s.type) || 0;
            return `<div class="shell-option ${s.type === this.selectedShellType ? 'selected' : ''}" data-type="${s.type}">
        <span class="shell-icon">${s.icon}</span><span class="shell-name">${s.type}</span><span class="shell-count">x${c}</span></div>`;
        }).join('');
        this.elements.shellOptions.querySelectorAll('.shell-option').forEach(o =>
            o.addEventListener('click', () => this.selectShell(o.dataset.type)));
    }

    selectShell(type) {
        this.selectedShellType = type;
        this.elements.shellOptions?.querySelectorAll('.shell-option').forEach(o =>
            o.classList.toggle('selected', o.dataset.type === type));
    }

    openBreech() {
        if (this.breechState !== 'closed') return;
        this.breechState = 'open';
        this.elements.breech?.classList.add('open');
        this.updateLoaderButtons();
        this.selectedArtillery?.openBreech();
    }

    loadShell() {
        if (this.breechState !== 'open') return;
        if (!this.game.economy?.shellInventory.hasShell(this.selectedShellType)) {
            this.showMessage(`No ${this.selectedShellType} shells!`, 'danger'); return;
        }
        this.game.economy.shellInventory.useShell(this.selectedShellType);
        this.breechState = 'loaded';
        this.elements.shellChamber?.classList.add('loaded');
        this.updateLoaderButtons();
        this.selectedArtillery?.loadShell(this.selectedShellType);
        this.populateShellOptions();
    }

    closeBreech() {
        if (this.breechState !== 'loaded') return;
        this.breechState = 'closed';
        this.elements.breech?.classList.remove('open');
        this.updateLoaderButtons();
        this.selectedArtillery?.closeBreech();
        this.updateFireButton();
    }

    updateLoaderButtons() {
        if (this.elements.btnOpenBreech) this.elements.btnOpenBreech.disabled = this.breechState !== 'closed';
        if (this.elements.btnLoadShell) this.elements.btnLoadShell.disabled = this.breechState !== 'open';
        if (this.elements.btnCloseBreech) this.elements.btnCloseBreech.disabled = this.breechState !== 'loaded';
    }

    toggleSafety(isOff) {
        if (this.elements.safetyLabel) {
            this.elements.safetyLabel.textContent = isOff ? 'OFF' : 'ON';
            this.elements.safetyLabel.classList.toggle('off', isOff);
        }
        this.updateFireButton();
    }

    updateFireButton() {
        const canFire = this.selectedArtillery?.canFire() && this.elements.safetySwitch?.checked;
        if (this.elements.fireButton) this.elements.fireButton.disabled = !canFire;
    }

    fire() {
        console.log('[UIManager] Fire button clicked');
        console.log('[UIManager] selectedArtillery:', this.selectedArtillery);
        console.log('[UIManager] canFire:', this.selectedArtillery?.canFire());
        console.log('[UIManager] safety checked:', this.elements.safetySwitch?.checked);

        if (!this.selectedArtillery?.canFire()) {
            this.showMessage('Load a shell first!', 'warning');
            return;
        }
        if (!this.elements.safetySwitch?.checked) {
            this.showMessage('Disable safety first!', 'warning');
            return;
        }

        const result = this.game.turnManager.performAction({ type: 'fire' });
        console.log('[UIManager] performAction result:', result);

        if (result.success) {
            const a = this.selectedArtillery;
            // Get shell type BEFORE calling fire() which clears it
            const shellType = a.currentShell || this.selectedShellType;

            console.log('[UIManager] Firing with shell:', shellType);

            this.game.fireProjectile(a, {
                azimuth: a.azimuth,
                elevation: a.elevation,
                power: a.power,
                shellType: shellType,
                team: 'player'
            });

            this.showMessage('FIRING!', 'success');
            this.breechState = 'closed';
            this.elements.shellChamber?.classList.remove('loaded');
            this.updateLoaderButtons();
            this.updateFireButton();

            // End turn after delay
            setTimeout(() => {
                this.closeAllPanels();
                this.endTurn();
            }, 1500);
        } else {
            this.showMessage(result.reason || 'Cannot fire', 'warning');
        }
    }

    setDroneMode(mode) {
        document.getElementById('drone-eo')?.classList.toggle('active', mode === 'EO');
        document.getElementById('drone-ir')?.classList.toggle('active', mode === 'IR');
        this.game.playerDrone?.setCameraMode(mode);
    }

    launchDrone() {
        console.log('[UIManager] Launch drone clicked');
        if (this.game.economy?.droneCount <= 0) {
            this.showMessage('No drones available!', 'warning');
            return;
        }
        if (this.game.playerDrone?.isFlying) {
            this.showMessage('Drone already deployed!', 'warning');
            return;
        }
        if (this.droneWaypoints.length === 0) {
            this.showMessage('Click on the map to set waypoints first!', 'warning');
            return;
        }

        const result = this.game.turnManager.performAction({ type: 'drone' });
        console.log('[UIManager] performAction result:', result);

        if (result.success) {
            this.game.economy.useDrone();
            const drone = this.game.launchDrone('player', [...this.droneWaypoints]);
            drone.launch();
            this.showMessage('Drone launched! Watch the video feed.', 'success');

            // Enable recall button
            const recallBtn = document.getElementById('btn-recall-drone');
            if (recallBtn) recallBtn.disabled = false;
        } else {
            this.showMessage(result.reason || 'Cannot launch drone', 'warning');
        }
    }

    // Note: updateDroneFeed is defined at the bottom of the file

    populateBuildGrid(cat) {
        if (!this.elements.buildGrid) return;
        const bldgs = {
            structures: [{ type: 'bank', icon: '🏦', cost: 600 }, { type: 'armory', icon: '🔧', cost: 400 }, { type: 'factory', icon: '🏭', cost: 500 }],
            defenses: [{ type: 'wall', icon: '🧱', cost: 100 }, { type: 'shield_generator', icon: '🛡️', cost: 800 }],
            weapons: [{ type: 'mortar', icon: '🎯', cost: 800 }, { type: 'howitzer', icon: '💥', cost: 1500 }]
        };
        this.elements.buildGrid.innerHTML = (bldgs[cat] || []).map(b =>
            `<div class="build-item" data-type="${b.type}"><span class="item-icon">${b.icon}</span>
       <span class="item-name">${b.type}</span><span class="item-cost">💰${b.cost}</span></div>`).join('');
    }

    populateShopGrid(cat) {
        if (!this.elements.shopGrid) return;
        const catalog = this.game.economy?.getShopCatalog() || {};
        const icons = { HE: '💥', AP: '🎯', SMOKE: '💨', INCENDIARY: '🔥', CLUSTER: '💣', GUIDED: '🚀', drone: '🛸' };
        this.elements.shopGrid.innerHTML = (catalog[cat] || []).map(i =>
            `<div class="shop-item" data-type="${i.type}"><span class="item-icon">${icons[i.type] || '📦'}</span>
       <span class="item-name">${i.type}</span><span class="item-cost">💰${i.price}</span></div>`).join('');
        this.elements.shopGrid.querySelectorAll('.shop-item').forEach(el =>
            el.addEventListener('click', () => this.buyItem(cat, el.dataset.type)));
    }

    buyItem(cat, type) {
        let r = cat === 'shells' ? this.game.economy.buyShells(type, 5) :
            cat === 'drones' ? this.game.economy.buyDrone() : null;
        if (r?.success) {
            this.showMessage(`Purchased ${type}!`, 'success');
            this.updateGold(this.game.economy.gold);
            this.populateShopGrid(cat);
        } else this.showMessage(r?.reason || 'Failed', 'danger');
    }

    endTurn() {
        console.log('[UIManager] End turn clicked, isPlayerTurn:', this.game.turnManager.isPlayerTurn);
        if (this.game.turnManager.isPlayerTurn) {
            this.game.turnManager.endPlayerTurn();
        } else {
            this.showMessage('Not your turn!', 'warning');
        }
    }

    update() {
        this.updateTimeDisplay();
        this.updateMinimap();
        // Keep gold display in sync
        if (this.game.economy) this.updateGold(this.game.economy.gold);
    }

    updateTimeDisplay() {
        if (!this.elements.gameTime || !this.game) return;
        const h = Math.floor(this.game.gameTime), m = Math.floor((this.game.gameTime % 1) * 60);
        this.elements.gameTime.textContent = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
        const icons = { clear: '☀️', cloudy: '☁️', rain: '🌧️', snow: '❄️', fog: '🌫️' };
        if (this.elements.weatherIcon && this.game.weather)
            this.elements.weatherIcon.textContent = icons[this.game.weather.currentWeather] || '☀️';
    }

    updateMinimap() {
        const c = this.elements.minimap; if (!c) return;
        const ctx = c.getContext('2d'), w = c.width, h = c.height, s = w / 5000;
        ctx.fillStyle = '#0a1a0f'; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#00ff66';
        const pc = this.game?.playerBase?.center || { x: 0, z: -300 };
        ctx.fillRect((pc.x + 2500) * s - 5, (pc.z + 2500) * s - 5, 10, 10);
        ctx.fillStyle = '#ff3333';
        const ec = this.game?.enemyBase?.center || { x: 0, z: 2500 };
        ctx.fillRect((ec.x + 2500) * s - 5, (ec.z + 2500) * s - 5, 10, 10);
    }

    updateGold(a) { if (this.elements.goldAmount) this.elements.goldAmount.textContent = a.toLocaleString(); }
    updateTurn(n) { if (this.elements.turnNumber) this.elements.turnNumber.textContent = n; }
    updateSpeedButtons(sp) { document.querySelectorAll('.speed-btn').forEach(b => b.classList.toggle('active', parseInt(b.dataset.speed) === sp)); }

    showMessage(text, type = 'info') {
        if (!this.elements.messageLog) return;
        const m = document.createElement('div'); m.className = `message ${type}`; m.textContent = text;
        this.elements.messageLog.appendChild(m);
        while (this.elements.messageLog.children.length > 5) this.elements.messageLog.removeChild(this.elements.messageLog.firstChild);
        setTimeout(() => m.remove(), 10000);
    }

    handleSelection(o) { if (o.userData?.building) this.showMessage(`${o.userData.building.getIcon()} ${o.userData.building.getName()}`, 'info'); }
    showVictoryScreen() { this.showMessage('🏆 VICTORY!', 'success'); }
    showDefeatScreen() { this.showMessage('💀 DEFEAT!', 'danger'); }

    // === DRONE FLIGHT PATH EDITOR ===
    initDronePathMap() {
        this.pathMapCanvas = document.getElementById('path-map');
        if (!this.pathMapCanvas) return;

        this.pathMapCanvas.width = 200;
        this.pathMapCanvas.height = 200;
        this.pathMapCtx = this.pathMapCanvas.getContext('2d');

        // Click to add waypoints
        this.pathMapCanvas.addEventListener('click', (e) => {
            const rect = this.pathMapCanvas.getBoundingClientRect();
            const x = (e.clientX - rect.left) / rect.width;
            const y = (e.clientY - rect.top) / rect.height;

            // Convert to world coordinates (5000x5000 map centered at 0,0)
            const worldX = (x - 0.5) * 5000;
            const worldZ = (y - 0.5) * 5000;

            this.droneWaypoints.push(new THREE.Vector3(worldX, 300, worldZ));
            this.renderPathMap();
            this.showMessage(`Waypoint ${this.droneWaypoints.length} added`, 'info');
        });

        // Clear path button
        document.getElementById('btn-clear-path')?.addEventListener('click', () => {
            this.droneWaypoints = [];
            this.renderPathMap();
            this.showMessage('Flight path cleared', 'info');
        });

        this.renderPathMap();
    }

    renderPathMap() {
        if (!this.pathMapCtx) return;
        const ctx = this.pathMapCtx;
        const w = this.pathMapCanvas.width;
        const h = this.pathMapCanvas.height;

        // Background - dark green grid
        ctx.fillStyle = '#0a1a0f';
        ctx.fillRect(0, 0, w, h);

        // Grid lines
        ctx.strokeStyle = '#1a3a1f';
        ctx.lineWidth = 0.5;
        for (let i = 0; i <= 10; i++) {
            ctx.beginPath();
            ctx.moveTo(i * w / 10, 0);
            ctx.lineTo(i * w / 10, h);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, i * h / 10);
            ctx.lineTo(w, i * h / 10);
            ctx.stroke();
        }

        // Draw bases
        const toMapX = (x) => ((x / 5000) + 0.5) * w;
        const toMapY = (z) => ((z / 5000) + 0.5) * h;

        // Player base (green square)
        const pc = this.game?.playerBase?.center || { x: 0, z: -300 };
        ctx.fillStyle = '#00ff66';
        ctx.fillRect(toMapX(pc.x) - 6, toMapY(pc.z) - 6, 12, 12);
        ctx.fillStyle = '#fff';
        ctx.font = '8px monospace';
        ctx.fillText('BASE', toMapX(pc.x) - 12, toMapY(pc.z) + 18);

        // Enemy base (red square)
        const ec = this.game?.enemyBase?.center || { x: 0, z: 2500 };
        ctx.fillStyle = '#ff3333';
        ctx.fillRect(toMapX(ec.x) - 6, toMapY(ec.z) - 6, 12, 12);
        ctx.fillStyle = '#fff';
        ctx.fillText('ENEMY', toMapX(ec.x) - 14, toMapY(ec.z) + 18);

        // Draw flight path
        if (this.droneWaypoints.length > 0) {
            ctx.strokeStyle = '#00ffff';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 3]);
            ctx.beginPath();

            // Start from player base
            ctx.moveTo(toMapX(pc.x), toMapY(pc.z));

            // Draw path through waypoints
            this.droneWaypoints.forEach((wp, i) => {
                ctx.lineTo(toMapX(wp.x), toMapY(wp.z));
            });
            ctx.stroke();
            ctx.setLineDash([]);

            // Draw waypoint markers
            this.droneWaypoints.forEach((wp, i) => {
                ctx.fillStyle = '#00ffff';
                ctx.beginPath();
                ctx.arc(toMapX(wp.x), toMapY(wp.z), 5, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#000';
                ctx.font = 'bold 8px monospace';
                ctx.fillText((i + 1).toString(), toMapX(wp.x) - 3, toMapY(wp.z) + 3);
            });
        }

        // Draw active drone position if flying
        if (this.game?.playerDrone?.isFlying) {
            const dp = this.game.playerDrone.position;
            ctx.fillStyle = '#ffff00';
            ctx.beginPath();
            ctx.moveTo(toMapX(dp.x), toMapY(dp.z) - 8);
            ctx.lineTo(toMapX(dp.x) + 6, toMapY(dp.z) + 4);
            ctx.lineTo(toMapX(dp.x) - 6, toMapY(dp.z) + 4);
            ctx.closePath();
            ctx.fill();
        }
    }

    // === DRONE VIDEO FEED ===
    updateDroneFeed(drone) {
        if (!drone?.isFlying) return;

        // Update text displays
        const zoomEl = document.getElementById('drone-zoom');
        const fuelEl = document.getElementById('drone-fuel');
        const altEl = document.getElementById('drone-altitude');
        const coordsEl = document.getElementById('drone-coords');

        if (zoomEl) zoomEl.textContent = `${drone.cameraZoom}x`;
        if (fuelEl) fuelEl.textContent = `FUEL: ${drone.getFuelPercent()}%`;
        if (altEl) altEl.textContent = `ALT: ${Math.round(drone.position.y)}m`;
        if (coordsEl) coordsEl.textContent = `X:${Math.round(drone.position.x)} Z:${Math.round(drone.position.z)}`;

        // Render simple drone view to canvas
        const feedCanvas = document.getElementById('drone-feed');
        if (!feedCanvas) return;

        const ctx = feedCanvas.getContext('2d');
        feedCanvas.width = 300;
        feedCanvas.height = 200;

        // Simulate drone camera view - green thermal-style
        const mode = drone.cameraMode || 'EO';
        if (mode === 'IR') {
            // Thermal/IR mode - black background with heat signatures
            ctx.fillStyle = '#000';
            ctx.fillRect(0, 0, 300, 200);

            // Draw "heat signatures" for enemy base
            ctx.fillStyle = '#ff0';
            ctx.beginPath();
            ctx.arc(150, 80, 20, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#f80';
            ctx.beginPath();
            ctx.arc(130, 100, 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(170, 90, 12, 0, Math.PI * 2);
            ctx.fill();
        } else {
            // EO mode - green tinted aerial view
            ctx.fillStyle = '#1a3a1a';
            ctx.fillRect(0, 0, 300, 200);

            // Draw terrain features
            ctx.fillStyle = '#2a4a2a';
            ctx.fillRect(20, 50, 80, 60);
            ctx.fillRect(180, 80, 100, 40);
            ctx.fillStyle = '#3a5a3a';
            ctx.fillRect(100, 120, 60, 50);

            // Draw target buildings
            ctx.fillStyle = '#4a2a2a';
            ctx.fillRect(130, 60, 40, 30);
            ctx.fillRect(150, 95, 25, 20);
        }

        // Crosshair overlay
        ctx.strokeStyle = mode === 'IR' ? '#0f0' : '#fff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(150, 0);
        ctx.lineTo(150, 200);
        ctx.moveTo(0, 100);
        ctx.lineTo(300, 100);
        ctx.stroke();

        // Targeting reticle
        ctx.beginPath();
        ctx.arc(150, 100, 30, 0, Math.PI * 2);
        ctx.stroke();

        // Update path map too
        this.renderPathMap();
    }
}

