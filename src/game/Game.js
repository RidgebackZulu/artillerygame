// Artillery Command - Main Game Class
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Terrain } from '../world/Terrain.js';
import { Sky } from '../world/Sky.js';
import { Weather } from '../world/Weather.js';
import { ArtilleryPiece } from '../artillery/ArtilleryPiece.js';
import { Projectile } from '../artillery/Projectile.js';
import { BaseManager } from '../base/BaseManager.js';
import { Drone } from '../drone/Drone.js';
import { AICommander } from '../ai/AICommander.js';
import { TurnManager } from './TurnManager.js';
import { Economy } from './Economy.js';
import { UIManager } from '../ui/UIManager.js';
import { SoundManager } from '../audio/SoundManager.js';

export class Game {
    constructor() {
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.controls = null;
        this.clock = new THREE.Clock();

        // Game systems
        this.terrain = null;
        this.sky = null;
        this.weather = null;
        this.turnManager = null;
        this.economy = null;
        this.uiManager = null;
        this.soundManager = null;

        // Game objects
        this.playerArtillery = [];
        this.enemyArtillery = [];
        this.projectiles = [];
        this.playerBase = null;
        this.enemyBase = null;
        this.playerDrone = null;
        this.enemyDrone = null;
        this.aiCommander = null;

        // Game state
        this.gameTime = 10; // 10 AM start - bright daylight
        this.gameSpeed = 1;
        this.isPaused = false;
        this.isPlayerTurn = true;

        // Raycasting
        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();
    }

    async init() {
        this.updateLoadingProgress(10, 'Creating renderer...');
        this.setupRenderer();

        this.updateLoadingProgress(20, 'Building scene...');
        this.setupScene();

        this.updateLoadingProgress(30, 'Generating terrain...');
        await this.setupWorld();

        this.updateLoadingProgress(50, 'Deploying artillery...');
        await this.setupArtillery();

        this.updateLoadingProgress(60, 'Constructing bases...');
        await this.setupBases();

        this.updateLoadingProgress(70, 'Initializing AI...');
        this.setupAI();

        this.updateLoadingProgress(80, 'Loading systems...');
        this.setupGameSystems();

        this.updateLoadingProgress(90, 'Preparing UI...');
        this.setupUI();

        this.updateLoadingProgress(95, 'Starting audio...');
        this.setupAudio();

        this.updateLoadingProgress(100, 'Ready!');

        // Start game loop
        this.setupEventListeners();
        this.animate();

        // Hide loading screen after brief delay
        setTimeout(() => {
            document.getElementById('loading-screen').classList.add('hidden');
            document.getElementById('main-menu').classList.remove('hidden');
        }, 500);
    }

    updateLoadingProgress(percent, text) {
        const progress = document.getElementById('loading-progress');
        const loadingText = document.getElementById('loading-text');
        if (progress) progress.style.width = percent + '%';
        if (loadingText) loadingText.textContent = text;
    }

    setupRenderer() {
        const canvas = document.getElementById('game-canvas');

        this.renderer = new THREE.WebGLRenderer({
            canvas,
            antialias: true,
            powerPreference: 'high-performance'
        });

        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    }

    setupScene() {
        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.Fog(0x88aa88, 100, 5000);

        // Camera - positioned behind player base looking toward enemy
        this.camera = new THREE.PerspectiveCamera(
            60,
            window.innerWidth / window.innerHeight,
            1,
            10000
        );
        // Position camera behind player base (which is at z=-300) looking forward
        // Artillery is at z=-200, base at z=-300
        this.camera.position.set(0, 100, -450);

        // Controls
        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        this.controls.maxPolarAngle = Math.PI / 2.5; // Prevent going too low
        this.controls.minDistance = 30; // Prevent clipping into ground
        this.controls.maxDistance = 2000;
        // Target the artillery position looking forward
        this.controls.target.set(0, 10, 0);
    }

    async setupWorld() {
        // Create terrain (5km x 5km battlefield)
        this.terrain = new Terrain(5000, 5000);
        this.scene.add(this.terrain.mesh);

        // Create sky system
        this.sky = new Sky();
        // Disable sky mesh - it was blocking the scene
        // this.scene.add(this.sky.skyMesh);
        this.scene.add(this.sky.sunLight);
        this.scene.add(this.sky.moonLight);
        this.scene.add(this.sky.ambientLight);

        // Use solid blue background instead
        this.scene.background = new THREE.Color(0x87CEEB);

        // Add strong hemisphere light for good ambient lighting
        const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444422, 2.0);
        this.scene.add(hemiLight);

        // Add extra directional light
        const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
        dirLight.position.set(100, 200, 100);
        this.scene.add(dirLight);

        // Create weather system
        this.weather = new Weather(this.scene);
    }

    async setupArtillery() {
        // Player's starting artillery (positioned at friendly base area)
        const playerArt = new ArtilleryPiece({
            position: new THREE.Vector3(0, 0, -200),
            team: 'player',
            type: 'howitzer'
        });
        this.playerArtillery.push(playerArt);
        this.scene.add(playerArt.group);

        // Enemy artillery (positioned at enemy base area, several km away)
        const enemyArt = new ArtilleryPiece({
            position: new THREE.Vector3(0, 0, 2500),
            team: 'enemy',
            type: 'howitzer'
        });
        this.enemyArtillery.push(enemyArt);
        this.scene.add(enemyArt.group);
    }

    async setupBases() {
        // Player base
        this.playerBase = new BaseManager({
            center: new THREE.Vector3(0, 0, -300),
            team: 'player'
        });
        this.playerBase.buildings.forEach(b => this.scene.add(b.mesh));

        // Enemy base (2.5km away)
        this.enemyBase = new BaseManager({
            center: new THREE.Vector3(0, 0, 2500),
            team: 'enemy'
        });
        this.enemyBase.buildings.forEach(b => this.scene.add(b.mesh));
    }

    setupAI() {
        this.aiCommander = new AICommander({
            artillery: this.enemyArtillery,
            base: this.enemyBase,
            targetBase: this.playerBase,
            targetArtillery: this.playerArtillery
        });
    }

    setupGameSystems() {
        // Turn manager
        this.turnManager = new TurnManager(this);

        // Economy
        this.economy = new Economy({
            startingGold: 5000
        });
    }

    setupUI() {
        this.uiManager = new UIManager(this);
    }

    setupAudio() {
        this.soundManager = new SoundManager();
    }

    setupEventListeners() {
        // Window resize
        window.addEventListener('resize', () => this.onWindowResize());

        // Mouse events for raycasting
        window.addEventListener('mousemove', (e) => this.onMouseMove(e));
        window.addEventListener('click', (e) => this.onClick(e));

        // Keyboard
        window.addEventListener('keydown', (e) => this.onKeyDown(e));
    }

    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    onMouseMove(event) {
        this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
        this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    }

    onClick(event) {
        // Raycast for selection
        this.raycaster.setFromCamera(this.mouse, this.camera);

        // Check for clickable objects
        const objects = [];
        this.playerArtillery.forEach(a => objects.push(a.group));
        this.playerBase.buildings.forEach(b => objects.push(b.mesh));

        const intersects = this.raycaster.intersectObjects(objects, true);

        if (intersects.length > 0) {
            this.uiManager.handleSelection(intersects[0].object);
        }
    }

    onKeyDown(event) {
        switch (event.key) {
            case 'Escape':
                this.uiManager.closeAllPanels();
                break;
            case ' ':
                this.togglePause();
                break;
        }
    }

    togglePause() {
        this.isPaused = !this.isPaused;
    }

    setGameSpeed(speed) {
        this.gameSpeed = speed;
        this.uiManager.updateSpeedButtons(speed);
    }

    fireProjectile(artillery, params) {
        console.log('[Game] Firing projectile with params:', params);

        const muzzlePos = artillery.getMuzzlePosition();
        console.log('[Game] Muzzle position:', muzzlePos);

        const projectile = new Projectile({
            startPosition: muzzlePos,
            azimuth: params.azimuth,
            elevation: params.elevation,
            power: params.power,
            shellType: params.shellType,
            wind: this.weather?.wind || new THREE.Vector3()
        });

        this.projectiles.push(projectile);
        this.scene.add(projectile.mesh);
        console.log('[Game] Projectile added to scene at:', projectile.position);

        // Create muzzle flash effect
        this.createMuzzleFlash(muzzlePos);

        // Play sound
        this.soundManager?.play('fire');

        // Trigger artillery recoil
        artillery.fire();

        return projectile;
    }

    createMuzzleFlash(position) {
        // Create bright orange flash sphere
        const flashGeometry = new THREE.SphereGeometry(5, 16, 16);
        const flashMaterial = new THREE.MeshBasicMaterial({
            color: 0xffaa00,
            transparent: true,
            opacity: 1
        });
        const flash = new THREE.Mesh(flashGeometry, flashMaterial);
        flash.position.copy(position);
        this.scene.add(flash);

        // Create light that illuminates surroundings
        const flashLight = new THREE.PointLight(0xffaa00, 5, 100);
        flashLight.position.copy(position);
        this.scene.add(flashLight);

        // Animate flash fading out
        let opacity = 1;
        const fadeInterval = setInterval(() => {
            opacity -= 0.1;
            flashMaterial.opacity = opacity;
            flashLight.intensity = opacity * 5;

            if (opacity <= 0) {
                clearInterval(fadeInterval);
                this.scene.remove(flash);
                this.scene.remove(flashLight);
                flashGeometry.dispose();
                flashMaterial.dispose();
            }
        }, 30);
    }

    launchDrone(team, waypoints) {
        const startPos = team === 'player'
            ? this.playerBase.center.clone()
            : this.enemyBase.center.clone();

        const drone = new Drone({
            position: startPos,
            team,
            waypoints
        });

        if (team === 'player') {
            this.playerDrone = drone;
        } else {
            this.enemyDrone = drone;
        }

        this.scene.add(drone.group);
        return drone;
    }

    updateProjectiles(delta) {
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const projectile = this.projectiles[i];
            projectile.update(delta, this.weather.wind);

            // Check for ground impact
            const terrainHeight = this.terrain.getHeightAt(
                projectile.position.x,
                projectile.position.z
            );

            if (projectile.position.y <= terrainHeight) {
                // Impact!
                this.handleImpact(projectile);
                this.scene.remove(projectile.mesh);
                this.projectiles.splice(i, 1);
            }

            // Check for building/unit hits
            const hit = this.checkCollisions(projectile);
            if (hit) {
                this.handleImpact(projectile, hit);
                this.scene.remove(projectile.mesh);
                this.projectiles.splice(i, 1);
            }
        }
    }

    checkCollisions(projectile) {
        // Check enemy buildings
        for (const building of this.enemyBase.buildings) {
            if (building.boundingBox.containsPoint(projectile.position)) {
                return { type: 'building', target: building };
            }
        }

        // Check enemy artillery
        for (const artillery of this.enemyArtillery) {
            if (artillery.boundingBox.containsPoint(projectile.position)) {
                return { type: 'artillery', target: artillery };
            }
        }

        return null;
    }

    handleImpact(projectile, hit = null) {
        // Create explosion effect
        this.createExplosion(projectile.position, projectile.shellType);

        // Play explosion sound
        this.soundManager.play('explosion');

        if (hit) {
            // Apply damage
            const damage = projectile.calculateDamage(hit.type);
            hit.target.takeDamage(damage);

            // Award gold for hits
            if (projectile.team === 'player') {
                const goldReward = Math.floor(damage * 0.5);
                this.economy.addGold(goldReward);
                this.uiManager.showMessage(`Hit! +${goldReward} gold`, 'success');
            }

            // Check if destroyed
            if (hit.target.health <= 0) {
                this.handleDestruction(hit);
            }
        }
    }

    createExplosion(position, shellType) {
        // Explosion particle effect
        const explosionGeometry = new THREE.SphereGeometry(5, 16, 16);
        const explosionMaterial = new THREE.MeshBasicMaterial({
            color: 0xff6600,
            transparent: true,
            opacity: 1
        });
        const explosion = new THREE.Mesh(explosionGeometry, explosionMaterial);
        explosion.position.copy(position);
        this.scene.add(explosion);

        // Animate explosion
        const startTime = this.clock.getElapsedTime();
        const animate = () => {
            const elapsed = this.clock.getElapsedTime() - startTime;
            if (elapsed < 1) {
                explosion.scale.setScalar(1 + elapsed * 10);
                explosion.material.opacity = 1 - elapsed;
                requestAnimationFrame(animate);
            } else {
                this.scene.remove(explosion);
            }
        };
        animate();
    }

    handleDestruction(hit) {
        if (hit.type === 'building') {
            this.enemyBase.removeBuilding(hit.target);
            this.scene.remove(hit.target.mesh);

            const goldReward = hit.target.value;
            this.economy.addGold(goldReward);
            this.uiManager.showMessage(`Building destroyed! +${goldReward} gold`, 'success');
        } else if (hit.type === 'artillery') {
            const index = this.enemyArtillery.indexOf(hit.target);
            if (index > -1) {
                this.enemyArtillery.splice(index, 1);
                this.scene.remove(hit.target.group);
            }

            this.economy.addGold(500);
            this.uiManager.showMessage(`Enemy artillery destroyed! +500 gold`, 'success');
        }

        // Check win condition
        this.checkWinCondition();
    }

    checkWinCondition() {
        // Win if enemy command center destroyed or all artillery destroyed
        const enemyCC = this.enemyBase.buildings.find(b => b.type === 'command_center');

        if (!enemyCC || this.enemyArtillery.length === 0) {
            this.victory();
        }

        // Check loss condition
        const playerCC = this.playerBase.buildings.find(b => b.type === 'command_center');

        if (!playerCC || this.playerArtillery.length === 0) {
            this.defeat();
        }
    }

    victory() {
        this.isPaused = true;
        this.uiManager.showVictoryScreen();
    }

    defeat() {
        this.isPaused = true;
        this.uiManager.showDefeatScreen();
    }

    startGame() {
        document.getElementById('main-menu').classList.add('hidden');

        // Initialize sky for current game time
        this.sky.update(this.gameTime);
        console.log('[Game] Started - gameTime:', this.gameTime);

        this.turnManager.startGame();
    }

    animate() {
        requestAnimationFrame(() => this.animate());

        if (this.isPaused) {
            this.controls.update();
            this.renderer.render(this.scene, this.camera);
            return;
        }

        const delta = this.clock.getDelta() * this.gameSpeed;

        // Update world
        this.updateGameTime(delta);
        this.sky.update(this.gameTime);
        this.weather.update(delta);

        // Update game objects
        this.playerArtillery.forEach(a => a.update(delta));
        this.enemyArtillery.forEach(a => a.update(delta));
        this.updateProjectiles(delta);

        // Update drones
        if (this.playerDrone) {
            this.playerDrone.update(delta, this.weather.wind);
            this.uiManager.updateDroneFeed(this.playerDrone);
        }
        if (this.enemyDrone) {
            this.enemyDrone.update(delta, this.weather.wind);
        }

        // Update controls
        this.controls.update();

        // Update UI
        this.uiManager.update();

        // Render
        this.renderer.render(this.scene, this.camera);
    }

    updateGameTime(delta) {
        // 1 real second = 1 game minute at 1x speed
        this.gameTime += (delta / 60);
        if (this.gameTime >= 24) {
            this.gameTime -= 24;
        }

        // Update fog color based on time
        const isDaytime = this.gameTime > 6 && this.gameTime < 18;
        const fogColor = isDaytime ? 0x88aa88 : 0x112211;
        this.scene.fog.color.setHex(fogColor);
    }
}
