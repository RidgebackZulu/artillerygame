// AI Commander - Controls enemy forces intelligently without cheating
import * as THREE from 'three';

export class AICommander {
    constructor(options = {}) {
        this.artillery = options.artillery || [];
        this.base = options.base;
        this.targetBase = options.targetBase;
        this.targetArtillery = options.targetArtillery || [];

        // AI state
        this.knownTargets = []; // Only targets we've seen
        this.lastShotResults = [];
        this.shotCorrections = new THREE.Vector2(0, 0);

        // AI personality/skill
        this.skillLevel = options.skillLevel || 0.7; // 0-1
        this.aggressiveness = 0.6;
        this.errorRange = (1 - this.skillLevel) * 20; // Degrees of error

        // Drone
        this.drone = null;
        this.hasDroneUp = false;

        // Decision weights
        this.priorities = {
            fire: 0.5,
            build: 0.2,
            drone: 0.2,
            move: 0.1
        };
    }

    takeTurn(gameState) {
        // Decide what action to take
        const decision = this.decideAction(gameState);

        switch (decision) {
            case 'fire':
                return this.executeFire(gameState);
            case 'build':
                return this.executeBuild(gameState);
            case 'drone':
                return this.executeDrone(gameState);
            case 'move':
                return this.executeMove(gameState);
            default:
                return this.executeFire(gameState);
        }
    }

    decideAction(gameState) {
        const gold = gameState.enemyGold || 0;

        // Prioritize drone if we have none up
        if (!this.hasDroneUp && gold > 100 && Math.random() < 0.4) {
            return 'drone';
        }

        // Build if we have lots of gold and low building count
        if (gold > 500 && this.base.buildings.length < 8 && Math.random() < 0.3) {
            return 'build';
        }

        // Move occasionally for repositioning
        if (Math.random() < 0.1) {
            return 'move';
        }

        // Default to firing
        return 'fire';
    }

    executeFire(gameState) {
        if (this.artillery.length === 0) {
            return { action: 'skip', reason: 'No artillery available' };
        }

        const gun = this.artillery[0]; // Use first gun for now

        // Select target
        const target = this.selectTarget();

        if (!target) {
            // No known targets, blind fire at enemy base center
            return this.blindFire(gun);
        }

        // Calculate firing solution
        const solution = this.calculateFiringSolution(gun, target);

        // Apply human-like error
        const errorAzimuth = (Math.random() - 0.5) * this.errorRange;
        const errorElevation = (Math.random() - 0.5) * this.errorRange * 0.5;

        // Apply corrections from previous shots
        solution.azimuth += errorAzimuth + this.shotCorrections.x;
        solution.elevation += errorElevation + this.shotCorrections.y;

        // Prepare fire
        gun.setAzimuth(solution.azimuth);
        gun.setElevation(solution.elevation);
        gun.setPower(solution.power);
        gun.openBreech();
        gun.loadShell('HE');
        gun.closeBreech();

        return {
            action: 'fire',
            artillery: gun,
            params: {
                azimuth: solution.azimuth,
                elevation: solution.elevation,
                power: solution.power,
                shellType: 'HE'
            },
            targetDescription: target ? target.name : 'Enemy base area'
        };
    }

    blindFire(gun) {
        // Fire at general direction of enemy base
        const direction = this.targetBase.center.clone().sub(gun.position);
        const azimuth = Math.atan2(direction.x, direction.z) * (180 / Math.PI);

        // Random elevation for area fire
        const elevation = 30 + Math.random() * 30;

        // Medium power
        const power = 4 + Math.floor(Math.random() * 3);

        gun.setAzimuth(azimuth);
        gun.setElevation(elevation);
        gun.setPower(power);
        gun.openBreech();
        gun.loadShell('HE');
        gun.closeBreech();

        return {
            action: 'fire',
            artillery: gun,
            params: {
                azimuth,
                elevation,
                power,
                shellType: 'HE'
            },
            targetDescription: 'Blind fire at enemy base'
        };
    }

    selectTarget() {
        // Prioritize based on threat and value
        if (this.knownTargets.length === 0) return null;

        // Sort by priority
        const sortedTargets = [...this.knownTargets].sort((a, b) => {
            // Artillery has highest priority
            if (a.type === 'artillery' && b.type !== 'artillery') return -1;
            if (b.type === 'artillery' && a.type !== 'artillery') return 1;

            // Then command center
            if (a.type === 'command_center') return -1;
            if (b.type === 'command_center') return 1;

            // Then by value
            return (b.value || 0) - (a.value || 0);
        });

        // Return highest priority target
        return sortedTargets[0];
    }

    calculateFiringSolution(gun, target) {
        const targetPos = target.position || this.targetBase.center;
        const distance = gun.position.distanceTo(targetPos);

        // Calculate azimuth
        const direction = targetPos.clone().sub(gun.position);
        const azimuth = Math.atan2(direction.x, direction.z) * (180 / Math.PI);

        // Calculate elevation and power for range
        // Simplified ballistics
        const { elevation, power } = this.calculateBallisticsForRange(distance);

        return { azimuth, elevation, power };
    }

    calculateBallisticsForRange(distance) {
        // Simplified calculation - find power and elevation to hit range
        // In reality this would be more complex

        // Higher distance = more power or higher angle
        let power = Math.min(7, Math.max(1, Math.floor(distance / 500)));
        let elevation = 45;

        if (distance > 3000) {
            power = 7;
            elevation = 50 + (distance - 3000) / 200;
        } else if (distance > 2000) {
            power = 5;
            elevation = 45 + (distance - 2000) / 100;
        } else {
            power = 4;
            elevation = 40 + distance / 100;
        }

        elevation = Math.min(80, elevation);

        return { elevation, power };
    }

    executeBuild(gameState) {
        const gold = gameState.enemyGold || 0;

        // Decide what to build based on needs
        let buildingType = 'wall';

        if (this.base.buildings.filter(b => b.type === 'bank').length < 2 && gold >= 600) {
            buildingType = 'bank';
        } else if (!this.base.buildings.some(b => b.type === 'radar') && gold >= 300) {
            buildingType = 'radar';
        } else if (Math.random() < 0.5 && gold >= 100) {
            buildingType = 'wall';
        } else if (gold >= 450) {
            buildingType = 'anti_air';
        }

        // Find valid build position
        const position = this.findBuildPosition();

        return {
            action: 'build',
            buildingType,
            position
        };
    }

    findBuildPosition() {
        // Find a position within base radius not occupied
        const angle = Math.random() * Math.PI * 2;
        const distance = 50 + Math.random() * 200;

        const position = this.base.center.clone();
        position.x += Math.cos(angle) * distance;
        position.z += Math.sin(angle) * distance;

        return position;
    }

    executeDrone(gameState) {
        // Create waypoints for reconnaissance
        const waypoints = [];

        // Circle around enemy base
        const enemyCenter = this.targetBase.center;
        const radius = 300;

        for (let i = 0; i < 4; i++) {
            const angle = (i / 4) * Math.PI * 2;
            waypoints.push(new THREE.Vector3(
                enemyCenter.x + Math.cos(angle) * radius,
                0, // Y will be set to altitude
                enemyCenter.z + Math.sin(angle) * radius
            ));
        }

        return {
            action: 'drone',
            waypoints
        };
    }

    executeMove(gameState) {
        if (this.artillery.length === 0) {
            return { action: 'skip' };
        }

        const gun = this.artillery[0];

        // Move to better position (closer to base protection)
        const towardBase = this.base.center.clone().sub(gun.position).normalize();
        const moveDistance = 50 + Math.random() * 50;

        // Sideways movement for variety
        const perpendicular = new THREE.Vector3(-towardBase.z, 0, towardBase.x);
        const moveDirection = towardBase.add(perpendicular.multiplyScalar(Math.random() - 0.5));

        return {
            action: 'move',
            artillery: gun,
            direction: moveDirection.normalize(),
            distance: moveDistance
        };
    }

    // Called when we observe something (via drone or directly)
    observeTarget(target, position) {
        const existing = this.knownTargets.find(t =>
            t.id === target.id || t.position?.equals(position)
        );

        if (existing) {
            existing.lastSeen = Date.now();
            existing.position = position.clone();
        } else {
            this.knownTargets.push({
                id: target.id || Math.random(),
                type: target.type || 'unknown',
                position: position.clone(),
                value: target.value || 100,
                name: target.name || 'Unknown target',
                lastSeen: Date.now()
            });
        }
    }

    // Called after each shot to learn
    recordShotResult(intended, actual) {
        // Calculate miss distance
        const missX = actual.x - intended.x;
        const missZ = actual.z - intended.z;

        this.lastShotResults.push({ missX, missZ });

        // Adjust corrections (human-like learning)
        const learningRate = 0.3;
        this.shotCorrections.x += -missX * learningRate * 0.01;
        this.shotCorrections.y += -missZ * learningRate * 0.01;

        // Limit corrections
        this.shotCorrections.clampLength(0, 10);
    }

    // Visual line of sight check
    canSee(position, fromPosition) {
        // Simplified - could do raycasting for terrain occlusion
        const distance = position.distanceTo(fromPosition || this.base.center);
        return distance < 500; // Base visual range
    }

    setDroneStatus(isUp) {
        this.hasDroneUp = isUp;
    }
}
