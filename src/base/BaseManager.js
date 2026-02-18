// Base Manager - Handles base buildings, defenses, and construction
import * as THREE from 'three';

export class BaseManager {
    constructor(options = {}) {
        this.center = options.center || new THREE.Vector3(0, 0, 0);
        this.team = options.team || 'player';
        this.radius = 500; // Maximum build radius

        this.buildings = [];
        this.defenses = [];

        // Create starting buildings
        this.createStartingBase();
    }

    createStartingBase() {
        // Command Center (required, must survive)
        const commandCenter = new Building({
            type: 'command_center',
            position: this.center.clone(),
            team: this.team
        });
        this.buildings.push(commandCenter);

        // Armory
        const armory = new Building({
            type: 'armory',
            position: this.center.clone().add(new THREE.Vector3(50, 0, 0)),
            team: this.team
        });
        this.buildings.push(armory);

        // Bank
        const bank = new Building({
            type: 'bank',
            position: this.center.clone().add(new THREE.Vector3(-50, 0, 0)),
            team: this.team
        });
        this.buildings.push(bank);

        // Some walls
        for (let i = -2; i <= 2; i++) {
            if (i === 0) continue;
            const wall = new Building({
                type: 'wall',
                position: this.center.clone().add(new THREE.Vector3(i * 20, 0, -100)),
                team: this.team
            });
            this.buildings.push(wall);
        }
    }

    canBuild(position) {
        // Check if within radius
        const distance = position.distanceTo(this.center);
        if (distance > this.radius) {
            return { valid: false, reason: 'Too far from base center' };
        }

        // Check collision with existing buildings
        for (const building of this.buildings) {
            const buildingDist = position.distanceTo(building.position);
            if (buildingDist < 15) {
                return { valid: false, reason: 'Too close to another building' };
            }
        }

        return { valid: true };
    }

    build(type, position, gold) {
        const cost = Building.getCost(type);
        if (gold < cost) {
            return { success: false, reason: 'Not enough gold', cost };
        }

        const canBuild = this.canBuild(position);
        if (!canBuild.valid) {
            return { success: false, reason: canBuild.reason };
        }

        const building = new Building({
            type,
            position: position.clone(),
            team: this.team
        });

        this.buildings.push(building);

        return { success: true, building, cost };
    }

    removeBuilding(building) {
        const index = this.buildings.indexOf(building);
        if (index > -1) {
            this.buildings.splice(index, 1);
        }
    }

    sellBuilding(building) {
        const value = Math.floor(building.value * 0.5);
        this.removeBuilding(building);
        return value;
    }

    getIncome() {
        let income = 0;
        for (const building of this.buildings) {
            income += building.getIncome();
        }
        return income;
    }

    getTotalValue() {
        let value = 0;
        for (const building of this.buildings) {
            value += building.value;
        }
        return value;
    }

    repair(building, gold) {
        const repairCost = Math.ceil((building.maxHealth - building.health) * 0.5);
        if (gold >= repairCost) {
            building.health = building.maxHealth;
            return { success: true, cost: repairCost };
        }
        return { success: false, reason: 'Not enough gold', cost: repairCost };
    }
}

export class Building {
    constructor(options = {}) {
        this.type = options.type || 'wall';
        this.position = options.position || new THREE.Vector3();
        this.team = options.team || 'player';

        // Get stats for this building type
        const stats = this.getStats();
        this.maxHealth = stats.health;
        this.health = this.maxHealth;
        this.value = stats.cost;
        this.income = stats.income || 0;
        this.special = stats.special || null;

        // Visual
        this.mesh = this.createMesh();
        this.boundingBox = new THREE.Box3().setFromObject(this.mesh);
    }

    static getCost(type) {
        const costs = {
            command_center: 1000,
            armory: 400,
            factory: 500,
            repair_bay: 350,
            bank: 600,
            wall: 100,
            shield_generator: 800,
            radar: 300,
            anti_air: 450
        };
        return costs[type] || 100;
    }

    getStats() {
        const stats = {
            command_center: {
                health: 500,
                cost: 1000,
                income: 50,
                special: 'victory_condition'
            },
            armory: {
                health: 200,
                cost: 400,
                income: 10,
                special: 'unlock_shells'
            },
            factory: {
                health: 250,
                cost: 500,
                income: 15,
                special: 'faster_build'
            },
            repair_bay: {
                health: 150,
                cost: 350,
                income: 5,
                special: 'auto_repair'
            },
            bank: {
                health: 150,
                cost: 600,
                income: 100,
                special: null
            },
            wall: {
                health: 300,
                cost: 100,
                income: 0,
                special: 'blocks_shells'
            },
            shield_generator: {
                health: 100,
                cost: 800,
                income: 0,
                special: 'shield'
            },
            radar: {
                health: 80,
                cost: 300,
                income: 5,
                special: 'detection'
            },
            anti_air: {
                health: 120,
                cost: 450,
                income: 0,
                special: 'anti_drone'
            }
        };

        return stats[this.type] || stats.wall;
    }

    createMesh() {
        let geometry, height;

        switch (this.type) {
            case 'command_center':
                geometry = new THREE.BoxGeometry(20, 15, 20);
                height = 7.5;
                break;
            case 'armory':
            case 'factory':
                geometry = new THREE.BoxGeometry(15, 10, 15);
                height = 5;
                break;
            case 'repair_bay':
                geometry = new THREE.BoxGeometry(12, 6, 12);
                height = 3;
                break;
            case 'bank':
                geometry = new THREE.BoxGeometry(10, 12, 10);
                height = 6;
                break;
            case 'wall':
                geometry = new THREE.BoxGeometry(10, 8, 3);
                height = 4;
                break;
            case 'shield_generator':
                geometry = new THREE.CylinderGeometry(4, 5, 8, 8);
                height = 4;
                break;
            case 'radar':
                geometry = new THREE.ConeGeometry(3, 10, 8);
                height = 5;
                break;
            case 'anti_air':
                geometry = new THREE.BoxGeometry(6, 8, 6);
                height = 4;
                break;
            default:
                geometry = new THREE.BoxGeometry(10, 8, 10);
                height = 4;
        }

        const color = this.getBuildingColor();
        const material = new THREE.MeshStandardMaterial({
            color,
            roughness: 0.7,
            metalness: 0.3
        });

        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.copy(this.position);
        mesh.position.y = height;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData = { building: this };

        // Add team indicator
        const indicatorGeometry = new THREE.SphereGeometry(1);
        const indicatorMaterial = new THREE.MeshBasicMaterial({
            color: this.team === 'player' ? 0x00ff00 : 0xff0000
        });
        const indicator = new THREE.Mesh(indicatorGeometry, indicatorMaterial);
        indicator.position.y = height + 3;
        mesh.add(indicator);

        return mesh;
    }

    getBuildingColor() {
        const baseColor = this.team === 'player' ? 0x446644 : 0x664444;

        // Vary color by type
        const typeModifiers = {
            command_center: 0x222222,
            armory: 0x111100,
            factory: 0x001111,
            repair_bay: 0x110011,
            bank: 0x111100,
            wall: 0x333333,
            shield_generator: 0x000033,
            radar: 0x003300,
            anti_air: 0x330000
        };

        const modifier = typeModifiers[this.type] || 0x000000;
        return baseColor + modifier;
    }

    takeDamage(amount) {
        this.health -= amount;

        // Visual feedback
        const healthPercent = this.health / this.maxHealth;

        // Darken color based on damage
        if (this.mesh.material) {
            const originalColor = this.getBuildingColor();
            const darkenFactor = 0.5 + healthPercent * 0.5;
            this.mesh.material.color.setHex(originalColor);
            this.mesh.material.color.multiplyScalar(darkenFactor);
        }

        return this.health <= 0;
    }

    getIncome() {
        // Only generate income if alive
        if (this.health <= 0) return 0;

        // Reduced income if damaged
        const healthPercent = this.health / this.maxHealth;
        return Math.floor(this.income * healthPercent);
    }

    getIcon() {
        const icons = {
            command_center: '🏛️',
            armory: '🔧',
            factory: '🏭',
            repair_bay: '🔨',
            bank: '🏦',
            wall: '🧱',
            shield_generator: '🛡️',
            radar: '📡',
            anti_air: '🚀'
        };
        return icons[this.type] || '🏗️';
    }

    getName() {
        const names = {
            command_center: 'Command Center',
            armory: 'Armory',
            factory: 'Factory',
            repair_bay: 'Repair Bay',
            bank: 'Bank',
            wall: 'Wall',
            shield_generator: 'Shield Generator',
            radar: 'Radar Station',
            anti_air: 'Anti-Air Battery'
        };
        return names[this.type] || 'Building';
    }
}
